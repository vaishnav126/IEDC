import { NextResponse } from "next/server";
import { jsonError, requireAuth } from "../../../../lib/auth";
import { gamesRepo, rememberGamesUser, type SyncStatsInput } from "../../../../lib/repos/games";
import { rateLimit, rateLimitHeaders } from "../../../../lib/rate-limit";

const SYNC_LIMIT = 20;

/** POST /api/games/sync (auth) - merge local device stats once/after login. Idempotent merge (max wins). */
export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const rl = rateLimit(`games:sync:${auth.user.id}`, SYNC_LIMIT, 60_000);
  const headers = rateLimitHeaders({ ...rl, limit: SYNC_LIMIT });
  if (!rl.ok) return NextResponse.json({ error: { message: "Too many sync requests. Please try again shortly." } }, { status: 429, headers });

  const body = (await request.json().catch(() => null)) as { stats?: SyncStatsInput[] } | null;
  if (!body || typeof body !== "object" || !Array.isArray(body.stats)) return jsonError("Body must include stats array.", 400);
  if (body.stats.length > 50) return jsonError("Too many stats items.", 400);

  rememberGamesUser(auth.user as any);
  const result = gamesRepo.syncMyStats(auth.user as any, body.stats.slice(0, 50));
  return NextResponse.json({ data: { merged: result.merged } }, { headers });
}
