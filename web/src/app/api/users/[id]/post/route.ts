import { NextResponse } from "next/server";
import { mockUsers } from "../../../../../lib/mock-data";
import { FACULTY_ONLY, jsonError, requireRole } from "../../../../../lib/auth";
import { recordAudit } from "../../../../../lib/audit-store";
import { wouldRemoveLastFacultyCoordinator } from "../../../../../lib/content-rules";
import { ADMIN_USER_ID, isReservedAdminEmail, isReservedAdminPost } from "../../../../../lib/admin-identity";
import type { Post } from "../../../../../lib/types";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) { return (await ctx.params).id; }

/** PATCH /api/users/:id/post (admin only) */
export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requireRole(request, FACULTY_ONLY);
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  if (id === ADMIN_USER_ID) {
    return jsonError("The admin account's post cannot be changed.", 403);
  }
  const user = mockUsers.find((u) => u.id === id);
  if (!user) return jsonError("User not found.", 404);
  if (isReservedAdminEmail(user.email)) {
    return jsonError("The admin account's post cannot be changed.", 403);
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);
  const post = body.post;
  if (isReservedAdminPost(post)) {
    return jsonError("The admin post is reserved.", 403);
  }
  const allowed: Post[] = ["student", "student_lead", "faculty_coordinator"];
  if (typeof post !== "string" || !allowed.includes(post as Post)) {
    return jsonError("post must be one of: student, student_lead, faculty_coordinator.", 400);
  }

  // Guard: at least one faculty coordinator must remain.
  if (wouldRemoveLastFacultyCoordinator(mockUsers, id, post as Post)) {
    return jsonError("At least one faculty coordinator must remain.", 409);
  }

  // TODO(DB): persist. The caller's post was verified server-side by requireRole.
  const previous = user.post;
  if (previous !== (post as Post)) {
    user.post = post as Post;
    recordAudit({
      actor: auth.user,
      type: "user",
      action: "change_post",
      summary: `Changed ${user.name}'s post from ${previous} to ${user.post}`,
      targetId: user.id,
      targetType: "user",
      meta: { from: previous, to: user.post },
    });
  }
  return NextResponse.json({ data: user });
}
