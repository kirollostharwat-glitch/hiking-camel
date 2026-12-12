import { R2Bucket } from "./db-cloudflare";

/**
 * Cloudflare R2 storage wrapper — replaces local filesystem storage.
 */

export interface StorageProvider {
  upload(key: string, data: ArrayBuffer | ReadableStream | string, contentType: string): Promise<string>;
  get(key: string): Promise<{ data: ArrayBuffer; contentType: string } | null>;
  delete(key: string): Promise<void>;
  getSignedUrl(key: string, expiresInSeconds: number): Promise<string>;
}

export function createR2Storage(bucket: R2Bucket): StorageProvider {
  return {
    async upload(key: string, data: ArrayBuffer | ReadableStream | string, contentType: string): Promise<string> {
      await bucket.put(key, data, { httpMetadata: { contentType } });
      return key;
    },

    async get(key: string): Promise<{ data: ArrayBuffer; contentType: string } | null> {
      const obj = await bucket.get(key);
      if (!obj) return null;
      const data = await obj.arrayBuffer();
      const contentType = obj.httpMetadata?.contentType || "application/octet-stream";
      return { data, contentType };
    },

    async delete(key: string): Promise<void> {
      await bucket.delete(key);
    },

    async getSignedUrl(key: string, expiresInSeconds: number): Promise<string> {
      // R2 doesn't have native signed URLs in Workers yet.
      // Use a Worker route or Cloudflare's signed URL feature when available.
      // For now, return a placeholder that the Worker can handle.
      return `/api/storage/${key}?expires=${Math.floor(Date.now() / 1000) + expiresInSeconds}`;
    },
  };
}

/**
 * Local filesystem storage (for development)
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export function createLocalStorage(baseDir: string): StorageProvider {
  const uploadDir = path.join(baseDir, "uploads");
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  return {
    async upload(key: string, data: ArrayBuffer | ReadableStream | string, contentType: string): Promise<string> {
      const ext = contentType.split("/")[1] || "bin";
      const filename = `${crypto.randomUUID()}.${ext}`;
      const fullPath = path.join(uploadDir, filename);

      let buffer: Buffer;
      if (data instanceof ArrayBuffer) {
        buffer = Buffer.from(data);
      } else if (typeof data === "string") {
        buffer = Buffer.from(data, "utf-8");
      } else {
        // ReadableStream - collect chunks
        const chunks: Uint8Array[] = [];
        const reader = data.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
        }
        buffer = Buffer.concat(chunks);
      }

      fs.writeFileSync(fullPath, buffer);
      return filename;
    },

    async get(key: string): Promise<{ data: ArrayBuffer; contentType: string } | null> {
      const fullPath = path.join(uploadDir, key);
      if (!fs.existsSync(fullPath)) return null;

      const buffer = fs.readFileSync(fullPath);
      const ext = path.extname(key).slice(1);
      const contentType = getContentType(ext);
      return { data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), contentType };
    },

    async delete(key: string): Promise<void> {
      const fullPath = path.join(uploadDir, key);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    },

    async getSignedUrl(key: string, expiresInSeconds: number): Promise<string> {
      return `/api/storage/${key}?expires=${Math.floor(Date.now() / 1000) + expiresInSeconds}`;
    },
  };
}

function getContentType(ext: string): string {
  const types: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    pdf: "application/pdf",
    txt: "text/plain",
  };
  return types[ext.toLowerCase()] || "application/octet-stream";
}