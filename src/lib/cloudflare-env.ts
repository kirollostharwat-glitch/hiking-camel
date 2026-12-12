import { CloudflareEnv } from "./db-cloudflare";

/**
 * Cloudflare environment bindings accessor.
 * In production (Workers), bindings are available via globalThis.
 * In development, they're undefined.
 */

const globalForEnv = globalThis as unknown as {
  __cloudflareEnv?: CloudflareEnv;
};

export function setCloudflareEnv(env: CloudflareEnv): void {
  globalForEnv.__cloudflareEnv = env;
}

export function getCloudflareEnv(): CloudflareEnv {
  if (!globalForEnv.__cloudflareEnv) {
    throw new Error("Cloudflare environment not set. Call setCloudflareEnv() in the Worker entry point.");
  }
  return globalForEnv.__cloudflareEnv;
}

export function hasCloudflareEnv(): boolean {
  return !!globalForEnv.__cloudflareEnv;
}