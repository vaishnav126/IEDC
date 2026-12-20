import { NextResponse } from "next/server";
import { getActiveImportantNotice } from "../../../lib/important-notice-store";

export const dynamic = "force-dynamic";

/**
 * GET /api/important-notice (public)
 * Returns the current active important notice, or null (no empty placeholder on client).
 */
export async function GET() {
  const data = getActiveImportantNotice(new Date());
  return NextResponse.json({ data });
}
