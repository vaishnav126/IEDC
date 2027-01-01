import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requireAuth } from "../../../lib/auth";
import { optionalString } from "../../../lib/validate";
import { isValidIndianMobile } from "../../../lib/utils";
import { rememberGamesUser } from "../../../lib/repos/games";
import { mockEvents, mockIdeas, mockRegistrations, mockUsers } from "../../../lib/mock-data";
import { deleteCertificatesForUser } from "../../../lib/certificate-store";
import { deleteNotificationSettings } from "../../../lib/notification-store";
import { recordAudit } from "../../../lib/audit-store";
import { isActiveRegistrationStatus } from "../../../lib/content-rules";
import { isReservedAdminEmail, isReservedAdminName } from "../../../lib/admin-identity";
import { SESSION_COOKIE_NAME } from "../../../lib/server/session";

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
  if (auth.user.post === "admin" || isReservedAdminEmail(auth.user.email)) {
    return jsonError("The admin account cannot be edited via profile endpoints.", 403);
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  // Explicitly forbid privilege escalation / identity changes.
  if ("post" in body || "role" in body || "id" in body) {
    return jsonError("post/role cannot be changed via this endpoint.", 403);
  }
  if ("email" in body) {
    if (typeof body.email === "string" && isReservedAdminEmail(body.email)) {
      return jsonError("That email is reserved for the admin account.", 403);
    }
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
    if (isReservedAdminName(name.value)) {
      return jsonError("That name is reserved for the admin account.", 403);
    }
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

  // Persist to the mock user store so subsequent requests see updated profile fields.
  const userIdx = mockUsers.findIndex((u) => u.id === auth.user.id);
  if (userIdx >= 0) mockUsers[userIdx] = { ...auth.user };

  // Keep leaderboard privacy/display cache in sync immediately.
  rememberGamesUser(auth.user);

  return NextResponse.json({ data: auth.user });
}

/**
 * DELETE /api/me (auth required)
 * MOCK: clears the current mock user's data (registrations, certificates, ideas,
 * notification settings, user record) and signs out. No real DB/storage/auth.
 * TODO(DB): deletion/anonymisation policy + real session invalidation.
 */
export async function DELETE(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  if (auth.user.post === "admin" || isReservedAdminEmail(auth.user.email)) {
    return jsonError("The admin account cannot be deleted.", 403);
  }
  const userId = auth.user.id;

  let registrationsRemoved = 0;
  for (let i = mockRegistrations.length - 1; i >= 0; i -= 1) {
    const reg = mockRegistrations[i];
    if (reg.studentId !== userId) continue;
    if (isActiveRegistrationStatus(reg.status)) {
      const event = mockEvents.find((e) => e.id === reg.eventId);
      if (event && typeof event.registeredCount === "number" && event.registeredCount > 0) {
        event.registeredCount -= 1;
      }
    }
    mockRegistrations.splice(i, 1);
    registrationsRemoved += 1;
  }

  const certificatesRemoved = deleteCertificatesForUser(userId);

  let ideasRemoved = 0;
  for (let i = mockIdeas.length - 1; i >= 0; i -= 1) {
    if (mockIdeas[i].createdBy === userId) {
      mockIdeas.splice(i, 1);
      ideasRemoved += 1;
    }
  }

  deleteNotificationSettings(userId);

  const userIdx = mockUsers.findIndex((u) => u.id === userId);
  if (userIdx >= 0) mockUsers.splice(userIdx, 1);

  recordAudit({
    actor: actorFromUser(auth.user),
    type: "account",
    action: "delete_account",
    summary: `Deleted account for ${auth.user.name} (mock)`,
    targetId: userId,
    targetType: "user",
    meta: { registrationsRemoved, certificatesRemoved, ideasRemoved },
  });

  const res = NextResponse.json({
    data: {
      ok: true,
      signedOut: true,
      cleared: { registrations: registrationsRemoved, certificates: certificatesRemoved, ideas: ideasRemoved },
    },
  });
  res.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  for (const name of ["session", "token", "auth_token", "next-auth.session-token"]) {
    res.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  return res;
}
