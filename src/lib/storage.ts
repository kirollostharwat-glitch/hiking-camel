import fs from "node:fs/promises";
import path from "node:path";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { FILE_LIMITS } from "./constants";
import { ApiError, getAppUrl } from "./security";

type ImageInfo = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

const globalForStorage = globalThis as unknown as { __hcStorageReady?: boolean };

export function storageRoot(): string {
  const configured = process.env.STORAGE_DIR?.trim() || "./storage";
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

function receiptsRoot(): string {
  return path.join(storageRoot(), "receipts");
}

function productsRoot(): string {
  return path.join(storageRoot(), "products");
}

export async function ensureStorage(): Promise<void> {
  if (globalForStorage.__hcStorageReady) return;
  await fs.mkdir(receiptsRoot(), { recursive: true });
  await fs.mkdir(productsRoot(), { recursive: true });
  globalForStorage.__hcStorageReady = true;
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

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length > maxBytes) throw new ApiError(413, "validation.fileSize");

  const info = detectImageType(buffer);
  if (!info || info.mime !== declared) {
    throw new ApiError(400, "validation.fileType");
  }

  return { buffer, info };
}

function assertInside(root: string, candidate: string): string {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(candidate);
  if (resolved !== resolvedRoot && !resolved.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new ApiError(400, "errors.invalidRequest");
  }
  return resolved;
}

export async function saveReceipt(
  file: File,
): Promise<{ relativePath: string; mime: string; size: number }> {
  await ensureStorage();
  const { buffer, info } = await validateImage(file, FILE_LIMITS.receiptBytes);
  const filename = `${randomUUID()}.${info.ext}`;
  const absolute = assertInside(receiptsRoot(), path.join(receiptsRoot(), filename));
  await fs.writeFile(absolute, buffer, { mode: 0o600 });
  return {
    relativePath: `receipts/${filename}`,
    mime: info.mime,
    size: buffer.length,
  };
}

export async function saveProductImage(file: File): Promise<{ url: string; path: string }> {
  await ensureStorage();
  const { buffer, info } = await validateImage(file, FILE_LIMITS.productImageBytes);
  const filename = `${randomUUID()}.${info.ext}`;
  const absolute = assertInside(productsRoot(), path.join(productsRoot(), filename));
  await fs.writeFile(absolute, buffer, { mode: 0o644 });
  return { url: `/api/product-images/${filename}`, path: `products/${filename}` };
}

export async function deleteStoredFile(relativePath: string): Promise<void> {
  try {
    const root = storageRoot();
    const absolute = assertInside(root, path.join(root, relativePath));
    await fs.unlink(absolute);
  } catch {
    // Cleanup is best effort.
  }
}

export async function readPrivateFile(
  relativePath: string,
): Promise<{ buffer: Buffer; mime: string } | null> {
  try {
    const root = storageRoot();
    if (!relativePath.startsWith("receipts/")) return null;
    const absolute = assertInside(root, path.join(root, relativePath));
    const buffer = await fs.readFile(absolute);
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
    const absolute = assertInside(productsRoot(), path.join(productsRoot(), filename));
    const buffer = await fs.readFile(absolute);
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
