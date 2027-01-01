import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../lib/auth";
import { deactivateImportantNotice } from "../../../../../lib/important-notice-store";
import { recordAudit } from "../../../../../lib/audit-store";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) { return (await ctx.params).id; }

/**
 * DELETE /api/admin/important-notice/:id (admin)
 * Deactivates the important notice (keeps record; banner stops showing).
 */
export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "important_notice");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const data = deactivateImportantNotice(id);
  if (!data) return jsonError("Important notice not found.", 404);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "important_notice",
    action: "deactivate_important_notice",
    summary: `Turned off important notice banner: "${data.message.slice(0, 80)}"`,
    targetId: id,
    targetType: "important_notice",
  });
  return NextResponse.json({ data });
}
