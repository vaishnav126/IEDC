import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../../../lib/auth";
import { gamesRepo } from "../../../../../../../lib/repos/games";
import { recordAudit } from "../../../../../../../lib/audit-store";

type Ctx = { params: Promise<{ id: string; scoreId: string }> };

/** DELETE /api/admin/games/:id/scores/:scoreId (admin) */
export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "games");
  if (!auth.ok) return auth.response;
  const { id, scoreId } = await ctx.params;
  const ok = gamesRepo.deleteScore(id, scoreId);
  if (!ok) return jsonError("Score not found.", 404);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "game",
    action: "delete_score",
    summary: `Deleted score ${scoreId} from game "${id}"`,
    targetId: scoreId,
    targetType: "game",
    meta: { gameId: id },
  });
  return NextResponse.json({ data: { ok: true } });
}
