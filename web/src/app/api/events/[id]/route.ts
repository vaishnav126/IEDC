import { NextResponse } from "next/server";
import { mockEvents, mockRegistrations, mockUsers } from "../../../../lib/mock-data";
import { actorFromUser, getCurrentUser, jsonError, requirePermission } from "../../../../lib/auth";
import { notifyUsers } from "../../../../lib/notifications";
import { isIsoDate } from "../../../../lib/utils";
import { optionalBoolean, optionalCapacity, optionalString } from "../../../../lib/validate";
import { recordAudit } from "../../../../lib/audit-store";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) { return (await ctx.params).id; }

export async function GET(request: Request, ctx: Ctx) {
  const id = await getId(ctx);
  const event = mockEvents.find((e) => e.id === id);
  if (!event) return jsonError("Event not found.", 404);
  const user = await getCurrentUser(request);
  const reg = user
    ? mockRegistrations.find((r) => r.eventId === id && r.studentId === user.id && (r.status === "registered" || r.status === "confirmed" || r.status === "pending_payment"))
    : null;
  return NextResponse.json({ data: { ...event, registered: !!reg, registrationStatus: reg?.status ?? null } });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "events");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const event = mockEvents.find((e) => e.id === id);
  if (!event) return jsonError("Event not found.", 404);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const title = optionalString(body, "title", { max: 160 });
  if ("error" in title) return jsonError(title.error!, 400);
  const description = optionalString(body, "description", { max: 5000 });
  if ("error" in description) return jsonError(description.error!, 400);
  const venue = optionalString(body, "venue", { max: 200 });
  if ("error" in venue) return jsonError(venue.error!, 400);
  const dateStr = optionalString(body, "date");
  if ("error" in dateStr) return jsonError(dateStr.error!, 400);
  if (dateStr.value !== undefined && !isIsoDate(dateStr.value)) return jsonError("date must be a valid ISO date/time.", 400);
  const registrationOpen = optionalBoolean(body, "registrationOpen");
  if ("error" in registrationOpen) return jsonError(registrationOpen.error!, 400);
  const capacity = optionalCapacity(body, "capacity");
  if ("error" in capacity) return jsonError(capacity.error!, 400);
  const poster = optionalString(body, "poster", { max: 500 });
  if ("error" in poster) return jsonError(poster.error!, 400);
  const posterUrl = optionalString(body, "posterUrl", { max: 500 });
  if ("error" in posterUrl) return jsonError(posterUrl.error!, 400);
  const feeRaw = body.fee;
  let fee: number | undefined = undefined;
  if (Object.prototype.hasOwnProperty.call(body, "fee")) {
    if (feeRaw === null || feeRaw === "" || feeRaw === undefined) fee = 0;
    else {
      const n = typeof feeRaw === "number" ? feeRaw : Number(feeRaw);
      if (!Number.isFinite(n) || n < 0) return jsonError("fee must be a non-negative number (INR).", 400);
      fee = Math.round(n);
    }
  }

  if (title.value !== undefined && title.value.length < 3) return jsonError("title is too short.", 400);
  if (description.value !== undefined && description.value.length < 1) return jsonError("description is required.", 400);
  if (venue.value !== undefined && venue.value.length < 1) return jsonError("venue is required.", 400);

  // TODO(DB): persist.
  if (title.value !== undefined) event.title = title.value;
  if (description.value !== undefined) event.description = description.value;
  if (venue.value !== undefined) event.venue = venue.value;
  if (dateStr.value !== undefined) {
    const iso = new Date(dateStr.value).toISOString();
    event.date = iso;
    event.startAt = iso;
    // keep deadline aligned if it was same as date before? leave as-is; admin can manage explicitly.
    if (!event.registrationDeadline) event.registrationDeadline = iso;
  }
  if (registrationOpen.value !== undefined) event.registrationOpen = registrationOpen.value;
  if (Object.prototype.hasOwnProperty.call(body, "capacity")) {
    event.capacity = capacity.value; // undefined clears it
  }
  const nextPoster = poster.value ?? posterUrl.value;
  if (poster.value !== undefined || posterUrl.value !== undefined) event.posterUrl = nextPoster || undefined;
  if (fee !== undefined) event.fee = fee;
  event.updatedAt = new Date().toISOString();
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "event",
    action: "update_event",
    summary: `Updated event "${event.title}"`,
    targetId: event.id,
    targetType: "event",
  });

  // Notify registered users about event changes (time/venue/cancellation/registrationOpen etc).
  try {
    const regs = mockRegistrations.filter((r) => r.eventId === id && (r.status === "registered" || r.status === "confirmed" || r.status === "pending_payment"));
    const registeredUsers = mockUsers.filter((u) => regs.some((r) => r.studentId === u.id));
    if (registeredUsers.length > 0) {
      const changed: string[] = [];
      if (dateStr.value !== undefined) changed.push("time");
      if (venue.value !== undefined) changed.push("venue");
      if (registrationOpen.value === false) changed.push("registration closed");
      if (title.value !== undefined) changed.push("details");
      const bodyMsg = changed.length > 0 ? `Updated: ${changed.join(", ")}.` : "Event details were updated.";
      notifyUsers(registeredUsers, { type: "eventChanges", title: `Event update: ${event.title}`, body: bodyMsg, url: `/events/${event.id}` });
    }
  } catch (e) { console.warn("notify event change failed", e); }

  return NextResponse.json({ data: event });
}

export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "events");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const idx = mockEvents.findIndex((e) => e.id === id);
  if (idx === -1) return jsonError("Event not found.", 404);
  // TODO(DB): cascade/handle registrations.
  const [removed] = mockEvents.splice(idx, 1);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "event",
    action: "delete_event",
    summary: `Deleted event "${removed?.title ?? id}"`,
    targetId: id,
    targetType: "event",
  });
  return NextResponse.json({ data: { ok: true } });
}
