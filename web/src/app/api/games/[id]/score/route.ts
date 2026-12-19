import { NextResponse } from "next/server";
import { jsonError, requireAuth } from "../../../../../lib/auth";
import { gamesRepo, rememberGamesUser } from "../../../../../lib/repos/games";
import { rateLimit, rateLimitHeaders } from "../../../../../lib/rate-limit";

type Ctx = { params: Promise<{ id: string }> | { id: string } };
const SCORE_LIMIT = 60;

/** POST /api/games/:id/score (auth) - submit a result. */
export async function POST(request: Request, ctx: Ctx) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const rl = rateLimit(`games:score:${auth.user.id}`, SCORE_LIMIT, 60_000);
  const headers = rateLimitHeaders({ ...rl, limit: SCORE_LIMIT });
  if (!rl.ok) return NextResponse.json({ error: { message: "Too many score submissions. Please wait a moment." } }, { status: 429, headers });

  const body = (await request.json().catch(() => null)) as unknown;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  rememberGamesUser(auth.user as any);
  const result = await gamesRepo.submitScore(auth.user as any, id, body as any);
  if (!result.ok) return jsonError(result.message, result.status);
  return NextResponse.json(
    { data: { ok: true, saved: !result.data.duplicateDaily, duplicateDaily: !!result.data.duplicateDaily, stats: result.data.stats } },
    { status: 201, headers },
  );
}
