import { NextResponse } from "next/server";
import { mockAdminUser, mockUsers } from "./mock-data";
import type { Post, User } from "./types";
import { verifySessionToken, readCookieValue, SESSION_COOKIE_NAME } from "./server/session";
import { isReservedAdminEmail, normalizeEmail } from "./server/admin-auth";
import { canAccessSection, type AdminSection } from "../config/roles";
import { getDataStore } from "./server/storage";
import { toPublicUser, type StoredUser } from "./server/data-store";

/**
 * Server-side auth.
 *
 * The signed HTTP-only session cookie identifies the user only (uid).
 * For non-admin users the current post is re-read from the user store on every
 * request so a demotion takes effect immediately. The reserved admin is
 * recognised by reserved identity + a valid admin session.
 *
 * AUTH_STUB_ALLOW_MOCK is OFF: no implicit mock user and no client role headers.
 * Header `x-iedc-unauthenticated: 1` forces an unauthenticated request (test helper).
 */
export const AUTH_STUB_ALLOW_MOCK = false;

export type AuthResult =
  | { ok: true; user: User }
  | { ok: false; response: NextResponse };

export type AuthActor = {
  id: string;
  name: string;
  post: Post;
  email?: string;
};

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: { message, ...extra } }, { status });
}

function getRequestHeader(request: Request, name: string): string | null {
  try {
    return request.headers.get(name);
  } catch {
    return null;
  }
}

function hasUnauthenticatedHeader(request: Request): boolean {
  const value = (getRequestHeader(request, "x-iedc-unauthenticated") || "").trim().toLowerCase();
  return value === "1" || value === "true";
}

function resolveReservedAdmin(payload: { uid: string; post: Post; email: string; name: string }): User | null {
  if (payload.post !== "admin") return null;
  if (!isReservedAdminEmail(payload.email)) return null;
  return {
    ...mockAdminUser,
    id: payload.uid || mockAdminUser.id,
    email: normalizeEmail(payload.email),
    name: payload.name || mockAdminUser.name,
    post: "admin",
    role: "admin",
  };
}

function resolveMockUserById(id: string): User | null {
  return mockUsers.find((u) => u.id === id) ?? null;
}

async function resolveStoredUserById(id: string): Promise<User | null> {
  try {
    const store = getDataStore();
    const found = await store.users.getById(id);
    return found ? toPublicUser(found as StoredUser) : null;
  } catch {
    // Keep existing mock/in-memory flows working when no store is configured.
    return resolveMockUserById(id);
  }
}

export async function getCurrentUser(request: Request): Promise<User | null> {
  if (hasUnauthenticatedHeader(request)) return null;

  const token = readCookieValue(getRequestHeader(request, "cookie"), SESSION_COOKIE_NAME);
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const admin = resolveReservedAdmin(payload);
  if (admin) return admin;

  const stored = await resolveStoredUserById(payload.uid);
  if (stored) return stored;

  // Fallback for mock signup sessions where the user exists only in mockUsers memory.
  return resolveMockUserById(payload.uid);
}

export async function requireAuth(request: Request): Promise<AuthResult> {
  const user = await getCurrentUser(request);
  if (!user) {
    return { ok: false, response: jsonError("Authentication required.", 401) };
  }
  return { ok: true, user };
}

export async function requireRole(request: Request, allowedPosts: readonly Post[]): Promise<AuthResult> {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;
  if (!allowedPosts.includes(auth.user.post)) {
    return {
      ok: false,
      response: jsonError("You do not have permission to perform this action.", 403),
    };
  }
  return auth;
}

export async function requirePermission(request: Request, section: AdminSection): Promise<AuthResult> {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;
  if (!canAccessSection(auth.user.post, section)) {
    return {
      ok: false,
      response: jsonError("You do not have permission to perform this action.", 403),
    };
  }
  return auth;
}

export function actorFromUser(user: Pick<User, "id" | "name" | "post" | "email">): AuthActor {
  return { id: user.id, name: user.name, post: user.post, email: user.email };
}