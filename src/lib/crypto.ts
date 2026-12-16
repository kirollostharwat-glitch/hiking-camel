/**
 * Cloudflare Workers-compatible cryptography utilities
 * Replaces bcryptjs with Web Crypto API (built into Workers)
 */

const PASSWORD_SALT_LENGTH = 16;
const PASSWORD_HASH_ITERATIONS = 100000;
const PASSWORD_HASH_ALGORITHM = "PBKDF2";
const PASSWORD_HASH_LENGTH = 32;
const PASSWORD_HASH_PREFIX = "wc$";

/**
 * Generate a random salt backed by a regular ArrayBuffer (not SharedArrayBuffer)
 */
export function generateSalt(): Uint8Array {
  const arrayBuffer = new ArrayBuffer(PASSWORD_SALT_LENGTH);
  return new Uint8Array(crypto.getRandomValues(new Uint8Array(arrayBuffer)));
}

/**
 * Hash a password using PBKDF2 with SHA-256
 * Returns a string in format: wc$salt$iterations$hash
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = generateSalt();
  // Create a new ArrayBuffer and copy the salt data to satisfy Web Crypto API type constraints
  const saltBuffer = new ArrayBuffer(salt.byteLength);
  new Uint8Array(saltBuffer).set(salt);
  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);
  
  const key = await crypto.subtle.importKey(
    "raw",
    passwordBuffer,
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  
  const hashBuffer = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBuffer,
      iterations: PASSWORD_HASH_ITERATIONS,
      hash: "SHA-256",
    },
    key,
    PASSWORD_HASH_LENGTH * 8
  );
  
  const hashArray = new Uint8Array(hashBuffer);
  const saltB64 = btoa(String.fromCharCode(...salt));
  const hashB64 = btoa(String.fromCharCode(...hashArray));
  
  return `${PASSWORD_HASH_PREFIX}${saltB64}$${PASSWORD_HASH_ITERATIONS}$${hashB64}`;
}

/**
 * Verify a password against a hash
 * Supports both new Web Crypto format (wc$...) and legacy bcrypt format
 */
export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) {
    return false;
  }
  
  // New Web Crypto format: wc$salt$iterations$hash
  if (hash.startsWith(PASSWORD_HASH_PREFIX)) {
    try {
      const parts = hash.slice(PASSWORD_HASH_PREFIX.length).split("$");
      if (parts.length !== 3) return false;
      
      const saltB64 = parts[0];
      const iterationsStr = parts[1];
      const hashB64 = parts[2];
      if (!saltB64 || !iterationsStr || !hashB64) return false;
      
      const iterations = parseInt(iterationsStr, 10);
      if (isNaN(iterations)) return false;
      
      // Parse salt and hash from base64
      const saltArray = new Uint8Array(atob(saltB64).split("").map(c => c.charCodeAt(0)));
      const expectedHash = new Uint8Array(atob(hashB64).split("").map(c => c.charCodeAt(0)));
      
      // Create ArrayBuffer for salt to satisfy Web Crypto API type constraints
      const saltBuffer = new ArrayBuffer(saltArray.byteLength);
      new Uint8Array(saltBuffer).set(saltArray);
      
      const encoder = new TextEncoder();
      const passwordBuffer = encoder.encode(password);
      
      const key = await crypto.subtle.importKey(
        "raw",
        passwordBuffer,
        { name: "PBKDF2" },
        false,
        ["deriveBits"]
      );
      
      const hashBuffer = await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          salt: saltBuffer,
          iterations,
          hash: "SHA-256",
        },
        key,
        PASSWORD_HASH_LENGTH * 8
      );
      
      const hashArray = new Uint8Array(hashBuffer);
      
      // Constant-time comparison
      if (hashArray.length !== expectedHash.length) return false;
      let result = 0;
      for (let i = 0; i < hashArray.length; i++) {
        // noUncheckedIndexedAccess requires handling possible undefined
        const a = hashArray[i];
        const b = expectedHash[i];
        if (a === undefined || b === undefined) return false;
        result |= a ^ b;
      }
      return result === 0;
    } catch {
      return false;
    }
  }
  
  // Legacy bcrypt format ($2a$/$2b$/$2y$) — still used by existing databases.
  if (/^\$2[aby]\$/.test(hash)) {
    try {
      const mod = (await import("bcryptjs")) as unknown as {
        compare?: (plain: string, hashed: string) => Promise<boolean>;
        default?: { compare?: (plain: string, hashed: string) => Promise<boolean> };
      };
      const compare = mod.compare ?? mod.default?.compare;
      return compare ? await compare(password, hash) : false;
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Generate a secure random token
 */
export function generateToken(length = 32): string {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Generate a secure random UUID
 */
export function generateUUID(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  // Set version (4) and variant bits - handle noUncheckedIndexedAccess
  const byte6 = array[6];
  const byte8 = array[8];
  if (byte6 !== undefined) array[6] = (byte6 & 0x0f) | 0x40;
  if (byte8 !== undefined) array[8] = (byte8 & 0x3f) | 0x80;
  
  return Array.from(array, (byte, i) => {
    if (i === 4 || i === 6 || i === 8 || i === 10) return "-";
    return byte.toString(16).padStart(2, "0");
  }).join("");
}

/**
 * Constant-time string comparison
 */
export function safeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  
  if (aBytes.length !== bBytes.length) return false;
  
  let result = 0;
  for (let i = 0; i < aBytes.length; i++) {
    const aByte = aBytes[i];
    const bByte = bBytes[i];
    if (aByte === undefined || bByte === undefined) return false;
    result |= aByte ^ bByte;
  }
  return result === 0;
}

/**
 * Generate HMAC-SHA256 signature
 */
export async function hmacSha256(key: string, data: string): Promise<string> {
  const keyBuffer = new TextEncoder().encode(key);
  const dataBuffer = new TextEncoder().encode(data);
  
  const keyObj = await crypto.subtle.importKey(
    "raw",
    keyBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  
  const signature = await crypto.subtle.sign("HMAC", keyObj, dataBuffer);
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}