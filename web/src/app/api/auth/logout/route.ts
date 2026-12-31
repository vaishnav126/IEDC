import { ok } from "../../../../lib/server/api-response";
import { getSessionCookieOptions, SESSION_COOKIE_NAME } from "../../../../lib/server/session";

/** POST /api/auth/logout — clears the signed HTTP-only session cookie. */
export async function POST() {
  const res = ok({ ok: true as const, signedOut: true as const });
  const opts = getSessionCookieOptions();
  res.cookies.set(SESSION_COOKIE_NAME, "", { ...opts, maxAge: 0 });
  // Clear common legacy auth cookie names defensively.
  for (const name of ["session", "token", "auth_token", "next-auth.session-token"]) {
    res.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  return res;
}
