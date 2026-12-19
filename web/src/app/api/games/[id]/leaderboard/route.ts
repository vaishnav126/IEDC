import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../../lib/auth";
import { gamesRepo, rememberGamesUser } from "../../../../../lib/repos/games";

type Ctx = { params: Promise<{ id: string }> | { id: string } };

/** GET /api/games/:id/leaderboard?period=daily|weekly|alltime&limit=20&offset=0 (public, auth optional for "me") */
export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const url = new URL(request.url);
  const periodRaw = (url.searchParams.get("period") || "alltime").toLowerCase();
  const period = (periodRaw === "daily" || periodRaw === "weekly" || periodRaw === "alltime") ? periodRaw : "alltime";
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || "20") || 20));
  const offset = Math.max(0, Math.floor(Number(url.searchParams.get("offset") || "0") || 0));

  const user = await getCurrentUser(request);
  if (user) rememberGamesUser(user as any);

  const result = await gamesRepo.getLeaderboard(id, { period, limit, offset, userId: user?.id });
  if (!result.ok) return NextResponse.json({ error: { message: result.message } }, { status: result.status });

  // Never expose private fields; repo already sanitizes.
  return NextResponse.json({ data: result.data }, { headers: { "Cache-Control": "private, max-age=30" } });
}
