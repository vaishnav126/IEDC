import { NextResponse } from "next/server";
import { ADMIN_POSTS, jsonError, requireRole } from "../../../../../../../lib/auth";
import { gamesRepo } from "../../../../../../../lib/repos/games";

type Ctx = { params: Promise<{ id: string }> | { id: string } };

/** POST /api/admin/games/:id/leaderboard/reset (admin) body: { confirm: "RESET" } */
export async function POST(request: Request, ctx: Ctx) {
  const auth = await requireRole(request, ADMIN_POSTS);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { confirm?: string } | null;
  if (!body || body.confirm !== "RESET") return jsonError('Confirmation required. Send { "confirm": "RESET" }.', 400);
  const result = gamesRepo.resetLeaderboard(id);
  return NextResponse.json({ data: { ok: true, ...result } });
}
