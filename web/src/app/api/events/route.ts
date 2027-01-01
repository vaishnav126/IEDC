import { NextResponse } from "next/server";
import { mockEvents, mockRegistrations, mockUsers } from "../../../lib/mock-data";
import { getEventDate, isIsoDate, isRegistrationOpen, safeTrim } from "../../../lib/utils";
import type { Event } from "../../../lib/types";
import { actorFromUser, getCurrentUser, jsonError, requirePermission } from "../../../lib/auth";
import { optionalCapacity, optionalString, requireBoolean, requireString } from "../../../lib/validate";
import { notifyUsers } from "../../../lib/notifications";
import { recordAudit } from "../../../lib/audit-store";

/**
 * GET /api/events?limit=3&upcoming=true&openFirst=true&open=true
 * Public endpoint for Home preview and Events page.
 * Includes `registered` flag for the current user when a session exists.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") || "0");
  const upcoming = url.searchParams.get("upcoming") === "true";
  const open = url.searchParams.get("open") === "true";
  const openFirst = url.searchParams.get("openFirst") === "true";

  const now = Date.now();
  let data = [...mockEvents];

  if (upcoming) data = data.filter((e) => new Date(getEventDate(e)).getTime() >= now);
  if (open) data = data.filter((e) => isRegistrationOpen(e));

  data.sort((a, b) => {
    if (openFirst) {
      const diff = Number(isRegistrationOpen(b)) - Number(isRegistrationOpen(a));
      if (diff !== 0) return diff;
    }
    return +new Date(getEventDate(a)) - +new Date(getEventDate(b));
  });

  if (limit > 0) data = data.slice(0, limit);

  // Annotate with `registered` for current user (if any). Public endpoint still works.
  const user = await getCurrentUser(request);
  const userId = user?.id ?? null;
  const annotated = data.map((e) => {
    const reg = userId
      ? mockRegistrations.find((r) => r.eventId === e.id && r.studentId === userId && (r.status === "registered" || r.status === "confirmed" || r.status === "pending_payment"))
      : null;
    return {
      ...e,
      registered: !!reg,
      registrationStatus: reg?.status ?? null,
    };
  });

  return NextResponse.json({ data: annotated });
}

/**
 * POST /api/events (admin: student_lead | faculty_coordinator)
 * Body: { title, description, date, venue, registrationOpen, capacity?, poster?, fee? }
 */
export async function POST(request: Request) {
  const auth = await requirePermission(request, "events");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const title = requireString(body, "title", { min: 3, max: 160 });
  if ("error" in title) return jsonError(title.error!, 400);
  const description = requireString(body, "description", { min: 1, max: 5000 });
  if ("error" in description) return jsonError(description.error!, 400);
  const dateStr = requireString(body, "date");
  if ("error" in dateStr) return jsonError(dateStr.error!, 400);
  if (!isIsoDate(dateStr.value!)) return jsonError("date must be a valid ISO date/time.", 400);
  const venue = requireString(body, "venue", { min: 1, max: 200 });
  if ("error" in venue) return jsonError(venue.error!, 400);
  const registrationOpen = requireBoolean(body, "registrationOpen");
  if ("error" in registrationOpen) return jsonError(registrationOpen.error!, 400);
  const capacity = optionalCapacity(body, "capacity");
  if ("error" in capacity) return jsonError(capacity.error!, 400);
  const poster = optionalString(body, "poster", { max: 500 });
  if ("error" in poster) return jsonError(poster.error!, 400);
  const posterUrl = poster.value ?? (typeof body.posterUrl === "string" ? safeTrim(body.posterUrl) : undefined);
  const feeRaw = body.fee;
  let fee = 0;
  if (feeRaw !== undefined && feeRaw !== null && feeRaw !== "") {
    const n = typeof feeRaw === "number" ? feeRaw : Number(feeRaw);
    if (!Number.isFinite(n) || n < 0) return jsonError("fee must be a non-negative number (INR).", 400);
    fee = Math.round(n);
  }

  const nowIso = new Date().toISOString();
  const event: Event = {
    id: `evt_${Date.now()}`,
    title: title.value!,
    description: description.value!,
    date: new Date(dateStr.value!).toISOString(),
    startAt: new Date(dateStr.value!).toISOString(),
    venue: venue.value!,
    registrationOpen: registrationOpen.value!,
    capacity: capacity.value,
    posterUrl: posterUrl || undefined,
    registeredCount: 0,
    fee,
    createdAt: nowIso,
    updatedAt: nowIso,
    // sensible defaults for legacy consumers
    type: "other",
    mode: "offline",
    organizer: "IEDC",
    registrationDeadline: new Date(dateStr.value!).toISOString(),
    certificateAvailable: false,
  };

  // TODO(DB): persist.
  mockEvents.unshift(event);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "event",
    action: "create_event",
    summary: `Created event "${event.title}"`,
    targetId: event.id,
    targetType: "event",
  });

  // Notify users who enabled "new events" (respects per-user settings/quiet hours).
  // TODO(push): real Web Push delivery + in-app inbox storage.
  try {
    notifyUsers(mockUsers, { type: "newEvents", title: "New event: " + event.title, body: event.description.slice(0, 140), url: `/events/${event.id}` });
  } catch (e) { console.warn("notify new event failed", e); }

  return NextResponse.json({ data: event }, { status: 201 });
}
