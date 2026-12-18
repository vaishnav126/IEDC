import { NextResponse } from "next/server";
import { mockRegistrations } from "../../../../lib/mock-data";
import { jsonError, requireAuth } from "../../../../lib/auth";

/** GET /api/registrations/me?eventId=evt_001 (auth required) */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const eventId = new URL(request.url).searchParams.get("eventId");
  if (!eventId) return jsonError("eventId is required.", 400);

  // TODO(T0/DB): replace mockRegistrations with DB lookup by (studentId, eventId).
  const registration = mockRegistrations.find(
    (r) => r.eventId === eventId && r.studentId === auth.user.id && r.status === "registered",
  );
  return NextResponse.json({ data: registration ?? null });
}
