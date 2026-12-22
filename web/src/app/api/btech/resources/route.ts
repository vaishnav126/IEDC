import { NextResponse } from "next/server";
import { mockBTechResources } from "../../../../lib/mock-data";
import { BTECH_CATEGORIES, sortBTechResources } from "../../../../lib/btech-store";
import type { BTechCategory } from "../../../../lib/types";

/**
 * GET /api/btech/resources?category=syllabus (public)
 * MOCK: in-memory B.Tech resources list. TODO(DB): btech_resources table query.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") as BTechCategory | null;
  let data = sortBTechResources(mockBTechResources);
  if (category) {
    if (!BTECH_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: { message: `category must be one of: ${BTECH_CATEGORIES.join(", ")}.` } },
        { status: 400 },
      );
    }
    data = data.filter((r) => r.category === category);
  }
  return NextResponse.json({ data });
}
