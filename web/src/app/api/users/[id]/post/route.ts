import { NextResponse } from "next/server";
import { mockUsers } from "../../../../../lib/mock-data";
import { FACULTY_ONLY, jsonError, requireRole } from "../../../../../lib/auth";
import type { Post } from "../../../../../lib/types";

type Ctx = { params: Promise<{ id: string }> | { id: string } };
async function getId(ctx: Ctx) { return (await ctx.params).id; }

/** PATCH /api/users/:id/post (faculty_coordinator only) */
export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requireRole(request, FACULTY_ONLY);
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const user = mockUsers.find((u) => u.id === id);
  if (!user) return jsonError("User not found.", 404);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);
  const post = body.post;
  const allowed: Post[] = ["student", "student_lead", "faculty_coordinator"];
  if (typeof post !== "string" || !allowed.includes(post as Post)) {
    return jsonError("post must be one of: student, student_lead, faculty_coordinator.", 400);
  }

  // TODO(DB): persist. The caller's post was verified server-side by requireRole.
  user.post = post as Post;
  return NextResponse.json({ data: user });
}
