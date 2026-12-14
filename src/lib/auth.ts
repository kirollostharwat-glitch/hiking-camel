import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { hashPassword, verifyPassword } from "./crypto";
import {
  LANGUAGE_COOKIE,
  SESSION_COOKIE,
  SESSION_DAYS,
} from "./constants";
import { getUserById, getAdminUserByEmail } from "./repo";
import { ApiError, getAppOrigin } from "./security";
import type { AdminRole, DbUser, Language, SessionUser, User } from "./types";

// Re-export for backward compatibility
export { hashPassword, verifyPassword } from "./crypto";

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET is missing or too short. Set a random 32+ character secret in .env.",
    );
  }
  return new TextEncoder().encode(secret);
}

export function shouldUseSecureCookies(): boolean {
  try {
    return new URL(getAppOrigin()).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

export async function createSessionToken(user: User): Promise<string> {
  return new SignJWT({ role: user.role, ver: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getSecretKey());
}

export function sessionCookieOptions(maxAge = SESSION_DAYS * 24 * 60 * 60) {
  return {
    name: SESSION_COOKIE,
    httpOnly: true,
    secure: shouldUseSecureCookies(),
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}

export function languageCookieOptions(maxAge = 365 * 24 * 60 * 60) {
  return {
    name: LANGUAGE_COOKIE,
    httpOnly: true,
    secure: shouldUseSecureCookies(),
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set({ ...sessionCookieOptions(), value: token });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({ ...sessionCookieOptions(0), value: "" });
}

export function attachLanguageCookie(response: NextResponse, language: Language): void {
  response.cookies.set({ ...languageCookieOptions(), value: language });
}

async function loadSession(): Promise<SessionUser | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.sub !== "string") return null;
    if (typeof payload.ver !== "number") return null;

    const user = await getUserById(payload.sub);
    if (!user) return null;
    if (user.sessionVersion !== payload.ver) return null;

    // For admin users, also check admin_users table session_version
    if (user.role === "admin") {
      const adminUser = await getAdminUserByEmail(user.email);
      if (adminUser && adminUser.sessionVersion !== payload.ver) return null;
      if (adminUser && !adminUser.active) return null;
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      language: user.language,
    };
  } catch {
    return null;
  }
}

export const getSessionUser = cache(loadSession);

export async function getLanguage(): Promise<Language> {
  const store = await cookies();
  const value = store.get(LANGUAGE_COOKIE)?.value;
  return value === "ar" ? "ar" : "en";
}

export async function requireApiUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "errors.unauthorized");
  return user;
}

export async function requireApiAdmin(): Promise<SessionUser> {
  const user = await requireApiUser();
  if (user.role !== "admin") throw new ApiError(403, "errors.forbidden");
  return user;
}

export async function requireApiOwner(): Promise<SessionUser> {
  const user = await requireApiAdmin();
  const adminUser = await getAdminUserByEmail(user.email);
  if (!adminUser || adminUser.role !== "owner") throw new ApiError(403, "errors.forbidden");
  return user;
}

export async function requireApiManagerOrOwner(): Promise<SessionUser> {
  const user = await requireApiAdmin();
  const adminUser = await getAdminUserByEmail(user.email);
  if (!adminUser || !["owner", "manager"].includes(adminUser.role)) throw new ApiError(403, "errors.forbidden");
  return user;
}

export async function getAdminRoleFromSession(user: SessionUser): Promise<AdminRole | null> {
  const adminUser = await getAdminUserByEmail(user.email);
  return adminUser?.role ?? null;
}

export async function requirePageUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    const next = nextPath ? `?next=${encodeURIComponent(nextPath)}` : "";
    redirect(`/login${next}`);
  }
  return user;
}

export async function requirePageAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Fadmin");
  if (user.role !== "admin") redirect("/shop");
  return user;
}



export function publicSessionUser(user: DbUser): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    language: user.language,
  };
}
