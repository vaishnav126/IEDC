import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../../lib/auth";
import { mockEvents, mockRegistrations } from "../../../../../../lib/mock-data";
import { summarizeRegistrations } from "../../../../../../lib/content-rules";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) {
  return (await ctx.params).id;
}

/**
 * GET /api/admin/events/:id/registrations (admin: student_lead | faculty_coordinator)
 * MOCK: in-memory mockRegistrations. Returns every registration for the event
 * (including cancelled) with summary counts. Search/status filters happen client-side.
 */
export async function GET(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "registrations");
  if (!auth.ok) return auth.response;
  const eventId = await getId(ctx);
  const event = mockEvents.find((e) => e.id === eventId);
  if (!event) return jsonError("Event not found.", 404);

  const registrations = mockRegistrations
    .filter((r) => r.eventId === eventId)
    .sort((a, b) => +new Date(b.registeredAt) - +new Date(a.registeredAt));
  const summary = summarizeRegistrations(registrations, event.capacity);

  return NextResponse.json({
    data: {
      event: {
        id: event.id,
        title: event.title,
        date: event.date,
        venue: event.venue,
        capacity: event.capacity,
        registeredCount: event.registeredCount ?? 0,
      },
      registrations,
      summary,
    },
  });
}
