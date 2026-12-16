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
function hasSessionCookie(request: NextRequest): boolean {
  // In Cloudflare Workers, request.cookies may not parse the Cookie header reliably.
  // Fall back to manual parsing of the raw Cookie header.
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return false;
  // Fast check: cookie name followed by '='
  return cookieHeader.includes(`${SESSION_COOKIE}=`);
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = hasSessionCookie(request);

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