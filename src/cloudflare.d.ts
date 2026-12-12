// Cloudflare Workers type declarations
/// <reference types="@cloudflare/workers-types" />

declare namespace NodeJS {
  interface ProcessEnv {
    // Cloudflare-specific
    CLOUDFLARE_DEPLOY: "true" | "false";

    // Auth
    AUTH_SECRET: string;
    SESSION_SECRET: string;
    RECEIPT_LINK_SECRET: string;
    CRON_SECRET: string;

    // Admin
    ADMIN_EMAIL: string;
    ADMIN_PASSWORD_HASH: string;

    // Email (Resend)
    RESEND_API_KEY: string;
    EMAIL_FROM: string;

    // App
    APP_URL: string;

    // InstaPay
    INSTAPAY_IPA: string;
    INSTAPAY_PHONE: string;

    // Store
    STORE_EMAIL: string;
    SUPPORT_EMAIL: string;
    INSTAGRAM_URL: string;
    WHATSAPP_NUMBER: string;

    // Shipping
    SHIPPING_FEE: string;
    LOW_STOCK_THRESHOLD: string;
    PICKUP_ENABLED: string;
    PICKUP_LOCATION_EN: string;
    PICKUP_LOCATION_AR: string;
    PICKUP_HOURS_EN: string;
    PICKUP_HOURS_AR: string;

    // Promo
    PROMO_CODE_ENABLED: string;

    // Analytics
    NEXT_PUBLIC_GA_ID: string;
    NEXT_PUBLIC_META_PIXEL_ID: string;

    // Google
    GOOGLE_CLIENT_ID: string;
    GOOGLE_CLIENT_SECRET: string;
    GOOGLE_SERVICE_ACCOUNT_EMAIL: string;
    GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: string;
    GOOGLE_SHEET_ID: string;

    // AI
    AI_API_KEY: string;
    AI_BASE_URL: string;
    AI_MODEL: string;
  }
}

// Cloudflare Workers global types
declare const globalThis: {
  caches: CacheStorage;
  D1Database: any;
  KVNamespace: any;
  R2Bucket: any;
  DurableObjectNamespace: any;
  DurableObjectState: any;
  DurableObjectStub: any;
  WebSocketPair: any;
} & typeof globalThis;

// Module declarations for Cloudflare-specific imports
declare module "cloudflare:workers" {
  export class DurableObject {
    constructor(ctx: DurableObjectState, env: any);
    fetch(request: Request): Promise<Response>;
  }

  export interface DurableObjectState {
    blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
    storage: DurableObjectStorage;
    waitUntil(promise: Promise<any>): void;
  }

  export interface DurableObjectStorage {
    get<T>(key: string): Promise<T | undefined>;
    put(key: string, value: any): Promise<void>;
    delete(key: string): Promise<boolean>;
    list<T>(options?: { prefix?: string; limit?: number }): Promise<Map<string, T>>;
  }

  export interface WebSocketPair {
    0: WebSocket;
    1: WebSocket;
  }
}

// Hono context extensions
declare module "hono" {
  interface ContextVariableMap {
    env: import("./lib/db-cloudflare").CloudflareEnv;
    db: import("./lib/db").DbInstance;
  }
}