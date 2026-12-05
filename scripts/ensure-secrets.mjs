#!/usr/bin/env node
/**
 * Ensure critical secrets exist in .env — generate strong 48-byte base64url
 * values if missing or empty. Never overwrites existing values.
 *
 * Run on startup (dev) or during build/deploy (production).
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ENV_PATH = path.resolve(process.cwd(), ".env");
const REQUIRED_SECRETS = [
  { key: "RECEIPT_LINK_SECRET", bytes: 48, desc: "Signs secure receipt view links" },
  { key: "CRON_SECRET", bytes: 48, desc: "Authenticates /api/cron/backup endpoint" },
  { key: "SESSION_SECRET", bytes: 48, desc: "Signs session cookies (JWT)" },
];

function generateSecret(bytes) {
  return crypto.randomBytes(bytes).toString("base64url");
}

function readEnv() {
  const map = new Map();
  if (!fs.existsSync(ENV_PATH)) return map;

  const content = fs.readFileSync(ENV_PATH, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    map.set(key, value);
  }
  return map;
}

function writeEnv(entries) {
  const lines = [];
  if (fs.existsSync(ENV_PATH)) {
    const content = fs.readFileSync(ENV_PATH, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        lines.push(line);
        continue;
      }
      const eq = trimmed.indexOf("=");
      if (eq === -1) {
        lines.push(line);
        continue;
      }
      const key = trimmed.slice(0, eq).trim();
      if (entries.has(key)) {
        const value = entries.get(key);
        lines.push(`${key}="${value}"`);
        entries.delete(key);
      } else {
        lines.push(line);
      }
    }
  }
  for (const [key, value] of entries) {
    lines.push(`${key}="${value}"`);
  }
  fs.writeFileSync(ENV_PATH, lines.join("\n") + "\n", "utf8");
}

function main() {
  console.log("[ensure-secrets] Checking .env for required secrets...");
  const env = readEnv();
  let modified = false;

  for (const { key, bytes, desc } of REQUIRED_SECRETS) {
    const existing = env.get(key)?.trim();
    if (!existing) {
      const secret = generateSecret(bytes);
      env.set(key, secret);
      console.log(`[ensure-secrets] ✓ Generated ${key} (${bytes} bytes, base64url) — ${desc}`);
      modified = true;
    } else {
      console.log(`[ensure-secrets] ✓ ${key} already set (${existing.length} chars)`);
    }
  }

  // Ensure BACKUP_DIR has a sensible default if not set
  const backupDir = env.get("BACKUP_DIR")?.trim();
  if (!backupDir) {
    env.set("BACKUP_DIR", "./backups");
    console.log("[ensure-secrets] ✓ Set BACKUP_DIR=./backups");
    modified = true;
  }

  if (modified) {
    writeEnv(env);
    console.log("[ensure-secrets] .env updated with new values.");
  } else {
    console.log("[ensure-secrets] All secrets present — no changes needed.");
  }
}

main();