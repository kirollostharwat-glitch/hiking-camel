#!/usr/bin/env node
/**
 * Generate a password hash for ADMIN_PASSWORD_HASH using Web Crypto API (PBKDF2).
 * Usage: npm run admin:hash -- "your strong password"
 */
import { hashPassword } from "../src/lib/crypto.js";

const password = process.argv.slice(2).join(" ");

if (!password) {
  console.error('Usage: npm run admin:hash -- "your strong password"');
  process.exit(1);
}

if (password.length < 10) {
  console.error("Please use a password with at least 10 characters.");
  process.exit(1);
}

const hash = await hashPassword(password);
// Next.js expands `$NAME` in .env values, which would truncate the hash.
 // Escape the dollar signs so the value survives @next/env parsing intact.
const escaped = hash.replace(/\$/g, "\\$");
console.log("\nADMIN_PASSWORD_HASH='%s'\n", escaped);
console.log(
  "Copy the line above (including the escaped \\$ signs) into .env, then restart the app.\n",
);