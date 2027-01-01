import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../lib/auth";
import {
  CONTACT_GROUPS,
  createContact,
  sortContacts,
  validateContactInput,
} from "../../../lib/contacts-store";
import { mockContacts } from "../../../lib/mock-data";
import { recordAudit } from "../../../lib/audit-store";
import type { ContactGroup } from "../../../lib/types";

/**
 * GET /api/contacts?group=faculty (public)
 * Returns contacts sorted by group priority then order.
 * MOCK: reads the in-memory mockContacts array. TODO(DB): contacts table query.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const group = searchParams.get("group") as ContactGroup | null;

    let data = sortContacts(mockContacts);
    if (group && CONTACT_GROUPS.includes(group)) {
      data = data.filter((c) => c.group === group);
    }

    return NextResponse.json({ data });
  } catch {
    return NextResponse.json(
      { error: { message: "Failed to load contacts." } },
      { status: 500 },
    );
  }
}

/**
 * POST /api/contacts (admin: student_lead | faculty_coordinator)
 * MOCK: creates a contact in memory. Body: { name, role, group, department?, phone?, email?, photoUrl?, socials?, order? }
 */
export async function POST(request: Request) {
  const auth = await requirePermission(request, "contacts");
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const parsed = validateContactInput(body);
  if (parsed.error) return jsonError(parsed.error, 400);

  const contact = createContact(parsed.value!);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "contact",
    action: "create_contact",
    summary: `Added contact "${contact.name}" (${contact.role})`,
    targetId: contact.id,
    targetType: "contact",
    meta: { group: contact.group },
  });
  return NextResponse.json({ data: contact }, { status: 201 });
}
