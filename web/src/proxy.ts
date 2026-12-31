import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isReservedAdminEmail } from "./lib/admin-identity";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./lib/server/session";

/**
 * Server-side gate for /admin pages.
 * Only a signed admin session cookie can open /admin; admin APIs enforce the
 * same rule independently via requireRole in each route handler.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  const isAdmin = Boolean(
    session && session.post === "admin" && isReservedAdminEmail(session.email),
  );
  if (isAdmin) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const target = session ? "/" : `/login?next=${encodeURIComponent(`${pathname}${search}`)}`;
  return NextResponse.redirect(new URL(target, request.url));
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
