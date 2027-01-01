import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../../lib/auth";
import { mockEvents, mockRegistrations } from "../../../../../../lib/mock-data";
import {
  evaluateCertificateCandidate,
  isConfirmedRegistration,
} from "../../../../../../lib/content-rules";
import {
  findCertificateForRegistration,
  issueCertificate,
  listCertificatesForEvent,
} from "../../../../../../lib/certificate-store";
import { recordAudit } from "../../../../../../lib/audit-store";
import type { Certificate } from "../../../../../../lib/types";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) {
  return (await ctx.params).id;
}

/**
 * GET /api/admin/events/:id/certificates (admin)
 * MOCK: lists issued certificates for the event plus every registration with its
 * eligibility state/reason (only confirmed + marked present are eligible).
 */
export async function GET(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "certificates");
  if (!auth.ok) return auth.response;
  const eventId = await getId(ctx);
  const event = mockEvents.find((e) => e.id === eventId);
  if (!event) return jsonError("Event not found.", 404);

  const registrations = mockRegistrations
    .filter((r) => r.eventId === eventId)
    .sort((a, b) => +new Date(b.registeredAt) - +new Date(a.registeredAt))
    .map((reg) => {
      const existing = findCertificateForRegistration(eventId, reg.studentId);
      const eligibility = evaluateCertificateCandidate(reg, existing);
      return {
        ...reg,
        certificateState: eligibility.state,
        certificateEligible: eligibility.eligible,
        eligibilityReason: eligibility.reason,
        certificateId: eligibility.certificateId,
        certificateUrl: existing?.certificateUrl,
      };
    });

  return NextResponse.json({
    data: {
      event: { id: event.id, title: event.title, date: event.date, venue: event.venue },
      certificates: listCertificatesForEvent(eventId),
      registrations,
    },
  });
}

/**
 * POST /api/admin/events/:id/certificates (admin)
 * MOCK: issues certificates to eligible attendees.
 * Body: { registrationIds?: string[], allAttended?: boolean }
 * Eligibility: confirmed registration AND attendance === "present" AND no active cert.
 */
export async function POST(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "certificates");
  if (!auth.ok) return auth.response;
  const eventId = await getId(ctx);
  const event = mockEvents.find((e) => e.id === eventId);
  if (!event) return jsonError("Event not found.", 404);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  let registrationIds: string[] | null = null;
  if (body.registrationIds !== undefined) {
    if (!Array.isArray(body.registrationIds) || body.registrationIds.length === 0) {
      return jsonError("registrationIds must be a non-empty array of strings.", 400);
    }
    if (body.registrationIds.length > 500) return jsonError("Too many registrationIds (max 500).", 400);
    if (!body.registrationIds.every((id) => typeof id === "string" && id.trim())) {
      return jsonError("registrationIds must contain non-empty strings.", 400);
    }
    registrationIds = Array.from(new Set((body.registrationIds as string[]).map((id) => id.trim())));
  } else if (body.allAttended === true) {
    registrationIds = mockRegistrations
      .filter(
        (r) =>
          r.eventId === eventId &&
          isConfirmedRegistration(r) &&
          r.attendance === "present",
      )
      .map((r) => r.id);
    if (registrationIds.length === 0) {
      return jsonError("No attended registrants found for this event.", 400);
    }
  } else {
    return jsonError("Provide registrationIds or set allAttended to true.", 400);
  }

  const issued: Certificate[] = [];
  const skipped: { registrationId: string; reason: string }[] = [];

  for (const registrationId of registrationIds) {
    const reg = mockRegistrations.find((r) => r.id === registrationId && r.eventId === eventId);
    if (!reg) {
      skipped.push({ registrationId, reason: "Registration not found for this event." });
      continue;
    }
    const existing = findCertificateForRegistration(eventId, reg.studentId);
    const eligibility = evaluateCertificateCandidate(reg, existing);
    if (!eligibility.eligible) {
      skipped.push({ registrationId, reason: eligibility.reason || "Not eligible for a certificate." });
      continue;
    }
    issued.push(
      issueCertificate({
        eventId,
        eventTitle: event.title,
        registrationId: reg.id,
        studentId: reg.studentId,
        studentName: reg.name,
      }),
    );
  }

  if (issued.length > 0) {
    recordAudit({
      actor: actorFromUser(auth.user),
      type: "certificate",
      action: "issue_certificate",
      summary: `Issued ${issued.length} certificate${issued.length === 1 ? "" : "s"} for "${event.title}"`,
      targetId: event.id,
      targetType: "event",
      meta: { issued: issued.length, skipped: skipped.length },
    });
  }

  return NextResponse.json({ data: { issued, skipped } }, { status: issued.length > 0 ? 201 : 200 });
}
