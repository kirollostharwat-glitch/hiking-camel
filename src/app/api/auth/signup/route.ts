import { NextResponse, after } from "next/server";
import { sendWelcomeEmail } from "@/lib/email-templates";
import {
  attachLanguageCookie,
  attachSessionCookie,
  createSessionToken,
  hashPassword,
} from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { createUser, getUserByEmail, getSettings, updateUserLanguage } from "@/lib/repo";
import { syncUserToSheet } from "@/lib/sheets";
import { ApiError, assertBodySizeLimit, assertSameOrigin, enforceRateLimit, errorResponse, parseJson } from "@/lib/security";
import { signupSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    enforceRateLimit("signup", request, RATE_LIMITS.signup);

    const body = await parseJson<unknown>(request);
    const data = validate(signupSchema, body);

    enforceRateLimit("signup-account", request, RATE_LIMITS.signup, data.email);

    const existing = await getUserByEmail(data.email);
    if (existing) throw new ApiError(409, "errors.emailInUse", { fields: { email: "errors.emailInUse" } });

    const passwordHash = await hashPassword(data.password);
    let user;
    try {
      user = await createUser({
        id: crypto.randomUUID(),
        email: data.email,
        name: data.name,
        phone: data.phone,
        role: "client",
        passwordHash,
        language: data.language,
        provider: "credentials",
      });
    } catch (error) {
      if (error instanceof Error && /UNIQUE/i.test(error.message)) {
        throw new ApiError(409, "errors.emailInUse", { fields: { email: "errors.emailInUse" } });
      }
      throw error;
    }

    await logActivity(
      "user_signup",
      `New client account: ${user.email}`,
      user.email,
      "api",
    );
    if (data.language !== user.language) await updateUserLanguage(user.id, data.language);

    const token = await createSessionToken({
      ...user,
      passwordHash,
      sessionVersion: 1,
    });
    const response = NextResponse.json(
      {
        ok: true,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        redirect: "/shop",
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
    attachSessionCookie(response, token);
    attachLanguageCookie(response, data.language);

    after(async () => {
      const settings = await getSettings();
      await Promise.allSettled([
        sendWelcomeEmail(user, data.language, settings),
        syncUserToSheet(user),
      ]);
    });

    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
