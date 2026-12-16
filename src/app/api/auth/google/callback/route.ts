import { NextResponse, after } from "next/server";
import { cookies } from "next/headers";
import { attachLanguageCookie, attachSessionCookie, createSessionToken, getLanguage } from "@/lib/auth";
import { sendWelcomeEmail } from "@/lib/email-templates";
import { logActivity } from "@/lib/db";
import { createUser, getUserByEmail, getSettings, toPublicUser } from "@/lib/repo";
import { syncUserToSheet } from "@/lib/sheets";
import { cleanText, getAppUrl, safeEqual, safeNextPath } from "@/lib/security";

export const runtime = "nodejs";

const STATE_COOKIE = "hc_google_state";
const VERIFIER_COOKIE = "hc_google_verifier";
const NEXT_COOKIE = "hc_google_next";

function clearState(response: NextResponse) {
  response.cookies.set({ name: STATE_COOKIE, value: "", path: "/", maxAge: 0 });
  response.cookies.set({ name: VERIFIER_COOKIE, value: "", path: "/", maxAge: 0 });
  response.cookies.set({ name: NEXT_COOKIE, value: "", path: "/", maxAge: 0 });
}

function fail(reason: string): NextResponse {
  const response = NextResponse.redirect(new URL(`/login?error=${reason}`, getAppUrl()));
  clearState(response);
  return response;
}

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return fail("google_disabled");

  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const oauthError = url.searchParams.get("error");
    if (oauthError) return fail("google_cancelled");
    if (!code || !state) return fail("google_failed");

    const store = await cookies();
    const savedState = store.get(STATE_COOKIE)?.value;
    const verifier = store.get(VERIFIER_COOKIE)?.value;
    const nextPath = safeNextPath(store.get(NEXT_COOKIE)?.value, "");
    if (!savedState || !verifier || !safeEqual(savedState, state)) return fail("google_failed");

    const redirectUri = `${getAppUrl()}/api/auth/google/callback`;
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        code_verifier: verifier,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!tokenResponse.ok) {
      console.error("[hiking-camel] Google token exchange failed", tokenResponse.status);
      return fail("google_failed");
    }

    const tokens = (await tokenResponse.json()) as { access_token?: string };
    if (!tokens.access_token) return fail("google_failed");

    const userInfoResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!userInfoResponse.ok) return fail("google_failed");

    const info = (await userInfoResponse.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
      given_name?: string;
    };

    const email = info.email?.trim().toLowerCase();
    if (!email || info.email_verified !== true || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail("google_failed");
    }

    const name = cleanText(info.name || info.given_name || email.split("@")[0] || "Hiking Camel client", 80);
    const language = await getLanguage();

    let user = await getUserByEmail(email);
    let created = false;
    if (!user) {
      const baseUser = await createUser({
        id: crypto.randomUUID(),
        email,
        name,
        phone: null,
        role: "client",
        language,
        provider: "google",
        passwordHash: null,
      });
      user = await getUserByEmail(baseUser.email);
      created = true;
      if (!user) return fail("google_failed");
      await logActivity(
        "user_signup",
        `New Google client account: ${user.email}`,
        user.email,
        "api",
      );
    }

    const token = await createSessionToken(user);
    const redirect =
      user.role === "admin" ? "/admin" : safeNextPath(nextPath, "/shop");
    const response = NextResponse.redirect(new URL(redirect, getAppUrl()));
    attachSessionCookie(response, token);
    attachLanguageCookie(response, user.language);
    clearState(response);

    const finalUser = user;
    if (created) {
      after(async () => {
        const publicUser = toPublicUser(finalUser);
        const settings = await getSettings();
        await Promise.allSettled([
          sendWelcomeEmail({ email: publicUser.email, name: publicUser.name }, publicUser.language, settings),
          syncUserToSheet(finalUser),
        ]);
      });
    }

    return response;
  } catch (error) {
    console.error("[hiking-camel] Google callback failed", error);
    return fail("google_failed");
  }
}
