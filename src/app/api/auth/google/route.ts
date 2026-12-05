import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { enforceRateLimit, errorResponse, getAppUrl, safeNextPath } from "@/lib/security";

export const runtime = "nodejs";

const STATE_COOKIE = "hc_google_state";
const VERIFIER_COOKIE = "hc_google_verifier";
const NEXT_COOKIE = "hc_google_next";

export async function GET(request: Request) {
  try {
    enforceRateLimit("google-start", request, { points: 30, windowMs: 15 * 60_000 });

    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const nextPath = safeNextPath(new URL(request.url).searchParams.get("next"), "");
    if (!clientId || !process.env.GOOGLE_CLIENT_SECRET?.trim()) {
      const login = new URL("/login?error=google_disabled", getAppUrl());
      if (nextPath) login.searchParams.set("next", nextPath);
      return NextResponse.redirect(login);
    }

    const state = randomBytes(24).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const redirectUri = `${getAppUrl()}/api/auth/google/callback`;

    const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorize.searchParams.set("client_id", clientId);
    authorize.searchParams.set("redirect_uri", redirectUri);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("scope", "openid email profile");
    authorize.searchParams.set("state", state);
    authorize.searchParams.set("code_challenge", challenge);
    authorize.searchParams.set("code_challenge_method", "S256");
    authorize.searchParams.set("prompt", "select_account");
    authorize.searchParams.set("access_type", "online");

    const response = NextResponse.redirect(authorize.toString());
    const secure = getAppUrl().startsWith("https://");
    const base = {
      httpOnly: true,
      secure,
      sameSite: "lax" as const,
      path: "/",
      maxAge: 600,
    };
    response.cookies.set({ ...base, name: STATE_COOKIE, value: state });
    response.cookies.set({ ...base, name: VERIFIER_COOKIE, value: verifier });
    if (nextPath) {
      response.cookies.set({ ...base, name: NEXT_COOKIE, value: nextPath });
    }
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
