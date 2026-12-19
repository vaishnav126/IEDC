import { NextResponse } from "next/server";
import { gamesRepo } from "../../../../lib/repos/games";

/** GET /api/games/config (public) - enabled flags for games */
export async function GET() {
  return NextResponse.json({ data: gamesRepo.listConfigs() });
}
