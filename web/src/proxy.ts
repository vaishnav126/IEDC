import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./lib/server/session";

/**
 * Server-side gate for /admin pages.
 *
 * The session cookie identifies the user only; the proxy cannot reliably re-read
 * the current post from the user store in every runtime, so it gates on
 * "signed in" only. The API routes (requirePermission) and page guards remain
 * authoritative and enforce the role/section permission table on every request.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  if (session) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const target = `/login?next=${encodeURIComponent(`${pathname}${search}`)}`;
  return NextResponse.redirect(new URL(target, request.url));
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};