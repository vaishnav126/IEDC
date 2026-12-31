import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "./env";
import { getSessionSecret } from "./admin-auth";
import type { Post } from "../types";

export const SESSION_COOKIE_NAME = serverEnv.sessionCookieName || "iedc_session";
const SESSION_MAX_AGE_SECONDS = Math.max(60 * 60, serverEnv.sessionTtlDays * 24 * 60 * 60);

export type SessionPayload = {
  uid: string;
  post: Post;
  email: string;
  name: string;
  iat: number;
  exp: number;
};

function b64urlEncode(input: string | Buffer): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8");
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function b64urlDecode(input: string): Buffer {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  const b64 = input.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return Buffer.from(b64, "base64");
}

function sign(unsigned: string, secret: string): string {
  return b64urlEncode(createHmac("sha256", secret).update(unsigned).digest());
}

/** Creates a signed session token. Requires SESSION_SECRET (or AUTH_SECRET). */
export function createSessionToken(payload: Omit<SessionPayload, "iat" | "exp">): string {
  const secret = getSessionSecret();
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  const now = Math.floor(Date.now() / 1000);
  const full: SessionPayload = { ...payload, iat: now, exp: now + SESSION_MAX_AGE_SECONDS };
  const body = b64urlEncode(JSON.stringify(full));
  const sig = sign(body, secret);
  return `${body}.${sig}`;
}

/** Verifies signature and expiry of a signed session token. */
export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const secret = getSessionSecret();
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = sign(body, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(b64urlDecode(body).toString("utf8")) as Partial<SessionPayload>;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.uid !== "string" || !parsed.uid) return null;
    if (typeof parsed.email !== "string" || typeof parsed.name !== "string") return null;
    if (typeof parsed.post !== "string") return null;
    if (typeof parsed.exp !== "number" || typeof parsed.iat !== "number") return null;
    if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: serverEnv.isProduction,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    if (k !== name) continue;
    try {
      return decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      return part.slice(idx + 1).trim();
    }
  }
  return null;
}
