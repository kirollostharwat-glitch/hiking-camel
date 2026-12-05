import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "./db";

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

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const raw = forwarded?.split(",")[0]?.trim() || realIp?.trim() || "local";
  return raw.slice(0, 100);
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
 * Defense-in-depth CSRF check. SameSite=Lax cookies already protect auth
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

/* ── Rate limiting (SQLite-backed, per IP + bucket) ─────────────────────── */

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
  const db = getDb();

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
