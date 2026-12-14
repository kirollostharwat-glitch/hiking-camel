// @opennextjs/cloudflare configuration
// This file is used by @opennextjs/cloudflare during build

// @opennextjs/cloudflare doesn't export types in this version
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const config: any = {
  default: {
    override: {
      wrapper: "cloudflare-node",
      converter: "edge",
      incrementalCache: "dummy",
      tagCache: "dummy",
      queue: "dummy",
    },
  },

  middleware: {
    external: true,
    override: {
      wrapper: "cloudflare-edge",
      converter: "edge",
      proxyExternalRequest: "fetch",
    },
  },

  dangerous: {
    enableCacheInterception: false,
  },

  // Enable D1, R2, KV, Durable Objects bindings
  bindings: {
    DB: "hiking-camel-db",
    STORAGE: "hiking-camel-storage",
    SESSIONS: "hiking-camel-sessions",
    RATE_LIMITS: "hiking-camel-rate-limits",
    LIVE_UPDATES: "LiveUpdates",
  },

  // Override default cache behavior for dynamic routes
  cache: {
    // Don't cache API routes
    "/api/*": false,
    "/admin/*": false,
    "/cart/*": false,
    "/checkout/*": false,
    "/orders/*": false,
  },

  // Incremental cache for ISR
  incrementalCache: {
    // Use KV for incremental cache
    binding: "SESSIONS",
  },

  // Tag cache for revalidation
  tagCache: {
    binding: "RATE_LIMITS",
  },

  // Image optimization - disable since we handle via R2
  images: {
    loader: "custom",
    loaderFile: "./image-loader.ts",
  },

  // Enable streaming
  streaming: true,

  // React server components
  reactServerComponents: true,
};

// OpenNext expects config.default to be the actual config object
export default config;