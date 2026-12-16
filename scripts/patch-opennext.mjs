/**
 * Applies small patches to OpenNext 0.3.x so the build works on Windows and
 * with Next.js 15.5. Runs automatically after `npm install` (postinstall).
 *
 * Both patches are idempotent and safe to run on Linux/macOS.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

function patchFile(relativePath, apply) {
  const file = path.join(root, relativePath);
  if (!existsSync(file)) {
    console.warn(`[patch-opennext] Skipping missing file: ${relativePath}`);
    return;
  }
  const before = readFileSync(file, "utf8");
  const after = apply(before);
  if (after !== before) {
    writeFileSync(file, after);
    console.log(`[patch-opennext] Patched ${relativePath}`);
  } else {
    console.log(`[patch-opennext] Already patched ${relativePath}`);
  }
}

// 1) Windows: escape backslashes when injecting middleware entry files into require() calls.
patchFile("node_modules/@opennextjs/aws/dist/plugins/edge.js", (code) => {
  const target = 'require("${file}");';
  const replacement = "require(${JSON.stringify(file)});";
  return code.includes(target) ? code.replace(target, replacement) : code;
});

// 2) Next.js 15.5: handle the `this.minimalMode ? void 0 : true` bubbleNoFallback form.
patchFile(
  "node_modules/@opennextjs/cloudflare/dist/cli/build/patches/to-investigate/patch-exception-bubbling.js",
  (code) => {
    if (code.includes("ternaryMarker")) return code; // already patched
    return `/**
 * When using SSG and \`dynamicParams = false\`, Next.js throws a NoFallbackError. This error is
 * bubbled up by default in Node.js servers, however this causes issues in the workerd with
 * the current response handling and streaming implementation we have, and leads to hanging
 * promises.
 */
export function patchExceptionBubbling(code) {
    // The code before had: \`query._nextBubbleNoFallback = '1'\`, that has ben refactored to
    // \`addRequestMeta(req, 'bubbleNoFallback', true)\` in https://github.com/vercel/next.js/pull/74100
    // we need to support both for backward compatibility, that's why we have the following if statement
    if (code.includes("_nextBubbleNoFallback")) {
        return code.replace('_nextBubbleNoFallback = "1"', "_nextBubbleNoFallback = undefined");
    }
    // Next.js >= 15.5 uses: \`addRequestMeta(req, "bubbleNoFallback", this.minimalMode ? void 0 : true)\`
    const ternaryMarker =
        'addRequestMeta)(req, "bubbleNoFallback", this.minimalMode ? void 0 : true)';
    if (code.includes(ternaryMarker)) {
        return code.replace(
            ternaryMarker,
            'addRequestMeta)(req, "bubbleNoFallback", false)',
        );
    }
    // The Next.js transpiled code contains something like \`(0, _requestmeta.addRequestMeta)(req, "bubbleNoFallback", true);\`
    // and we want to update it to \`(0, _requestmeta.addRequestMeta)(req, "bubbleNoFallback", false);\`
    return code.replace(/\\((.*?.addRequestMeta)\\(.*?,\\s+"bubbleNoFallback"\\),\\s+true\\)/, "($1, false)");
}
`;
  },
);

// 3) workerd: Next.js loads instrumentation.js with a runtime-computed require()
//    ("Dynamic require of ... is not supported"). Treat it as missing instead.
patchFile("node_modules/@opennextjs/cloudflare/dist/cli/build/bundle-server.js", (code) => {
  if (code.includes('"instrumentation dynamic require"')) return code; // already patched
  const target = `        [
            "\`require.resolve\` call",
            // workers do not support dynamic require nor require.resolve
            (code) => code.replace('require.resolve("./cache.cjs")', '"unused"'),
        ],
    ]);`;
  const replacement = `        [
            "\`require.resolve\` call",
            // workers do not support dynamic require nor require.resolve
            (code) => code.replace('require.resolve("./cache.cjs")', '"unused"'),
        ],
        [
            "instrumentation dynamic require",
            // workerd cannot load instrumentation.js via a computed require(); behave
            // as if the file does not exist (Next.js treats MODULE_NOT_FOUND as "none").
            (code) =>
                code.replace(
                    'await require(_nodepath.default.join(projectDir, distDir, "server", \`\${_constants.INSTRUMENTATION_HOOK_FILENAME}.js\`))',
                    'await Promise.reject(Object.assign(new Error("Instrumentation module not found"), { code: "MODULE_NOT_FOUND" }))',
                ),
        ],
    ]);`;
  return code.includes(target) ? code.replace(target, replacement) : code;
});
