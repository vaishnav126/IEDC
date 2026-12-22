import { NextResponse } from "next/server";
import { mockEvents, mockRegistrations } from "../../../lib/mock-data";
import { jsonError, requireAuth } from "../../../lib/auth";
import { isRegistrationOpen, isValidEmail, isValidPhone } from "../../../lib/utils";
import type { Registration } from "../../../lib/types";

/**
 * Legacy registration API (kept for existing clients).
 * GET  /api/registrations?eventId=evt_001 -> current user's active registration
 * POST /api/registrations -> create registration
 *
 * New clients should use POST/DELETE /api/events/:id/register.
 * TODO(T0/DB): replace in-memory store with DB + uniqueness constraint + transaction.
 */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const eventId = new URL(request.url).searchParams.get("eventId");
  if (!eventId) return jsonError("eventId is required.", 400);

  const registration = mockRegistrations.find(
    (r) => r.eventId === eventId && r.studentId === auth.user.id && r.status === "registered",
  );
  return NextResponse.json({ data: registration ?? null });
}

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as
    | (Partial<Registration> & { eventId?: string })
    | null;

  if (!body?.eventId || String(body.eventId).trim() === "") {
    return jsonError("eventId is required.", 400);
  }

  const event = mockEvents.find((e) => e.id === String(body.eventId));
  if (!event) return jsonError("Event not found.", 404);

  // Server-side eligibility checks (source of truth).
  const deadlineIso = event.registrationDeadline || event.date || event.startAt;
  if (!event.registrationOpen) {
    return jsonError("Registration is closed for this event.", 400);
  }
  if (deadlineIso && new Date(deadlineIso).getTime() < Date.now()) {
    return jsonError("Registration deadline has passed.", 400);
  }
  const capacity = typeof event.capacity === "number" ? event.capacity : null;
  const registeredCount = typeof event.registeredCount === "number" ? event.registeredCount : 0;
  if (capacity !== null && registeredCount >= capacity) return jsonError("This event is full.", 409);
  if (!isRegistrationOpen(event)) return jsonError("Registration is closed for this event.", 400);

  const duplicate = mockRegistrations.find(
    (r) => r.eventId === event.id && r.studentId === auth.user.id && r.status === "registered",
  );
  if (duplicate) return jsonError("You are already registered for this event.", 409);

  const required = ["name", "email", "phone", "rollNo", "department", "year"] as const;
  for (const key of required) {
    const value = body[key];
    if (typeof value !== "string" || value.trim() === "") {
      return jsonError(`${key} is required.`, 400);
    }
  }

  const name = String(body.name).trim();
  const email = String(body.email).trim();
  const phone = String(body.phone).trim();
  if (!isValidEmail(email)) return jsonError("A valid email is required.", 400);
  if (!isValidPhone(phone)) return jsonError("A valid phone number is required.", 400);
  if (name.length < 2) return jsonError("Name is too short.", 400);

  const registration: Registration = {
    id: `reg_${Date.now()}`,
    eventId: event.id,
    studentId: auth.user.id, // never trust client-sent studentId
    name,
    email,
    phone,
    rollNo: String(body.rollNo).trim(),
    department: String(body.department).trim(),
    year: String(body.year).trim(),
    semester: typeof body.semester === "string" ? body.semester.trim() || undefined : undefined,
    college:
      typeof (body as Record<string, unknown>).college === "string" &&
      String((body as Record<string, unknown>).college).trim()
        ? String((body as Record<string, unknown>).college).trim()
        : (auth.user.college || "Thejus Engineering College"),
    answers:
      body.answers && typeof body.answers === "object" && !Array.isArray(body.answers)
        ? (body.answers as Record<string, string>)
        : {},
    status: "registered",
    attendance: "pending",
    registeredAt: new Date().toISOString(),
  };

  // TODO(T0/DB): persist and increment count atomically.
  mockRegistrations.push(registration);
  event.registeredCount = registeredCount + 1;

  return NextResponse.json({ data: { registration, message: "Registration successful" } }, { status: 201 });
}
