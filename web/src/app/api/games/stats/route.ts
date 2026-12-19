import { NextResponse } from "next/server";
import { jsonError, requireAuth } from "../../../../lib/auth";
import { gamesRepo, rememberGamesUser } from "../../../../lib/repos/games";

/** GET /api/games/stats (auth) - current user's stats for all games */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  rememberGamesUser(auth.user as any);
  return NextResponse.json({ data: gamesRepo.getMyStats(auth.user.id) });
}
