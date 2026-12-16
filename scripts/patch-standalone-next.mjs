/**
 * Patches the Next.js standalone server copy inside `.open-next` so it can run
 * on Cloudflare Workers (no filesystem, no dynamic require).
 *
 * Why this is needed:
 *   The OpenNext build patches `.open-next/server-functions/default/handler.mjs`, but Wrangler
 *   also bundles the Next.js files from `.open-next/.next/standalone/node_modules/next`, which
 *   are unpatched. At runtime those copies:
 *     - read manifests with `fs.readFileSync` (not implemented in Workers),
 *     - dynamically `require()` instrumentation.js,
 *     - try to `import()` the "unused" cache handler path.
 *
 * Run this after `opennextjs-cloudflare` and before `wrangler deploy`.
 * It always rebuilds the patches from the pristine files in `node_modules`, so re-running is safe.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const MARKER = "/* [patch-standalone-next] */";
const LOG = "[patch-standalone-next]";

const root = process.cwd();
const standalone = path.join(root, ".open-next", ".next", "standalone");
const nextSource = path.join(root, "node_modules", "next", "dist", "server");

if (!existsSync(standalone)) {
  console.log(`${LOG} No standalone build found, skipping.`);
  process.exit(0);
}

const toPosix = (value) => value.split(path.sep).join("/");

function walk(dir, predicate, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) {
      walk(full, predicate, out);
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Reads the pristine file from node_modules/next and writes the patched copy to the
 * standalone build. Returns false when the target is missing.
 */
function patchFile(relativePath, apply) {
  const source = path.join(nextSource, relativePath);
  const target = path.join(standalone, "node_modules", "next", "dist", "server", relativePath);

  if (!existsSync(source) || !existsSync(target)) {
    console.warn(`${LOG} Skipping missing file: ${relativePath}`);
    return false;
  }

  const before = readFileSync(source, "utf8");
  const after = apply(before);
  if (after === before) {
    console.error(`${LOG} Could not patch ${relativePath} (pattern not found).`);
    return false;
  }
  writeFileSync(target, after);
  console.log(`${LOG} Patched ${relativePath}`);
  return true;
}

/* 1) Manifest loading: inline every manifest/JSON file that Next.js reads. */
const dotNext = path.join(standalone, ".next");
const relativeToStandalone = (file) => toPosix(path.relative(standalone, file));

const topLevelFiles = readdirSync(dotNext)
  .filter((name) => {
    if (name === "package.json") return false;
    try {
      return statSync(path.join(dotNext, name)).isFile();
    } catch {
      return false;
    }
  })
  .map((name) => `.next/${name}`);

const manifestJson = [
  ...new Set([
    ...topLevelFiles,
    ...walk(dotNext, (file) => file.endsWith("-manifest.json")).map(relativeToStandalone),
  ]),
];
const clientReferenceManifests = walk(dotNext, (file) =>
  file.endsWith("_client-reference-manifest.js"),
).map(relativeToStandalone);

// Build the branches as functions of the parameter name so no `$` substitution
// happens when the code is injected into the source.
const loadManifestBranches = (param, skipParseParam) =>
  manifestJson
    .map((manifest) => {
      const raw = readFileSync(path.join(standalone, manifest), "utf8");
      if (!manifest.endsWith(".json")) {
        // e.g. BUILD_ID: a plain string, never JSON-parsed.
        return `    if (${param}.endsWith(${JSON.stringify(manifest)})) {\n      return ${JSON.stringify(raw)};\n    }`;
      }
      // Parse + stringify so the JSON becomes a valid JS object literal.
      const literal = JSON.stringify(JSON.parse(raw));
      return `    if (${param}.endsWith(${JSON.stringify(manifest)})) {\n      if (${skipParseParam}) return ${JSON.stringify(raw)};\n      return ${literal};\n    }`;
    })
    .join("\n");

const evalManifestBranches = (param) =>
  clientReferenceManifests
    .map((manifest) => {
      const absolute = path.join(standalone, manifest);
      const route = manifest
        .replace(".next/server/app", "")
        .replace("_client-reference-manifest.js", "");
      return `    if (${param}.endsWith(${JSON.stringify(manifest)})) {
      require(${JSON.stringify(absolute)});
      return { __RSC_MANIFEST: { ${JSON.stringify(route)}: globalThis.__RSC_MANIFEST[${JSON.stringify(route)}] } };
    }`;
    })
    .join("\n");

const manifestsPatched = patchFile("load-manifest.external.js", (code) => {
  let patched = code.replace(
    /function loadManifest\(([^)]*)\) \{/,
    (match, params) => {
      const names = params.split(",").map((part) => part.split("=")[0].trim());
      const [param] = names;
      const skipParseParam = names[3] ?? "skipParse";
      return `${match}
${MARKER}
${loadManifestBranches(param, skipParseParam)}
    throw new Error("Unknown loadManifest: " + ${param});`;
    },
  );

  patched = patched.replace(
    /function evalManifest\((.+?), .+?\) \{/,
    (match, param) =>
      `${match}
${MARKER}
${evalManifestBranches(param)}
    throw new Error("Unknown evalManifest: " + ${param});`,
  );

  return patched;
});

/* 2) Instrumentation: behave as if instrumentation.js does not exist. */
const instrumentationPatched = patchFile(
  "lib/router-utils/instrumentation-globals.external.js",
  (code) =>
    code.replace(
      /await require\(_nodepath\.default\.join\(projectDir, distDir, ['"]server['"], `\$\{_constants\.INSTRUMENTATION_HOOK_FILENAME\}\.js`\)\)/,
      'await Promise.reject(Object.assign(new Error("Instrumentation module not found"), { code: "MODULE_NOT_FOUND" }))',
    ),
);

/* 3) Incremental cache: use OpenNext's cache handler instead of the "unused" path. */
const cacheFile = toPosix(path.join(root, ".open-next", "server-functions", "default", "cache.cjs"));
const cachePatched = patchFile("next-server.js", (code) =>
  code.replace(
    "const { cacheHandler } = this.nextConfig;",
    `const cacheHandler = null;\n                CacheHandler = require(${JSON.stringify(cacheFile)}).default;`,
  ),
);

if (!manifestsPatched && !instrumentationPatched && !cachePatched) {
  console.error(`${LOG} Nothing was patched.`);
  process.exit(1);
}

/* 4) Compiled next-server runtimes: never dynamic-import the "unused" cache handler. */
function patchCompiledRuntimes(nextDir) {
  const dir = path.join(nextDir, "dist", "compiled", "next-server");
  if (!existsSync(dir)) return 0;

  let patchedCount = 0;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".prod.js")) continue;
    const file = path.join(dir, name);
    const code = readFileSync(file, "utf8");
    if (code.includes(MARKER)) continue;

    const patched = code.replace(
      /\{cacheHandler:(\w+)\}=(\w+);if\(\1\)\{/,
      `{cacheHandler:$1}=$2;${MARKER}if(0){`,
    );
    if (patched !== code) {
      writeFileSync(file, patched);
      patchedCount += 1;
    }
  }
  return patchedCount;
}

const runtimeDirs = [
  path.join(standalone, "node_modules", "next"),
  path.join(root, ".open-next", "server-functions", "default", "node_modules", "next"),
];
const runtimesPatched = runtimeDirs.reduce((total, dir) => total + patchCompiledRuntimes(dir), 0);
console.log(`${LOG} Patched ${runtimesPatched} compiled runtime file(s).`);

console.log(
  `${LOG} Done (${manifestJson.length} manifests, ${clientReferenceManifests.length} client-reference manifests).`,
);
