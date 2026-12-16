import { CloudflareEnv } from "./db-cloudflare";

/**
 * Cloudflare environment bindings accessor.
 *
 * OpenNext's worker entry exposes bindings synchronously through
 * `globalThis[Symbol.for("__cloudflare-context__")]` (an AsyncLocalStorage proxy).
 * Reading it works inside a request without importing the async helper.
 */

const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

const globalForEnv = globalThis as unknown as {
  __cloudflareEnv?: CloudflareEnv;
};

type CloudflareContextLike = { env?: CloudflareEnv } | undefined;

function envFromContext(): CloudflareEnv | undefined {
  const context = (globalThis as unknown as { [key: symbol]: CloudflareContextLike })[
    CLOUDFLARE_CONTEXT_SYMBOL
  ];
  const env = context?.env;
  if (!env) return undefined;
  // Only treat it as a Cloudflare environment when real bindings are present.
  if (!env.DB && !env.STORAGE) return undefined;
  return env;
}

export function setCloudflareEnv(env: CloudflareEnv): void {
  globalForEnv.__cloudflareEnv = env;
}

export function getCloudflareEnv(): CloudflareEnv {
  const env = globalForEnv.__cloudflareEnv ?? envFromContext();
  if (!env) {
    throw new Error("Cloudflare environment not set. Call setCloudflareEnv() in the Worker entry point.");
  }
  globalForEnv.__cloudflareEnv = env;
  return env;
}

export function hasCloudflareEnv(): boolean {
  return !!globalForEnv.__cloudflareEnv || !!envFromContext();
}
