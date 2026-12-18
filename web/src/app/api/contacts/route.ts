import { NextResponse } from "next/server";
import { mockContacts } from "../../../lib/mock-data";
import type { Contact, ContactGroup } from "../../../lib/types";

const GROUP_PRIORITY: Record<ContactGroup, number> = {
  faculty: 0,
  student_lead: 1,
  team: 2,
  general: 3,
};

function sortContacts(contacts: Contact[]) {
  return [...contacts].sort((a, b) => {
    const groupDiff = (GROUP_PRIORITY[a.group] ?? 99) - (GROUP_PRIORITY[b.group] ?? 99);
    if (groupDiff !== 0) return groupDiff;
    return (a.order ?? 999) - (b.order ?? 999);
  });
}

/**
 * GET /api/contacts
 * Public endpoint for Contacts page.
 * Returns contacts sorted by group priority then order.
 * Replace mock data with DB query when backend is wired.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const group = searchParams.get("group") as ContactGroup | null;

    let data = sortContacts(mockContacts);
    if (group && ["faculty", "student_lead", "team", "general"].includes(group)) {
      data = data.filter((c) => c.group === group);
    }

    return NextResponse.json({ data });
  } catch {
    return NextResponse.json(
      { error: { message: "Failed to load contacts." } },
      { status: 500 }
    );
  }
}
