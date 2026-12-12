import { NextResponse } from "next/server";
import {
  attachLanguageCookie,
  attachSessionCookie,
  createSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { RATE_LIMITS } from "@/lib/constants";
import { getUserByEmail, updateUserLanguage } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
  safeNextPath,
} from "@/lib/security";
import { loginSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");

    const body = await parseJson<unknown>(request);
    const data = validate(loginSchema, body);

    // Single combined rate limit: per IP + email combination
    const { getClientIp } = await import("@/lib/security");
    const ipHash = require("node:crypto").createHash("sha256").update(getClientIp(request)).digest("hex").slice(0, 24);
    const emailHash = require("node:crypto").createHash("sha256").update(data.email.trim().toLowerCase()).digest("hex").slice(0, 24);
    const combinedKey = `login:${ipHash}:${emailHash}`;

    const now = Date.now();
    const resetAt = now + RATE_LIMITS.login.windowMs;
    const db = await getDb();

    const row = db
      .prepare(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
           reset_at = CASE WHEN rate_limits.reset_at <= ? THEN ? ELSE rate_limits.reset_at END
         RETURNING count, reset_at`,
      )
      .get(combinedKey, resetAt, now, now, resetAt) as { count: number; reset_at: number } | undefined;

    if (!row) throw new ApiError(500, "errors.generic");

    if (row.count > RATE_LIMITS.login.points) {
      const retryAfter = Math.max(1, Math.ceil((row.reset_at - now) / 1000));
      throw new ApiError(429, "errors.rateLimited", { retryAfter });
    }

    const user = await getUserByEmail(data.email);
    const valid = await verifyPassword(data.password, user?.passwordHash ?? null);

    if (!user || !valid) {
      throw new ApiError(401, "errors.invalidCredentials", {
        fields: { password: "errors.invalidCredentials" },
      });
    }

    if (data.language && data.language !== user.language) {
      updateUserLanguage(user.id, data.language);
    }
    const language = data.language ?? user.language;

    const token = await createSessionToken(user);
    const redirect =
      user.role === "admin" ? "/admin" : safeNextPath(data.next, "/shop");

    const response = NextResponse.json(
      {
        ok: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          language,
        },
        redirect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
    attachSessionCookie(response, token);
    attachLanguageCookie(response, language);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
