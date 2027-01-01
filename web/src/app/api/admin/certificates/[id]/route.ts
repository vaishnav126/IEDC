import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../lib/auth";
import { deleteCertificate } from "../../../../../lib/certificate-store";
import { recordAudit } from "../../../../../lib/audit-store";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) {
  return (await ctx.params).id;
}

/**
 * DELETE /api/admin/certificates/:id (admin)
 * MOCK: revokes/deletes an issued certificate. The attendee can then be re-issued
 * a new certificate via POST /api/admin/events/:eventId/certificates.
 */
export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "certificates");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const removed = deleteCertificate(id);
  if (!removed) return jsonError("Certificate not found.", 404);

  recordAudit({
    actor: actorFromUser(auth.user),
    type: "certificate",
    action: "revoke_certificate",
    summary: `Revoked certificate for ${removed.studentName} (${removed.eventTitle})`,
    targetId: removed.id,
    targetType: "certificate",
    meta: { eventId: removed.eventId },
  });

  return NextResponse.json({ data: { ok: true, id } });
}
