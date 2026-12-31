/**
 * Client-safe admin identity constants and validation helpers.
 * Never put secrets (ADMIN_PASSWORD / SESSION_SECRET) here.
 */
import type { Post } from "./types";

export const ADMIN_EMAIL = "admin@iedctec";
export const ADMIN_NAME = "Admin";
export const ADMIN_USER_ID = "admin_001";
export const ADMIN_POST: Post = "admin";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isReservedAdminEmail(email: string): boolean {
  return normalizeEmail(email) === normalizeEmail(ADMIN_EMAIL);
}

export function isReservedAdminName(name: string): boolean {
  return name.trim().toLowerCase() === ADMIN_NAME.toLowerCase();
}

export function isReservedAdminPost(post: unknown): boolean {
  return typeof post === "string" && post.trim().toLowerCase() === ADMIN_POST;
}

/** True when the value tries to claim the reserved admin email, name or post. */
export function isReservedAdminIdentity(input: {
  email?: unknown;
  name?: unknown;
  post?: unknown;
  role?: unknown;
}): boolean {
  return (
    (typeof input.email === "string" && isReservedAdminEmail(input.email)) ||
    (typeof input.name === "string" && isReservedAdminName(input.name)) ||
    isReservedAdminPost(input.post) ||
    isReservedAdminPost(input.role) ||
    input.role === "admin"
  );
}
