import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../lib/auth";
import {
  BTECH_CATEGORIES,
  createBTechResource,
  sortBTechResources,
  validateBTechInput,
} from "../../../../../lib/btech-store";
import { mockBTechResources } from "../../../../../lib/mock-data";
import { recordAudit } from "../../../../../lib/audit-store";
import type { BTechCategory } from "../../../../../lib/types";

/**
 * GET /api/admin/btech/resources (admin)
 * MOCK: lists all B.Tech resources for management.
 */
export async function GET(request: Request) {
  const auth = await requirePermission(request, "btech");
  if (!auth.ok) return auth.response;
  const category = new URL(request.url).searchParams.get("category") as BTechCategory | null;
  let data = sortBTechResources(mockBTechResources);
  if (category && BTECH_CATEGORIES.includes(category)) {
    data = data.filter((r) => r.category === category);
  }
  return NextResponse.json({ data });
}

/**
 * POST /api/admin/btech/resources (admin)
 * MOCK: creates a B.Tech resource. Body: { category, title, description?, department?, semester?, url?, fileUrl? }
 */
export async function POST(request: Request) {
  const auth = await requirePermission(request, "btech");
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const parsed = validateBTechInput(body);
  if (parsed.error) return jsonError(parsed.error, 400);

  const resource = createBTechResource(parsed.value!);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "btech",
    action: "create_btech_resource",
    summary: `Added B.Tech resource "${resource.title}"`,
    targetId: resource.id,
    targetType: "btech",
    meta: { category: resource.category },
  });
  return NextResponse.json({ data: resource }, { status: 201 });
}
