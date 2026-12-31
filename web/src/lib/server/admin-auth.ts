import { createHash, timingSafeEqual } from "node:crypto";
import { ADMIN_EMAIL, ADMIN_NAME, ADMIN_USER_ID } from "../admin-identity";

export { ADMIN_EMAIL, ADMIN_NAME, ADMIN_USER_ID };
export {
  normalizeEmail,
  isReservedAdminEmail,
  isReservedAdminName,
  isReservedAdminPost,
  isReservedAdminIdentity,
} from "../admin-identity";

/**
 * Server-only admin credential and secret access.
 * ADMIN_PASSWORD and SESSION_SECRET are read on each call and NEVER sent to the browser.
 */
export function getAdminPassword(): string | null {
  const v = process.env.ADMIN_PASSWORD;
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  return trimmed ? trimmed : null;
}

export function getSessionSecret(): string | null {
  const s = (process.env.SESSION_SECRET || process.env.AUTH_SECRET || "").trim();
  return s ? s : null;
}

export function getMissingAdminAuthEnv(): string[] {
  const missing: string[] = [];
  if (!getAdminPassword()) missing.push("ADMIN_PASSWORD");
  if (!getSessionSecret()) missing.push("SESSION_SECRET");
  return missing;
}

/** Constant-time string comparison (avoids leaking password length/timing). */
export function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}
