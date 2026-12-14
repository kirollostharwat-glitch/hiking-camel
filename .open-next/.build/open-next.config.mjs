import { createRequire as topLevelCreateRequire } from 'module';const require = topLevelCreateRequire(import.meta.url);import bannerUrl from 'url';const __dirname = bannerUrl.fileURLToPath(new URL('.', import.meta.url));

// open-next.config.ts
var config = {
  default: {
    override: {
      wrapper: "cloudflare-node",
      converter: "edge",
      incrementalCache: "dummy",
      tagCache: "dummy",
      queue: "dummy"
    }
  },
  middleware: {
    external: true,
    override: {
      wrapper: "cloudflare-edge",
      converter: "edge",
      proxyExternalRequest: "fetch"
    }
  },
  dangerous: {
    enableCacheInterception: false
  },
  // Enable D1, R2, KV, Durable Objects bindings
  bindings: {
    DB: "hiking-camel-db",
    STORAGE: "hiking-camel-storage",
    SESSIONS: "hiking-camel-sessions",
    RATE_LIMITS: "hiking-camel-rate-limits",
    LIVE_UPDATES: "LiveUpdates"
  },
  // Override default cache behavior for dynamic routes
  cache: {
    // Don't cache API routes
    "/api/*": false,
    "/admin/*": false,
    "/cart/*": false,
    "/checkout/*": false,
    "/orders/*": false
  },
  // Incremental cache for ISR
  incrementalCache: {
    // Use KV for incremental cache
    binding: "SESSIONS"
  },
  // Tag cache for revalidation
  tagCache: {
    binding: "RATE_LIMITS"
  },
  // Image optimization - disable since we handle via R2
  images: {
    loader: "custom",
    loaderFile: "./image-loader.ts"
  },
  // Enable streaming
  streaming: true,
  // React server components
  reactServerComponents: true
};
var open_next_config_default = config;
export {
  open_next_config_default as default
};
