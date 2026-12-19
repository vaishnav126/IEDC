import { NextResponse } from "next/server";
import { jsonError, requireAuth } from "../../../lib/auth";
import { optionalString } from "../../../lib/validate";
import { isValidIndianMobile } from "../../../lib/utils";
import { rememberGamesUser } from "../../../lib/repos/games";

/**
 * GET /api/me (auth required)
 * Returns the current user's profile. `post` is read-only.
 */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json({ data: auth.user });
}

/**
 * PATCH /api/me (auth required)
 * Allowed: name, college, semester, photoUrl, phone, showOnLeaderboard.
 * Email is read-only (comes from account sign-in).
 * NOT allowed: post/role/id/email.
 */
export async function PATCH(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  // Explicitly forbid privilege escalation / identity changes.
  if ("post" in body || "role" in body || "id" in body) {
    return jsonError("post/role cannot be changed via this endpoint.", 403);
  }
  if ("email" in body) {
    return jsonError("Email comes from your sign-in account and cannot be changed here.", 400);
  }

  const name = optionalString(body, "name", { max: 100 });
  if ("error" in name) return jsonError(name.error!, 400);
  const college = optionalString(body, "college", { max: 200 });
  if ("error" in college) return jsonError(college.error!, 400);
  const semester = optionalString(body, "semester", { max: 20 });
  if ("error" in semester) return jsonError(semester.error!, 400);
  const photoUrl = optionalString(body, "photoUrl", { max: 500 });
  if ("error" in photoUrl) return jsonError(photoUrl.error!, 400);
  const phone = optionalString(body, "phone", { max: 20 });
  if ("error" in phone) return jsonError(phone.error!, 400);
  if (phone.value && !isValidIndianMobile(phone.value)) {
    return jsonError("Enter a valid Indian mobile number (10 digits, optional +91).", 400);
  }
  const showOnLeaderboard = body.showOnLeaderboard;

  // TODO(DB): persist. Never update post/role/email from client input.
  if (name.value !== undefined) {
    if (name.value.length < 2) return jsonError("name is too short.", 400);
    auth.user.name = name.value;
  }
  if (college.value !== undefined) auth.user.college = college.value;
  if (semester.value !== undefined) auth.user.semester = semester.value;
  if (photoUrl.value !== undefined) {
    auth.user.photoUrl = photoUrl.value;
    auth.user.avatarUrl = photoUrl.value;
  }
  if (phone.value !== undefined) auth.user.phone = phone.value;
  if (typeof showOnLeaderboard === "boolean") (auth.user as any).showOnLeaderboard = showOnLeaderboard;

  // Keep leaderboard privacy/display cache in sync immediately.
  rememberGamesUser(auth.user);

  return NextResponse.json({ data: auth.user });
}
