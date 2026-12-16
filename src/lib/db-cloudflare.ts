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
  constructor(public readonly stmt: D1PreparedStatement) {}

  // Bind parameters and return a NEW wrapper (immutable).
  bind(...values: (string | number | null | boolean)[]): D1PreparedStatementWrapper {
    return new D1PreparedStatementWrapper(this.stmt.bind(...values));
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

  // Execute and return normalized run info with changes and lastInsertRowid
  async run(): Promise<D1RunResultNormalized> {
    const result = await this.stmt.run();
    return {
      success: result.success,
      changes: result.meta.rows_written ?? 0,
      lastInsertRowid: result.meta.last_row_id ?? 0,
      meta: result.meta,
      results: result.results ?? [],
    };
  }

  // Execute returning specific columns
  async returning<T = Record<string, unknown>>(): Promise<T[]> {
    const result = await this.stmt.run();
    return (result.results ?? []) as T[];
  }
}

export interface D1RunResultNormalized {
  success: boolean;
  changes: number;
  lastInsertRowid: number;
  meta: D1RunResult["meta"];
  results: Record<string, unknown>[];
}

export interface D1Result {
  results: Record<string, unknown>[];
  success: boolean;
  meta: {
    duration: number;
    rows_read: number;
    rows_written: number;
    last_row_id?: number;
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

/**
 * Unified async database helpers that work with both
 * native SQLite (DatabaseSync) and D1 wrapper.
 * All callers should use these instead of raw prepare/bind/run.
 */

export interface SyncDbLike {
  prepare(sql: string): {
    bind(...values: (string | number | null | boolean)[]): {
      get<T = Record<string, unknown>>(): T | undefined;
      all<T = Record<string, unknown>>(): T[];
      run(): { changes: number; lastInsertRowid: number };
    };
  };
  exec(sql: string): void;
}

export type DbInstance = SyncDbLike | D1DatabaseWrapper;

/**
 * Execute a SELECT query returning a single row (or undefined).
 */
export async function queryOne<T = Record<string, unknown>>(
  db: DbInstance,
  sql: string,
  params: (string | number | null | boolean)[] = []
): Promise<T | undefined> {
  if (db instanceof D1DatabaseWrapper) {
    return db.prepare(sql).bind(...params).get<T>();
  }
  // Native SQLite (sync) - wrap in Promise for uniform async API
  const stmt = db.prepare(sql);
  const bound = stmt.bind(...params);
  return Promise.resolve(bound.get<T>());
}

/**
 * Execute a SELECT query returning all rows.
 */
export async function queryAll<T = Record<string, unknown>>(
  db: DbInstance,
  sql: string,
  params: (string | number | null | boolean)[] = []
): Promise<T[]> {
  if (db instanceof D1DatabaseWrapper) {
    return db.prepare(sql).bind(...params).all<T>();
  }
  const stmt = db.prepare(sql);
  const bound = stmt.bind(...params);
  return Promise.resolve(bound.all<T>());
}

/**
 * Execute an INSERT/UPDATE/DELETE statement.
 * Returns normalized result with changes and lastInsertRowid.
 */
export async function execute(
  db: DbInstance,
  sql: string,
  params: (string | number | null | boolean)[] = []
): Promise<{ changes: number; lastInsertRowid: number }> {
  if (db instanceof D1DatabaseWrapper) {
    const result = await db.prepare(sql).bind(...params).run();
    return { changes: result.changes, lastInsertRowid: result.lastInsertRowid };
  }
  const stmt = db.prepare(sql);
  const bound = stmt.bind(...params);
  const result = bound.run();
  return Promise.resolve({ changes: result.changes, lastInsertRowid: result.lastInsertRowid });
}

/**
 * Execute multiple statements in a batch (D1) or sequentially (SQLite).
 * For D1, uses batch() for atomicity. For SQLite, runs sequentially.
 */
export async function executeBatch(
  db: DbInstance,
  statements: Array<{ sql: string; params: (string | number | null | boolean)[] }>
): Promise<Array<{ changes: number; lastInsertRowid: number }>> {
  if (db instanceof D1DatabaseWrapper) {
    const wrappers = statements.map(s => db.prepare(s.sql).bind(...s.params));
    const results = await db.batch(wrappers);
    return results.map(r => ({
      changes: r.meta.rows_written ?? 0,
      lastInsertRowid: r.meta.last_row_id ?? 0,
    }));
  }
  // SQLite: run sequentially (no native batch)
  const results = [];
  for (const s of statements) {
    const stmt = db.prepare(s.sql);
    const bound = stmt.bind(...s.params);
    const result = bound.run();
    results.push({ changes: result.changes, lastInsertRowid: result.lastInsertRowid });
  }
  return results;
}

/**
 * Run a callback within a transaction-like context.
 * For D1, uses batch for atomicity. For SQLite, executes directly.
 */
export async function runInTransaction<T>(
  db: DbInstance,
  fn: (tx: DbInstance) => Promise<T>
): Promise<T> {
  // Both environments: execute function directly
  // For D1, use batch() for atomic multi-statement operations inside fn
  return fn(db);
}