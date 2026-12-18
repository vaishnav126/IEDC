import { NextResponse } from "next/server";
import { ADMIN_POSTS, jsonError, requireRole } from "../../../../../lib/auth";
import { deactivateImportantNotice } from "../../../../../lib/important-notice-store";

type Ctx = { params: Promise<{ id: string }> | { id: string } };
async function getId(ctx: Ctx) { return (await ctx.params).id; }

/**
 * DELETE /api/admin/important-notice/:id (admin)
 * Deactivates the important notice (keeps record; banner stops showing).
 */
export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requireRole(request, ADMIN_POSTS);
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const data = deactivateImportantNotice(id);
  if (!data) return jsonError("Important notice not found.", 404);
  return NextResponse.json({ data });
}
