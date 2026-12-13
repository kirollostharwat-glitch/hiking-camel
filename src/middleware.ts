import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";

// Login-first: checkout, orders, contact, admin require an account.
// Root (/), shop (/shop), and cart (/cart) are public — anyone can browse.
const PROTECTED_PREFIXES = ["/checkout", "/orders", "/contact", "/admin"];

/**
 * Lightweight login gate: bounces visitors without a session cookie to the
 * login page early. Cryptographic verification and role checks still happen
 * server-side in every layout, page and API route.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has(SESSION_COOKIE);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!isProtected || signedIn) return NextResponse.next();

  const login = new URL("/login", request.url);
  const nextPath = `${pathname}${search}`;
  login.searchParams.set("next", nextPath);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/", "/shop/:path*", "/cart/:path*", "/checkout/:path*", "/orders/:path*", "/contact/:path*", "/admin/:path*"],
};