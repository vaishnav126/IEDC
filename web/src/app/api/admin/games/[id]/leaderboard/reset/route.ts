import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../../../lib/auth";
import { gamesRepo } from "../../../../../../../lib/repos/games";
import { recordAudit } from "../../../../../../../lib/audit-store";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/admin/games/:id/leaderboard/reset (admin) body: { confirm: "RESET" } */
export async function POST(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "games");
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { confirm?: string } | null;
  if (!body || body.confirm !== "RESET") return jsonError('Confirmation required. Send { "confirm": "RESET" }.', 400);
  const result = gamesRepo.resetLeaderboard(id);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "game",
    action: "reset_leaderboard",
    summary: `Reset leaderboard for game "${id}"`,
    targetId: id,
    targetType: "game",
  });
  return NextResponse.json({ data: { ok: true, ...result } });
}
