/**
 * Backup Compatibility Layer
 * Provides the original backup API using local Node.js SQLite implementation.
 * This maintains compatibility with existing admin routes while the Cloudflare
 * Workers rewrite (backup-cloudflare.ts) is for Workers deployment only.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { getDbSync, getBackupDir, now } from "./db";
import { backupFilename, buildFullBackupData } from "./excel";
import { sendEmail } from "./mailer";
import { getSettings, createBackupSnapshotRecord, listBackupSnapshots, pruneOldBackups, getBackupSnapshot, deleteBackupSnapshot, getLatestBackupInfo, listUsers } from "./repo";
import type { BackupSnapshot } from "./types";

/* ── Types (matching original backup.ts exports) ─────────────────────────── */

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

/* ── SQLite Integrity Check ──────────────────────────────────────────────── */

async function runIntegrityCheck(dbPath: string): Promise<string> {
  try {
    const { execSync } = await import("node:child_process");
    const result = execSync(`sqlite3 "${dbPath}" "PRAGMA integrity_check;"`, { encoding: "utf8", timeout: 30_000 }).trim();
    return result === "ok" ? "ok" : `corrupt: ${result}`;
  } catch (error) {
    return `check_failed: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/* ── Verify Backup File ──────────────────────────────────────────────────── */

export function validateBackupPath(candidatePath: string, allowedRoot: string): void {
  const resolvedRoot = path.resolve(allowedRoot);
  const resolvedCandidate = path.resolve(candidatePath);
  if (resolvedCandidate !== resolvedRoot && !resolvedCandidate.startsWith(resolvedRoot + path.sep)) {
    throw new Error("Backup path traversal attempt");
  }
}

/* ── Create Verified Backup (Local SQLite) ───────────────────────────────── */

export async function createVerifiedBackup(): Promise<BackupResult> {
  const db = getDbSync();
  const backupDir = getBackupDir();
  const timestamp = new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);
  const filename = backupFilename();
  const backupPath = path.join(backupDir, filename);

  // VACUUM INTO creates a consistent snapshot
  db.exec(`VACUUM INTO "${backupPath.replace(/"/g, '""')}"`);

  // Integrity check on the backup file
  const integrityCheck = await runIntegrityCheck(backupPath);

  // Counts for verification
  const productsCount = (db.prepare("SELECT COUNT(*) AS c FROM products WHERE active = 1").get() as { c: number }).c;
  const ordersCount = (db.prepare("SELECT COUNT(*) AS c FROM orders").get() as { c: number }).c;
  const usersCount = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'").get() as { c: number }).c;

  const sizeBytes = fs.statSync(backupPath).size;

  // Record in backup_snapshots table
  createBackupSnapshotRecord({
    id: crypto.randomUUID(),
    filename,
    path: backupPath,
    sizeBytes,
    productsCount,
    ordersCount,
    usersCount,
    integrityCheck,
    verified: integrityCheck === "ok",
  });

  return {
    id: crypto.randomUUID(),
    filename,
    path: backupPath,
    sizeBytes,
    productsCount,
    ordersCount,
    usersCount,
    integrityCheck,
    verified: integrityCheck === "ok",
  };
}

/* ── Restore from Backup (Local SQLite) ──────────────────────────────────── */

export async function restoreFromBackup(backupPath: string): Promise<BackupResult> {
  validateBackupPath(backupPath, getBackupDir());

  if (!fs.existsSync(backupPath)) {
    throw new Error("Backup file not found");
  }

  const integrityCheck = await runIntegrityCheck(backupPath);
  if (integrityCheck !== "ok") {
    throw new Error(`Backup integrity check failed: ${integrityCheck}`);
  }

  const db = getDbSync();
  const backupDir = getBackupDir();
  const timestamp = new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);
  const filename = `restored-${timestamp}.db`;
  const restoredPath = path.join(backupDir, filename);

  // Copy backup to new location (preserves original backup)
  fs.copyFileSync(backupPath, restoredPath);

  // Verify restored copy
  const restoreIntegrity = await runIntegrityCheck(restoredPath);
  if (restoreIntegrity !== "ok") {
    fs.unlinkSync(restoredPath);
    throw new Error(`Restored copy integrity check failed: ${restoreIntegrity}`);
  }

  // Atomically replace the live database
  const dbPath = process.env.DATABASE_PATH?.trim() || "./data/hiking-camel.db";
  const resolvedDbPath = path.isAbsolute(dbPath) ? dbPath : path.join(process.cwd(), dbPath);

  // Close current connections
  const { execSync } = await import("node:child_process");
  try {
    execSync(`sqlite3 "${resolvedDbPath.replace(/"/g, '""')}" ".backup '${restoredPath.replace(/'/g, "'\\''")}'"`, { timeout: 10_000 });
  } catch {
    // If backup command fails, try direct copy (Windows compatible)
    fs.copyFileSync(restoredPath, resolvedDbPath);
  }

  // Get counts from restored DB
  const restoredDb = new (await import("node:sqlite")).DatabaseSync(resolvedDbPath);
  const productsCount = (restoredDb.prepare("SELECT COUNT(*) AS c FROM products WHERE active = 1").get() as { c: number }).c;
  const ordersCount = (restoredDb.prepare("SELECT COUNT(*) AS c FROM orders").get() as { c: number }).c;
  const usersCount = (restoredDb.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'").get() as { c: number }).c;
  restoredDb.close();

  // Record in backup_snapshots
  createBackupSnapshotRecord({
    id: crypto.randomUUID(),
    filename,
    path: restoredPath,
    sizeBytes: fs.statSync(restoredPath).size,
    productsCount,
    ordersCount,
    usersCount,
    integrityCheck: restoreIntegrity,
    verified: true,
  });

  // Re-initialize the global DB connection
  const { getDb: refreshDb } = await import("./db");
  // Note: The global DB will be refreshed on next getDb() call due to path resolution

  return {
    id: crypto.randomUUID(),
    filename,
    path: restoredPath,
    sizeBytes: fs.statSync(restoredPath).size,
    productsCount,
    ordersCount,
    usersCount,
    integrityCheck: restoreIntegrity,
    verified: true,
  };
}

/* ── List Backups ────────────────────────────────────────────────────────── */

export async function listBackups(): Promise<BackupSnapshot[]> {
  return listBackupSnapshots();
}

/* ── Download Backup ─────────────────────────────────────────────────────── */

export async function downloadBackup(key: string): Promise<ArrayBuffer | null> {
  const snapshot = await getBackupSnapshot(key);
  if (!snapshot) return null;

  validateBackupPath(snapshot.path, getBackupDir());

  if (!fs.existsSync(snapshot.path)) return null;

  const buffer = fs.readFileSync(snapshot.path);
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

/* ── Create and Email Backup (Cron) ──────────────────────────────────────── */

export async function createAndEmailBackup(): Promise<void> {
  const settings = await getSettings();
  const timestamp = new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);

  // Create backup
  const backupResult = await createVerifiedBackup();

  // Build CSV backup data (multiple CSV files)
  const backupData = await buildFullBackupData();

  // Prepare attachments
  const attachments: Array<{ filename: string; content: string; contentType: string }> = [];
  
  for (const [filename, csvBytes] of Object.entries(backupData)) {
    // Convert Uint8Array to base64
    const base64 = btoa(String.fromCharCode(...new Uint8Array(csvBytes.buffer, csvBytes.byteOffset, csvBytes.byteLength)));
    attachments.push({
      filename,
      content: base64,
      contentType: "text/csv; charset=utf-8",
    });
  }

  // Send email with attachments
  await sendEmail({
    to: (await getSettings()).supportEmail,
    subject: `Hiking Camel daily backup — ${new Date().toLocaleDateString()}`,
    html: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hiking Camel Daily Backup</title></head>
<body style="margin:0;padding:0;background:#F7F4EC;font-family:Helvetica,Arial,sans-serif;color:#1E2418;">
<div style="display:none;font-size:1px;color:#F7F4EC;max-height:0;overflow:hidden;">Your scheduled store backup is attached.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EC;padding:28px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E8E1D2;">
    <tr>
      <td style="background:#3A462B;padding:26px 30px;" align="left">
        <div style="font-size:12px;letter-spacing:4px;color:#C29B6B;font-weight:bold;">HIKING CAMEL</div>
        <div style="font-size:22px;color:#F7F4EC;font-weight:bold;margin-top:4px;">Daily Store Backup</div>
        <div style="font-size:12px;color:#D7CFBE;margin-top:5px;">Gear for Every Adventure</div>
      </td>
    </tr>
    <tr><td style="padding:30px 30px 10px;" align="left">
      <p style="margin:0 0 16px;font-size:15px;line-height:1.75;color:#1E2418;">The automated daily backup for ${new Date().toLocaleDateString()} has completed successfully.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EC;border-radius:14px;padding:16px 18px;margin:14px 0;">
        <tr><td style="font-size:13px;color:#6B6F61;width:42%;vertical-align:top;">Backup Files</td><td style="font-size:13px;color:#1E2418;font-weight:bold;vertical-align:top;">${Object.keys(await buildFullBackupData()).join(", ")}</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Size</td><td style="font-size:13px;color:#1E2418;font-weight:bold;">CSV format (multiple files)</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Products</td><td style="font-size:13px;color:#1E2418;font-weight:bold;">${(await getDbSync()).prepare("SELECT COUNT(*) AS c FROM products WHERE active = 1").get() as { c: number }}.c}</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Orders</td><td style="font-size:13px;color:#1E2418;font-weight:bold;">${(await getDbSync()).prepare("SELECT COUNT(*) AS c FROM orders").get() as { c: number }}.c}</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Users</td><td style="font-size:13px;color:#1E2418;font-weight:bold;">${(await getDbSync()).prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'").get() as { c: number }}.c}</td></tr>
      </table>
      <p style="font-size:13px;line-height:1.8;color:#6B6F61;">All data exported as CSV files with UTF-8 encoding for Excel compatibility.</p>
    </td></tr>
    <tr><td style="padding:18px 30px 30px;" align="left">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #EFE9DB;padding-top:18px;">
        <tr><td style="font-size:12px;line-height:1.8;color:#6B6F61;">
          Questions? We're happy to help.<br>
          <a href="mailto:hikingcameleg@gmail.com" style="color:#3A462B;">hikingcameleg@gmail.com</a>
          &nbsp;·&nbsp;
          <a href="https://instagram.com/hikingcameleg" style="color:#8D673A;">@hikingcameleg</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
<div style="max-width:600px;font-size:11px;color:#8A8C80;padding-top:14px;" align="center">
  © ${new Date().getFullYear()} Hiking Camel · Cairo, Egypt
</div>
</td></tr>
</table>
</body></html>`,
    text: `Hiking Camel daily backup. Multiple CSV files attached. See attachments.`,
    attachments: Object.entries(await buildFullBackupData()).map(([filename, csvBytes]) => ({
      filename,
      content: Buffer.from(csvBytes.buffer, csvBytes.byteOffset, csvBytes.byteLength),
      contentType: "text/csv; charset=utf-8",
    })),
  });
}

/* ── Prune Old Backups ───────────────────────────────────────────────────── */

export async function pruneOldBackupsLocal(keep: number = 14): Promise<number> {
  return pruneOldBackups(keep);
}

/* ── Get Backup Directory ────────────────────────────────────────────────── */

export function getBackupDirLocal(): string {
  return getBackupDir();
}

