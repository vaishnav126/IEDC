import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../lib/auth";
import { recordAudit } from "../../../../../lib/audit-store";
import { wouldRemoveLastFacultyCoordinator } from "../../../../../lib/content-rules";
import { ADMIN_USER_ID, isReservedAdminEmail, isReservedAdminIdentity, isReservedAdminPost } from "../../../../../lib/admin-identity";
import { ASSIGNABLE_POSTS } from "../../../../../config/roles";
import { getManagedUserById, listManagedUsers, updateManagedUserPost } from "../../../../../lib/server/user-store";
import type { Post } from "../../../../../lib/types";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) { return (await ctx.params).id; }

/** PATCH /api/users/:id/post (admin only) */
export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "users");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);

  if (id === ADMIN_USER_ID) {
    return jsonError("The admin account's post cannot be changed.", 403);
  }

  const user = await getManagedUserById(id);
  if (!user) {
    // If a spoofed record existed with reserved identity, still block.
    if (id === ADMIN_USER_ID) {
      return jsonError("The admin account's post cannot be changed.", 403);
    }
    return jsonError("User not found.", 404);
  }
  if (isReservedAdminEmail(user.email) || user.post === "admin" || user.id === ADMIN_USER_ID || isReservedAdminIdentity({ email: user.email, name: user.name })) {
    return jsonError("The admin account's post cannot be changed.", 403);
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);
  const post = body.post;
  if (isReservedAdminPost(post)) {
    return jsonError("The admin post is reserved.", 403);
  }
  if (typeof post !== "string" || !(ASSIGNABLE_POSTS as readonly string[]).includes(post)) {
    return jsonError("post must be one of: student, student_lead, faculty_coordinator.", 400);
  }

  const allUsers = await listManagedUsers();
  if (wouldRemoveLastFacultyCoordinator(allUsers, id, post as Post)) {
    return jsonError("At least one faculty coordinator must remain.", 409);
  }

  const previous = user.post;
  const updated = await updateManagedUserPost(id, post as Post);
  if (!updated) return jsonError("User not found.", 404);

  if (previous !== updated.post) {
    recordAudit({
      actor: actorFromUser(auth.user),
      type: "user",
      action: "change_post",
      summary: `Changed ${updated.name}'s post from ${previous} to ${updated.post}`,
      targetId: updated.id,
      targetType: "user",
      meta: { from: previous, to: updated.post },
    });
  }
  return NextResponse.json({ data: updated });
}