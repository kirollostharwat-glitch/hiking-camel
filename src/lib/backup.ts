import fs from "node:fs";
import path from "node:path";
import { getDb, getBackupDir } from "./db";
import { listProducts, listAllOrdersWithItems, listUsers, countProducts, countUsers } from "./repo";

export interface BackupResult {
  id: string;
  filename: string;
  path: string;
  sizeBytes: number;
  productsCount: number;
  ordersCount: number;
  usersCount: number;
  integrityCheck: string;
  verified: boolean;
}

export { getBackupDir, validateBackupPath };

const ALLOWED_TABLES = new Set([
  "products", "orders", "order_items", "users", "shipping_zones", "pre_orders",
  "settings", "rate_limits", "contact_messages", "activity_log", "admin_users",
  "backup_snapshots", "store_controls", "app_meta", "sqlite_sequence"
]);

const ALLOWED_SQLITE_MASTER_TYPES = new Set(["table", "index"]);

/**
 * Validate backup path is within backup directory (prevent path traversal).
 */
function validateBackupPath(backupPath: string, backupDir: string): void {
  const resolvedBackup = path.resolve(backupPath);
  const resolvedDir = path.resolve(backupDir);
  if (!resolvedBackup.startsWith(resolvedDir + path.sep) && resolvedBackup !== resolvedDir) {
    throw new Error("Backup path traversal attempt detected");
  }
}

/**
 * Validate SQLite file structure - only allowed tables/indexes, no triggers/views.
 */
function validateSqliteStructure(db: any): { ok: boolean; error?: string } {
  const objects = db.prepare("SELECT name, type, sql FROM sqlite_master WHERE type NOT IN ('table', 'index')").all() as Array<{ name: string; type: string; sql: string | null }>;
  if (objects.length > 0) {
    return { ok: false, error: `Disallowed database objects found: ${objects.map(o => `${o.type}:${o.name}`).join(", ")}` };
  }
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>;
  for (const table of tables) {
    if (!ALLOWED_TABLES.has(table.name) && !table.name.startsWith("sqlite_")) {
      return { ok: false, error: `Disallowed table: ${table.name}` };
    }
  }
  return { ok: true };
}

/**
 * Create a verified SQLite backup using VACUUM INTO (WAL-safe).
 * Returns the backup result with verification status.
 */
export async function createVerifiedBackup(): Promise<BackupResult> {
  const db = getDb();
  const backupDir = getBackupDir();
  fs.mkdirSync(backupDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);
  const filename = `hiking-camel-${timestamp}.db`;
  const backupPath = path.join(backupDir, filename);

  // Validate path before use
  validateBackupPath(backupPath, backupDir);

  // Use VACUUM INTO for atomic, WAL-consistent snapshot
  db.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);

  // Verify the backup
  const verification = verifyBackupFile(backupPath);
  if (!verification.ok) {
    // Clean up failed backup
    try { fs.unlinkSync(backupPath); } catch {}
    throw new Error(`Backup verification failed: ${verification.error}`);
  }

  const stats = fs.statSync(backupPath);
  const result: BackupResult = {
    id: crypto.randomUUID(),
    filename,
    path: backupPath,
    sizeBytes: stats.size,
    productsCount: verification.counts.products,
    ordersCount: verification.counts.orders,
    usersCount: verification.counts.users,
    integrityCheck: verification.integrity,
    verified: true,
  };

  // Prune old backups (keep latest 14)
  pruneOldBackups(14);

  return result;
}

/**
 * Verify a backup SQLite file by opening it read-only and running integrity_check
 * plus checking core table row counts and structure validation.
 */
function verifyBackupFile(backupPath: string): {
  ok: boolean;
  error?: string;
  integrity: string;
  counts: { products: number; orders: number; users: number };
} {
  let backupDb: any;
  try {
    // Open in read-only mode
    backupDb = new (require("node:sqlite").DatabaseSync)(backupPath, { readonly: true });

    // Run integrity check
    const integrityResult = backupDb.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
    const integrity = integrityResult.integrity_check;
    if (integrity !== "ok") {
      return { ok: false, error: `Integrity check failed: ${integrity}`, integrity, counts: { products: 0, orders: 0, users: 0 } };
    }

    // Validate SQLite structure (no triggers, views, or disallowed tables)
    const structureCheck = validateSqliteStructure(backupDb);
    if (!structureCheck.ok) {
      return { ok: false, error: structureCheck.error, integrity, counts: { products: 0, orders: 0, users: 0 } };
    }

    // Verify core tables exist and count rows
    const tables = backupDb.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
    const tableNames = new Set(tables.map((t) => t.name));

    const requiredTables = ["products", "orders", "users"];
    for (const table of requiredTables) {
      if (!tableNames.has(table)) {
        return { ok: false, error: `Missing required table: ${table}`, integrity, counts: { products: 0, orders: 0, users: 0 } };
      }
    }

    const productsCount = (backupDb.prepare("SELECT COUNT(*) AS c FROM products").get() as { c: number }).c;
    const ordersCount = (backupDb.prepare("SELECT COUNT(*) AS c FROM orders").get() as { c: number }).c;
    const usersCount = (backupDb.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c;

    return {
      ok: true,
      integrity,
      counts: { products: productsCount, orders: ordersCount, users: usersCount },
    };
  } catch (error) {
    return { ok: false, error: String(error), integrity: "error", counts: { products: 0, orders: 0, users: 0 } };
  } finally {
    try { backupDb?.close(); } catch {}
  }
}

/**
 * Restore database from a verified backup file.
 * Creates a pre-restore safety snapshot first.
 */
export async function restoreFromBackup(backupPath: string): Promise<BackupResult> {
  if (!fs.existsSync(backupPath)) {
    throw new Error("Backup file not found");
  }

  const backupDir = getBackupDir();
  validateBackupPath(backupPath, backupDir);

  // Verify the backup first
  const verification = verifyBackupFile(backupPath);
  if (!verification.ok) {
    throw new Error(`Backup verification failed: ${verification.error}`);
  }

  const db = getDb();

  // Create pre-restore safety snapshot
  const safetyTimestamp = new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);
  const safetyFilename = `hiking-camel-pre-restore-${safetyTimestamp}.db`;
  const safetyPath = path.join(backupDir, safetyFilename);
  validateBackupPath(safetyPath, backupDir);
  db.exec(`VACUUM INTO '${safetyPath.replace(/'/g, "''")}'`);

  // Close current DB connection
  db.close();
  delete (globalThis as any).__hikingCamelDb;

  // Replace the live database
  const dbPath = process.env.DATABASE_PATH?.trim() || "./data/hiking-camel.db";
  const resolvedDbPath = path.isAbsolute(dbPath) ? dbPath : path.join(process.cwd(), dbPath);
  fs.copyFileSync(backupPath, resolvedDbPath);

  // Remove WAL/SHM files if they exist
  try { fs.unlinkSync(`${resolvedDbPath}-wal`); } catch {}
  try { fs.unlinkSync(`${resolvedDbPath}-shm`); } catch {}

  // Reopen database (will re-initialize schema)
  const newDb = new (require("node:sqlite").DatabaseSync)(resolvedDbPath);
  (globalThis as any).__hikingCamelDb = newDb;

  // Verify the restored database
  const restoredVerification = verifyBackupFile(resolvedDbPath);
  if (!restoredVerification.ok) {
    throw new Error(`Restored database verification failed: ${restoredVerification.error}`);
  }

  const stats = fs.statSync(resolvedDbPath);
  return {
    id: crypto.randomUUID(),
    filename: path.basename(backupPath),
    path: resolvedDbPath,
    sizeBytes: stats.size,
    productsCount: restoredVerification.counts.products,
    ordersCount: restoredVerification.counts.orders,
    usersCount: restoredVerification.counts.users,
    integrityCheck: restoredVerification.integrity,
    verified: true,
  };
}

/**
 * Prune old backup files, keeping only the latest `keep` snapshots.
 */
export function pruneOldBackups(keep: number): void {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) return;

  const files = fs.readdirSync(backupDir)
    .filter((f) => f.startsWith("hiking-camel-") && f.endsWith(".db"))
    .map((f) => ({
      name: f,
      path: path.join(backupDir, f),
      time: fs.statSync(path.join(backupDir, f)).mtimeMs,
    }))
    .sort((a, b) => b.time - a.time);

  const db = getDb();
  for (const file of files.slice(keep)) {
    try {
      // Delete file first, then DB record (so we don't have orphaned records if file delete fails)
      fs.unlinkSync(file.path);
      db.prepare("DELETE FROM backup_snapshots WHERE filename = ?").run(file.name);
    } catch (error) {
      console.error(`[backup] Failed to prune ${file.name}:`, error);
      // If file delete failed but DB record was deleted, we have an orphaned record
      // which is safer than having a file without a record
    }
  }
}

/**
 * Get the latest verified backup info for health checks.
 */
export function getLatestBackupInfo(): { timestamp: string; filename: string; verified: boolean } | null {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) return null;

  const files = fs.readdirSync(backupDir)
    .filter((f) => f.startsWith("hiking-camel-") && f.endsWith(".db"))
    .map((f) => ({
      name: f,
      time: fs.statSync(path.join(backupDir, f)).mtimeMs,
    }))
    .sort((a, b) => b.time - a.time);

  if (files.length === 0) return null;

  const latest = files[0]!;
  const db = getDb();
  const record = db.prepare("SELECT verified FROM backup_snapshots WHERE filename = ?").get(latest.name) as { verified: number } | undefined;

  return {
    timestamp: latest.name.replace("hiking-camel-", "").replace(".db", ""),
    filename: latest.name,
    verified: record?.verified === 1,
  };
}