import { NextResponse } from "next/server";

/**
 * POST /api/auth/logout
 * Stub logout endpoint.
 * TODO(T2): clear real auth session/cookies and invalidate server session.
 */
export async function POST() {
  const res = NextResponse.json({ data: { ok: true } });
  // Clear common auth cookie names defensively (real names wired by T2).
  for (const name of ["session", "token", "auth_token", "next-auth.session-token"]) {
    res.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  return res;
}
