import { NextResponse } from "next/server";
import { ADMIN_POSTS, jsonError, requireAuth } from "../../../../lib/auth";
import { findCertificateById } from "../../../../lib/certificate-store";
import { mockEvents } from "../../../../lib/mock-data";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) {
  return (await ctx.params).id;
}

/**
 * GET /api/certificates/:id (auth required)
 * MOCK: returns a certificate for the printable /certificates/:id page.
 * Visible to the certificate owner and to admins (student_lead / faculty_coordinator).
 * TODO(DB): load certificate + event + verified owner/session from the database.
 */
export async function GET(request: Request, ctx: Ctx) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const certificate = findCertificateById(id);
  if (!certificate) return jsonError("Certificate not found.", 404);
  const isOwner = certificate.studentId === auth.user.id;
  const isAdmin = ADMIN_POSTS.includes(auth.user.post);
  if (!isOwner && !isAdmin) {
    return jsonError("You do not have permission to view this certificate.", 403);
  }
  const event = mockEvents.find((e) => e.id === certificate.eventId) ?? null;
  return NextResponse.json({
    data: {
      certificate,
      event: event
        ? {
            id: event.id,
            title: event.title,
            date: event.date,
            startAt: event.startAt,
            venue: event.venue,
            mode: event.mode,
          }
        : null,
    },
  });
}
