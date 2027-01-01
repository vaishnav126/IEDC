import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../lib/auth";
import { gamesRepo } from "../../../../lib/repos/games";
import { validGameId } from "../../../../lib/games/rules";
import { recordAudit } from "../../../../lib/audit-store";

/** GET /api/admin/games (admin) */
export async function GET(request: Request) {
  const auth = await requirePermission(request, "games");
  if (!auth.ok) return auth.response;
  return NextResponse.json({ data: gamesRepo.listConfigs() });
}

/** PATCH /api/admin/games (admin) body: { gameId, enabled } */
export async function PATCH(request: Request) {
  const auth = await requirePermission(request, "games");
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as { gameId?: string; enabled?: boolean } | null;
  if (!body || typeof body.gameId !== "string" || typeof body.enabled !== "boolean") {
    return jsonError("Body must include gameId (string) and enabled (boolean).", 400);
  }
  if (!validGameId(body.gameId)) {
    return jsonError("Unknown game.", 404);
  }
  const saved = gamesRepo.setConfig(body.gameId, body.enabled);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "game",
    action: "update_game_config",
    summary: `${body.enabled ? "Enabled" : "Disabled"} game "${body.gameId}"`,
    targetId: body.gameId,
    targetType: "game",
    meta: { enabled: body.enabled },
  });
  return NextResponse.json({ data: saved });
}
