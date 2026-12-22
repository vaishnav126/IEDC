import { NextResponse } from "next/server";
import { getActiveQuoteOverride } from "../../../lib/quote-store";

export const dynamic = "force-dynamic";

/**
 * GET /api/quote (public)
 * MOCK: returns the active custom Home quote override, or null so the client
 * falls back to the built-in daily quote rotation.
 */
export async function GET() {
  const active = getActiveQuoteOverride();
  return NextResponse.json({
    data: active
      ? {
          text: active.text,
          attribution: active.attribution,
          startsAt: active.startsAt,
          endsAt: active.endsAt,
        }
      : null,
  });
}
