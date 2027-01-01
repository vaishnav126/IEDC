import { NextResponse } from "next/server";
import { jsonError, requireAuth } from "../../../../lib/auth";
import { findCertificateById } from "../../../../lib/certificate-store";
import { mockEvents } from "../../../../lib/mock-data";
import { canAccessSection } from "../../../../config/roles";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) {
  return (await ctx.params).id;
}

/**
 * GET /api/certificates/:id (auth required)
 * Visible to the certificate owner and to admin-panel roles with certificates access.
 */
export async function GET(request: Request, ctx: Ctx) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const certificate = findCertificateById(id);
  if (!certificate) return jsonError("Certificate not found.", 404);
  const isOwner = certificate.studentId === auth.user.id;
  const isAdminViewer = canAccessSection(auth.user.post, "certificates");
  if (!isOwner && !isAdminViewer) {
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