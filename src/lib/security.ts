import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, getDbSync, isCloudflareEnv } from "./db";

/* ── Errors ─────────────────────────────────────────────────────────────── */

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  retryAfter?: number;

  constructor(
    status: number,
    code: string,
    options: { fields?: Record<string, string>; retryAfter?: number; message?: string } = {},
  ) {
    super(options.message ?? code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = options.fields;
    this.retryAfter = options.retryAfter;
  }
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    const body: { error: string; fields?: Record<string, string> } = { error: error.code };
    if (error.fields) body.fields = error.fields;
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (error.retryAfter) headers.set("Retry-After", String(error.retryAfter));
    return NextResponse.json(body, { status: error.status, headers });
  }

  console.error("[hiking-camel] Unhandled API error:", error);
  return NextResponse.json(
    { error: "errors.generic" },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

export function jsonResponse(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function parseJson<T>(request: Request): Promise<T> {
  return request.json().catch(() => {
    throw new ApiError(400, "errors.invalidRequest");
  }) as Promise<T>;
}

/* ── Text hygiene ───────────────────────────────────────────────────────── */

/**
 * Normalise untrusted plain text. React escapes output, but stripping control
 * characters and angle brackets adds defence in depth for emails and sheets.
 */
export function cleanText(value: string, maxLength: number): string {
  const normalized = value
    .normalize("NFKC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
  return normalized.slice(0, maxLength);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Prevent CSV/Excel formula injection. */
export function spreadsheetSafe(value: string | number | null | undefined): string | number {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return value;
  const text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) return `'${text}`;
  return text;
}

/* ── Request context ────────────────────────────────────────────────────── */

const TRUSTED_PROXY_HEADER = process.env.TRUSTED_PROXY_HEADER?.trim().toLowerCase() ?? "x-forwarded-for";

/**
 * Extract client IP with optional trusted proxy support.
 * When running behind a known reverse proxy (e.g., Railway, Vercel, Cloudflare),
 * set TRUSTED_PROXY_HEADER to the header name the proxy uses (e.g., "cf-connecting-ip",
 * "x-vercel-forwarded-for", "x-forwarded-for").
 * The header value is split by comma and the first (leftmost) IP is used.
 */
export function getClientIp(request: Request): string {
  const headerName = TRUSTED_PROXY_HEADER;
  const headerValue = request.headers.get(headerName);
  if (headerValue) {
    const ip = headerValue.split(",")[0]?.trim();
    if (ip && isValidIp(ip)) return ip.slice(0, 45);
  }
  // Fallback: use x-real-ip if present
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && isValidIp(realIp)) return realIp.slice(0, 45);
  // Last resort: connection remote address (not available in Next.js, return "local")
  return "local";
}

function isValidIp(ip: string): boolean {
  // Basic IPv4/IPv6 validation
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;
  return ipv4Regex.test(ip) || ipv6Regex.test(ip) || ip === "local";
}

export function getAppOrigin(): string {
  try {
    return new URL(process.env.APP_URL || "http://localhost:3000").origin;
  } catch {
    return "http://localhost:3000";
  }
}

export function getAppUrl(): string {
  return getAppOrigin();
}

/**
 * Defense-in-depth CSRF check. SameSite=Strict cookies already protect auth
 * mutations; this rejects any request whose Origin points to another site.
 */
export function assertSameOrigin(request: Request): void {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    throw new ApiError(403, "errors.csrf");
  }

  const origin = request.headers.get("origin");
  if (!origin) return;

  const allowed = new Set<string>([getAppOrigin()]);
  const forwardedHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (forwardedHost) {
    try {
      allowed.add(`${new URL(origin).protocol}//${forwardedHost}`);
      allowed.add(`https://${forwardedHost}`);
    } catch {
      // ignore malformed origin
    }
  }

  if (!allowed.has(origin)) {
    throw new ApiError(403, "errors.csrf");
  }
}

/* ── Rate limiting (hybrid: in-memory for Cloudflare, SQLite for local) ────── */

// In-memory rate limit store for Cloudflare (per instance)
const memoryRateLimits = new Map<string, { count: number; resetAt: number }>();
let lastCleanup = 0;

export function enforceRateLimit(
  bucket: string,
  request: Request,
  limit: { points: number; windowMs: number },
  extraKey?: string,
): { remaining: number; resetAt: number } {
  const ipHash = createHash("sha256").update(getClientIp(request)).digest("hex").slice(0, 24);
  const extra = extraKey
    ? `:${createHash("sha256").update(extraKey.trim().toLowerCase()).digest("hex").slice(0, 24)}`
    : "";
  const key = `${bucket}:${ipHash}${extra}`;
  const now = Date.now();
  const resetAt = now + limit.windowMs;

  const isCloudflare = isCloudflareEnv();

  if (isCloudflare) {
    // Cloudflare: use in-memory Map
    const now = Date.now();
    
    // Cleanup old entries periodically
    if (now - lastCleanup > 5 * 60_000) {
      lastCleanup = now;
      for (const [k, v] of memoryRateLimits.entries()) {
        if (v.resetAt < now) memoryRateLimits.delete(k);
      }
    }

    const existing = memoryRateLimits.get(key);
    if (existing && existing.resetAt > Date.now()) {
      existing.count += 1;
    } else {
      memoryRateLimits.set(key, { count: 1, resetAt });
    }

    const entry = memoryRateLimits.get(key)!;
    if (entry.count > limit.points) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - Date.now()) / 1000));
      throw new ApiError(429, "errors.rateLimited", { retryAfter });
    }

    return {
      remaining: Math.max(0, limit.points - entry.count),
      resetAt: entry.resetAt,
    };
  } else {
    // Local: use SQLite database
    const db = getDbSync();
    const now = Date.now();
    const resetAt = now + limit.windowMs;

    if (now - lastCleanup > 5 * 60_000) {
      lastCleanup = now;
      try {
        db.prepare("DELETE FROM rate_limits WHERE reset_at < ?").run(now);
      } catch {
        // Best effort only.
      }
    }

    const row = db
      .prepare(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
           reset_at = CASE WHEN rate_limits.reset_at <= ? THEN ? ELSE rate_limits.reset_at END
         RETURNING count, reset_at`,
      )
      .get(key, resetAt, now, now, resetAt) as { count: number; reset_at: number } | undefined;

    if (!row) throw new ApiError(500, "errors.generic");

    if (row.count > limit.points) {
      const retryAfter = Math.max(1, Math.ceil((row.reset_at - now) / 1000));
      throw new ApiError(429, "errors.rateLimited", { retryAfter });
    }

    return {
      remaining: Math.max(0, limit.points - row.count),
      resetAt: row.reset_at,
    };
  }
}

/* ── Constant-time comparison helper ────────────────────────────────────── */

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Only allow internal, non-protocol-relative redirects. */
export function safeNextPath(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (value.startsWith("/api")) return fallback;
  return value.slice(0, 300);
}

/* ── Request body size limit helper ─────────────────────────────────────── */

export const BODY_SIZE_LIMITS = {
  json: 100 * 1024, // 100 KB for JSON APIs
  form: 8 * 1024 * 1024, // 8 MB for multipart forms (file uploads)
} as const;

export function assertBodySizeLimit(request: Request, limitKey: keyof typeof BODY_SIZE_LIMITS): void {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const size = Number(contentLength);
    if (Number.isFinite(size) && size > BODY_SIZE_LIMITS[limitKey]) {
      throw new ApiError(413, "validation.fileSize");
    }
  }
}
