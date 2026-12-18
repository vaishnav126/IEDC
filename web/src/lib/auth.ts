import { NextResponse } from "next/server";
import { mockUser } from "./mock-data";
import type { Post, User } from "./types";

/**
 * Auth helpers (scaffold).
 *
 * REAL IMPLEMENTATION (TODO T2/T0):
 * - Derive the current user from a verified server-side session/JWT cookie.
 * - Load the user record (including `post`) from the DB.
 * - NEVER trust client-sent role/post fields.
 *
 * Scaffold behavior:
 * - If `x-iedc-user-id` header is absent, we treat the request as the mock session user
 *   (to keep local scaffold usable). Return 401 by switching AUTH_STUB_ALLOW_MOCK=false.
 * - To simulate unauthenticated in dev, send header `x-iedc-unauthenticated: 1`.
 * - To simulate role, DO NOT use client role headers in real code; this stub only supports
 *   unauthenticated simulation. Role comes from the server-side user record.
 */
const AUTH_STUB_ALLOW_MOCK = true;

export type AuthResult =
  | { ok: true; user: User }
  | { ok: false; response: NextResponse };

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: { message, ...extra } }, { status });
}

export async function getCurrentUser(request: Request): Promise<User | null> {
  // TODO(T2): verify session cookie/JWT and fetch user from DB.
  if (request.headers.get("x-iedc-unauthenticated") === "1") return null;

  // Example of real shape:
  // const session = await readSession(request); if (!session) return null;
  // return await db.user.findUnique({ where: { id: session.userId } });
  if (AUTH_STUB_ALLOW_MOCK) return mockUser;
  return null;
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

export const ADMIN_POSTS: Post[] = ["student_lead", "faculty_coordinator"];
export const FACULTY_ONLY: Post[] = ["faculty_coordinator"];
