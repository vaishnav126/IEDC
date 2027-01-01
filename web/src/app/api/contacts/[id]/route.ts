import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../lib/auth";
import {
  deleteContact,
  updateContact,
  validateContactInput,
} from "../../../../lib/contacts-store";
import { recordAudit } from "../../../../lib/audit-store";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) {
  return (await ctx.params).id;
}

/**
 * PATCH /api/contacts/:id (admin: student_lead | faculty_coordinator)
 * MOCK: partial update of a contact (including group reassignment and reorder).
 */
export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "contacts");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const parsed = validateContactInput(body, { partial: true });
  if (parsed.error) return jsonError(parsed.error, 400);

  const updated = updateContact(id, parsed.value!);
  if (!updated) return jsonError("Contact not found.", 404);

  recordAudit({
    actor: actorFromUser(auth.user),
    type: "contact",
    action: "update_contact",
    summary: `Updated contact "${updated.name}"`,
    targetId: updated.id,
    targetType: "contact",
  });
  return NextResponse.json({ data: updated });
}

/**
 * DELETE /api/contacts/:id (admin: student_lead | faculty_coordinator)
 * MOCK: removes a contact from memory.
 */
export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "contacts");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const ok = deleteContact(id);
  if (!ok) return jsonError("Contact not found.", 404);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "contact",
    action: "delete_contact",
    summary: `Deleted contact ${id}`,
    targetId: id,
    targetType: "contact",
  });
  return NextResponse.json({ data: { ok: true, id } });
}
