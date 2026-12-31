import { NextResponse } from "next/server";
import { mockAdminUser, mockUsers } from "./mock-data";
import type { Post, User } from "./types";
import { verifySessionToken, readCookieValue, SESSION_COOKIE_NAME } from "./server/session";
import { isReservedAdminEmail, normalizeEmail } from "./server/admin-auth";

/**
 * Server-side auth.
 *
 * Sessions are signed HTTP-only cookies (SESSION_SECRET) issued by
 * /api/auth/login and /api/auth/signup. The `post` claim comes from the verified
 * server-side session / user record; client-sent role/post headers are ignored.
 *
 * AUTH_STUB_ALLOW_MOCK is OFF: no implicit mock user. Header
 * `x-iedc-unauthenticated: 1` forces an unauthenticated request (test helper).
 */
export const AUTH_STUB_ALLOW_MOCK = false;

export type AuthResult =
  | { ok: true; user: User }
  | { ok: false; response: NextResponse };

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: { message, ...extra } }, { status });
}

export async function getCurrentUser(request: Request): Promise<User | null> {
  if (request.headers.get("x-iedc-unauthenticated") === "1") return null;

  const token = readCookieValue(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  const session = verifySessionToken(token);
  if (!session) return null;

  // Only the reserved admin email backed by a signed `admin` session is admin.
  if (isReservedAdminEmail(session.email) && session.post === "admin") {
    return {
      ...mockAdminUser,
      id: session.uid || mockAdminUser.id,
      name: session.name || mockAdminUser.name,
    };
  }

  // For all other users, the server-side user record is authoritative.
  const existing = mockUsers.find(
    (u) => u.id === session.uid && normalizeEmail(u.email) === normalizeEmail(session.email),
  );
  if (!existing) return null;
  return { ...existing };
}

export async function requireAuth(request: Request): Promise<AuthResult> {
  const user = await getCurrentUser(request);
  if (!user) {
    return { ok: false, response: jsonError("Authentication required.", 401) };
  }
  return { ok: true, user };
}

export function hasRole(user: Pick<User, "post">, roles: Post[]) {
  return roles.includes(user.post);
}

export async function requireRole(request: Request, roles: Post[]): Promise<AuthResult> {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;
  if (!hasRole(auth.user, roles)) {
    return { ok: false, response: jsonError("You do not have permission to perform this action.", 403) };
  }
  return auth;
}

/** Only `admin` can open /admin, call admin APIs, or change posts. */
export const ADMIN_POSTS: Post[] = ["admin"];
export const FACULTY_ONLY: Post[] = ["admin"];
