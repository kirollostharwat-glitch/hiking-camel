import { createR2Storage, createLocalStorage, StorageProvider } from "./storage-cloudflare";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { FILE_LIMITS } from "./constants";
import { ApiError, getAppUrl } from "./security";
import { getCloudflareEnv } from "./cloudflare-env";

type ImageInfo = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

const globalForStorage = globalThis as unknown as {
  __storageProvider?: StorageProvider;
};

function isCloudflareEnv(): boolean {
  return typeof globalThis.caches !== "undefined" && "D1Database" in globalThis;
}

function getStorageProvider(): StorageProvider {
  if (globalForStorage.__storageProvider) return globalForStorage.__storageProvider;

  if (isCloudflareEnv()) {
    const env = getCloudflareEnv();
    globalForStorage.__storageProvider = createR2Storage(env.STORAGE);
  } else {
    const configured = process.env.STORAGE_DIR?.trim() || "./storage";
    globalForStorage.__storageProvider = createLocalStorage(configured);
  }
  return globalForStorage.__storageProvider;
}

export function detectImageType(buffer: Buffer): ImageInfo | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

async function validateImage(
  file: File,
  maxBytes: number,
): Promise<{ buffer: Buffer; info: ImageInfo }> {
  if (!file || file.size === 0) throw new ApiError(400, "validation.fileRequired");
  if (file.size > maxBytes) throw new ApiError(413, "validation.fileSize");

  const declared = file.type.toLowerCase();
  if (!FILE_LIMITS.allowedImageMimes.includes(declared as (typeof FILE_LIMITS.allowedImageMimes)[number])) {
    throw new ApiError(400, "validation.fileType");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length > maxBytes) throw new ApiError(413, "validation.fileSize");

  const info = detectImageType(buffer);
  if (!info || info.mime !== declared) {
    throw new ApiError(400, "validation.fileType");
  }

  return { buffer, info };
}

export async function saveReceipt(
  file: File,
): Promise<{ relativePath: string; mime: string; size: number }> {
  const { buffer, info } = await validateImage(file, FILE_LIMITS.receiptBytes);
  const filename = `${randomUUID()}.${info.ext}`;
  const key = `receipts/${filename}`;

  const provider = getStorageProvider();
  await provider.upload(key, buffer.buffer as ArrayBuffer, info.mime);

  return { relativePath: key, mime: info.mime, size: buffer.length };
}

export async function saveProductImage(file: File): Promise<{ url: string; path: string }> {
  const { buffer, info } = await validateImage(file, FILE_LIMITS.productImageBytes);
  const filename = `${randomUUID()}.${info.ext}`;
  const key = `products/${filename}`;

  const provider = getStorageProvider();
  await provider.upload(key, buffer.buffer as ArrayBuffer, info.mime);

  return { url: `/api/product-images/${filename}`, path: key };
}

export async function deleteStoredFile(relativePath: string): Promise<void> {
  try {
    const provider = getStorageProvider();
    await provider.delete(relativePath);
  } catch {
    // Cleanup is best effort.
  }
}

export async function readPrivateFile(
  relativePath: string,
): Promise<{ buffer: Buffer; mime: string } | null> {
  if (!relativePath.startsWith("receipts/")) return null;

  try {
    const provider = getStorageProvider();
    const result = await provider.get(relativePath);
    if (!result) return null;
    const buffer = Buffer.from(result.data);
    const info = detectImageType(buffer);
    if (!info) return null;
    return { buffer, mime: info.mime };
  } catch {
    return null;
  }
}

export async function readProductFile(
  filename: string,
): Promise<{ buffer: Buffer; mime: string } | null> {
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename)) return null;

  try {
    const provider = getStorageProvider();
    const result = await provider.get(`products/${filename}`);
    if (!result) return null;
    const buffer = Buffer.from(result.data);
    const info = detectImageType(buffer);
    if (!info) return null;
    return { buffer, mime: info.mime };
  } catch {
    return null;
  }
}

/* ── Signed, expiring receipt links for admin emails / sheet backup ─────── */

function receiptSecret(): string {
  const secret = process.env.RECEIPT_LINK_SECRET || process.env.AUTH_SECRET;
  if (!secret) throw new Error("RECEIPT_LINK_SECRET is not configured");
  return secret;
}

function hmac(payload: string): string {
  return createHmac("sha256", receiptSecret()).update(payload).digest("base64url");
}

export function createReceiptToken(orderId: string, ttlSeconds = 30 * 24 * 60 * 60): string {
  if (!/^[A-Za-z0-9-]{8,80}$/.test(orderId)) throw new Error("Invalid order id");
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ o: orderId, e: expires })).toString("base64url");
  return `${payload}.${hmac(payload)}`;
}

export function verifyReceiptToken(token: string): { orderId: string } | null {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;
    const expected = hmac(payload);
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !timingSafeEqual(left, right)) return null;

    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      o?: unknown;
      e?: unknown;
    };
    if (typeof parsed.o !== "string" || !/^[A-Za-z0-9-]{8,80}$/.test(parsed.o)) return null;
    if (typeof parsed.e !== "number" || parsed.e < Math.floor(Date.now() / 1000)) return null;
    return { orderId: parsed.o };
  } catch {
    return null;
  }
}

export function buildReceiptReviewUrl(orderId: string): string {
  return `${getAppUrl()}/api/receipts/view?token=${encodeURIComponent(createReceiptToken(orderId))}`;
}