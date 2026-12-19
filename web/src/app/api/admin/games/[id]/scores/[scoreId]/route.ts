import { NextResponse } from "next/server";
import { ADMIN_POSTS, jsonError, requireRole } from "../../../../../../../lib/auth";
import { gamesRepo } from "../../../../../../../lib/repos/games";

type Ctx = { params: Promise<{ id: string; scoreId: string }> | { id: string; scoreId: string } };

/** DELETE /api/admin/games/:id/scores/:scoreId (admin) */
export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requireRole(request, ADMIN_POSTS);
  if (!auth.ok) return auth.response;
  const { id, scoreId } = await ctx.params;
  const ok = gamesRepo.deleteScore(id, scoreId);
  if (!ok) return jsonError("Score not found.", 404);
  return NextResponse.json({ data: { ok: true } });
}
