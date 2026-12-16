import { D1Database, D1PreparedStatement } from "@cloudflare/workers-types";

/**
 * Cloudflare D1 database wrapper — mimics the native SQLite API used by the app.
 * All methods are async because D1 is async-only.
 */

export type D1Binding = D1Database;

export interface CloudflareEnv {
  DB: D1Binding;
  STORAGE: R2Bucket;
  SESSIONS: KVNamespace;
  RATE_LIMITS: KVNamespace;
  LIVE_UPDATES: DurableObjectNamespace<any>;
}

export interface R2Bucket {
  put(key: string, value: ReadableStream | ArrayBuffer | string, options?: { httpMetadata?: Record<string, string>; customMetadata?: Record<string, string> }): Promise<R2Object>;
  get(key: string): Promise<R2Object | null>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string; limit?: number }): Promise<R2Objects>;
}

export interface R2Object {
  key: string;
  size: number;
  etag: string;
  httpMetadata: Record<string, string>;
  customMetadata: Record<string, string>;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
  json<T>(): Promise<T>;
  writeHttpMetadata(headers: Headers): void;
}

export interface R2Objects {
  objects: R2Object[];
  truncated: boolean;
  cursor: string;
}

export interface KVNamespace {
  get(key: string, type?: "text" | "json" | "arrayBuffer" | "stream"): Promise<string | null>;
  put(key: string, value: string | ReadableStream | ArrayBuffer, options?: { expirationTtl?: number; expiration?: number; metadata?: Record<string, unknown> }): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string; limit?: number }): Promise<{ keys: { name: string; expiration?: number; metadata?: Record<string, unknown> }[]; cursor: string }>;
}

export interface DurableObjectNamespace<T> {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub<T>;
}

export interface DurableObjectId {
  toString(): string;
}

export interface DurableObjectStub<T> {
  fetch(request: Request): Promise<Response>;
  rpc: T;
}

export interface LiveUpdates {
  subscribe(clientId: string): Promise<void>;
  unsubscribe(clientId: string): Promise<void>;
  broadcast(message: unknown): Promise<void>;
}

/**
 * D1 Database wrapper that provides a synchronous-looking API
 * by queuing operations. In practice, all calls are awaited.
 */
export class D1DatabaseWrapper {
  constructor(private db: D1Database) {}

  // Execute a statement that doesn't return rows (INSERT, UPDATE, DELETE)
  async exec(sql: string): Promise<void> {
    await this.db.exec(sql);
  }

  // Prepare a statement for repeated execution
  prepare(sql: string): D1PreparedStatementWrapper {
    const stmt = this.db.prepare(sql);
    return new D1PreparedStatementWrapper(stmt);
  }

  // Batch multiple statements
  async batch(statements: D1PreparedStatementWrapper[]): Promise<D1Result[]> {
    const stmts = statements.map(s => s.stmt);
    return this.db.batch(stmts);
  }

  // Transaction support
  async transaction<T>(fn: (tx: D1DatabaseWrapper) => Promise<T>): Promise<T> {
    // D1 doesn't have explicit transactions; execute function directly
    // In practice, use batch() for atomic multi-statement operations
    return fn(this);
  }
}

export class D1PreparedStatementWrapper {
  constructor(public stmt: D1PreparedStatement) {}

  // Bind parameters and return self for chaining.
  // D1's bind() returns a NEW statement, so we must store the returned value.
  bind(...values: (string | number | null | boolean)[]): this {
    this.stmt = this.stmt.bind(...values);
    return this;
  }

  // Execute and return first row
  async get<T = Record<string, unknown>>(): Promise<T | undefined> {
    const result = await this.stmt.first<T>();
    return result ?? undefined;
  }

  // Execute and return all rows
  async all<T = Record<string, unknown>>(): Promise<T[]> {
    const result = await this.stmt.all<T>();
    return result.results ?? [];
  }

  // Execute and return run info (changes, lastInsertRowid)
  async run(): Promise<D1RunResult> {
    return this.stmt.run();
  }

  // Execute returning specific columns
  async returning<T = Record<string, unknown>>(): Promise<T[]> {
    const result = await this.stmt.run();
    return (result.results ?? []) as T[];
  }
}

export interface D1Result {
  results: Record<string, unknown>[];
  success: boolean;
  meta: {
    duration: number;
    rows_read: number;
    rows_written: number;
  };
}

export interface D1RunResult {
  success: boolean;
  meta: {
    duration: number;
    rows_read: number;
    rows_written: number;
    last_row_id?: number;
    changed_db: boolean;
  };
  results?: Record<string, unknown>[];
}

/**
 * Create the database wrapper from the Cloudflare environment binding.
 */
export function createD1Wrapper(env: CloudflareEnv): D1DatabaseWrapper {
  return new D1DatabaseWrapper(env.DB);
}

/**
 * Migration helper — runs schema files in order.
 */
export async function runMigrations(db: D1DatabaseWrapper, migrations: string[]): Promise<void> {
  for (const migration of migrations) {
    await db.exec(migration);
  }
}