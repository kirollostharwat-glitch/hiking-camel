import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";

// Only checkout, order history and admin require an account. Browsing the
// shop, cart and contact page is open to guests.
const PROTECTED_PREFIXES = ["/checkout", "/orders", "/admin"];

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
  login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/checkout/:path*", "/orders/:path*", "/admin/:path*"],
};
