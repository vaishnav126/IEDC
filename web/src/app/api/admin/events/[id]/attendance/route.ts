import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../../../lib/auth";
import { mockEvents, mockRegistrations } from "../../../../../../lib/mock-data";
import { isAttendanceStatus, isConfirmedRegistration } from "../../../../../../lib/content-rules";
import { recordAudit } from "../../../../../../lib/audit-store";
import type { AttendanceStatus } from "../../../../../../lib/types";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) {
  return (await ctx.params).id;
}

/**
 * PATCH /api/admin/events/:id/attendance (admin: student_lead | faculty_coordinator)
 * MOCK: bulk-updates attendance for confirmed registrants of the event.
 * Body: { updates: [{ registrationId: string, attendance: "pending" | "present" | "absent" }] }
 */
export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "attendance");
  if (!auth.ok) return auth.response;
  const eventId = await getId(ctx);
  const event = mockEvents.find((e) => e.id === eventId);
  if (!event) return jsonError("Event not found.", 404);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);
  const rawUpdates = body.updates;
  if (!Array.isArray(rawUpdates) || rawUpdates.length === 0) {
    return jsonError("updates must be a non-empty array.", 400);
  }
  if (rawUpdates.length > 500) return jsonError("Too many attendance updates (max 500).", 400);

  type Pending = { reg: (typeof mockRegistrations)[number]; attendance: AttendanceStatus };
  const pending: Pending[] = [];
  const seen = new Set<string>();
  for (const raw of rawUpdates) {
    if (!raw || typeof raw !== "object") return jsonError("Each update must be an object.", 400);
    const item = raw as Record<string, unknown>;
    const registrationId = typeof item.registrationId === "string" ? item.registrationId.trim() : "";
    if (!registrationId) return jsonError("Each update requires a registrationId.", 400);
    if (seen.has(registrationId)) return jsonError("Duplicate registrationId in updates.", 400);
    seen.add(registrationId);
    if (!isAttendanceStatus(item.attendance)) {
      return jsonError("attendance must be one of: pending, present, absent.", 400);
    }
    const reg = mockRegistrations.find((r) => r.id === registrationId && r.eventId === eventId);
    if (!reg) return jsonError(`Registration not found for this event: ${registrationId}`, 404);
    if (!isConfirmedRegistration(reg)) {
      return jsonError("Attendance can only be updated for confirmed registrations.", 400);
    }
    pending.push({ reg, attendance: item.attendance });
  }

  for (const { reg, attendance } of pending) {
    reg.attendance = attendance;
  }
  const present = pending.filter((p) => p.attendance === "present").length;
  const absent = pending.filter((p) => p.attendance === "absent").length;
  const pendingCount = pending.filter((p) => p.attendance === "pending").length;

  recordAudit({
    actor: actorFromUser(auth.user),
    type: "attendance",
    action: "mark_attendance",
    summary: `Updated attendance for "${event.title}" (${present} present, ${absent} absent, ${pendingCount} pending)`,
    targetId: event.id,
    targetType: "event",
    meta: { present, absent, pending: pendingCount },
  });

  return NextResponse.json({
    data: {
      eventId,
      updated: pending.map((p) => p.reg),
      summary: { present, absent, pending: pendingCount },
    },
  });
}
