import { NextResponse } from "next/server";
import { requireAuth } from "../../../../lib/auth";
import { mockEvents, mockRegistrations } from "../../../../lib/mock-data";
import { findCertificateForRegistration } from "../../../../lib/certificate-store";

/**
 * GET /api/me/registrations (auth required)
 * MOCK: current user's registrations (all statuses, newest first), each with the
 * event summary and any issued certificate for that event.
 */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const data = mockRegistrations
    .filter((r) => r.studentId === user.id)
    .sort((a, b) => +new Date(b.registeredAt) - +new Date(a.registeredAt))
    .map((reg) => {
      const event = mockEvents.find((e) => e.id === reg.eventId) ?? null;
      const certificate = findCertificateForRegistration(reg.eventId, user.id) ?? null;
      return { ...reg, event, certificate };
    });

  return NextResponse.json({ data });
}
