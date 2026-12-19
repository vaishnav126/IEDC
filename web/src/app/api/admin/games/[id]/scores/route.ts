import { NextResponse } from "next/server";
import { ADMIN_POSTS, requireRole } from "../../../../../../lib/auth";
import { gamesRepo } from "../../../../../../lib/repos/games";

type Ctx = { params: Promise<{ id: string }> | { id: string } };

/** GET /api/admin/games/:id/scores?limit=50 (admin) - recent scores for moderation */
export async function GET(request: Request, ctx: Ctx) {
  const auth = await requireRole(request, ADMIN_POSTS);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const url = new URL(request.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || "50") || 50));
  return NextResponse.json({ data: gamesRepo.listScores(id, limit) });
}
