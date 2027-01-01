import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../../lib/auth";
import {
  deleteBTechResource,
  updateBTechResource,
  validateBTechInput,
} from "../../../../../../lib/btech-store";
import { recordAudit } from "../../../../../../lib/audit-store";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) {
  return (await ctx.params).id;
}

/**
 * PATCH /api/admin/btech/resources/:id (admin)
 * MOCK: partial update of a B.Tech resource.
 */
export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "btech");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const parsed = validateBTechInput(body, { partial: true });
  if (parsed.error) return jsonError(parsed.error, 400);

  const updated = updateBTechResource(id, parsed.value!);
  if (!updated) return jsonError("Resource not found.", 404);

  recordAudit({
    actor: actorFromUser(auth.user),
    type: "btech",
    action: "update_btech_resource",
    summary: `Updated B.Tech resource "${updated.title}"`,
    targetId: updated.id,
    targetType: "btech",
  });
  return NextResponse.json({ data: updated });
}

/**
 * DELETE /api/admin/btech/resources/:id (admin)
 * MOCK: removes a B.Tech resource.
 */
export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "btech");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const ok = deleteBTechResource(id);
  if (!ok) return jsonError("Resource not found.", 404);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "btech",
    action: "delete_btech_resource",
    summary: `Deleted B.Tech resource ${id}`,
    targetId: id,
    targetType: "btech",
  });
  return NextResponse.json({ data: { ok: true, id } });
}
