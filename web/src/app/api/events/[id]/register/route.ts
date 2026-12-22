import { NextResponse } from "next/server";
import { mockEvents, mockRegistrations } from "../../../../../lib/mock-data";
import { recordPendingPayment } from "../../../../../lib/payment-store";
import { jsonError, requireAuth } from "../../../../../lib/auth";
import { isRegistrationOpen } from "../../../../../lib/utils";
import { features } from "../../../../../config/features";
import type { Registration } from "../../../../../lib/types";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) { return (await ctx.params).id; }

function isActiveRegistration(status: string | undefined) {
  return status === "registered" || status === "confirmed" || status === "pending_payment";
}

/**
 * POST /api/events/:id/register (auth required)
 * Registers the current user for the event.
 * Free events -> confirmed immediately. Paid events -> pending_payment (no gateway yet).
 */
export async function POST(request: Request, ctx: Ctx) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const eventId = await getId(ctx);
  const event = mockEvents.find((e) => e.id === eventId);
  if (!event) return jsonError("Event not found.", 404);

  // Server-side eligibility checks (source of truth).
  if (!event.registrationOpen) {
    return jsonError("Registration is closed for this event.", 400);
  }
  const deadlineIso = event.registrationDeadline || event.date || event.startAt;
  if (deadlineIso && new Date(deadlineIso).getTime() < Date.now()) {
    return jsonError("Registration deadline has passed.", 400);
  }
  const capacity = typeof event.capacity === "number" ? event.capacity : null;
  const registeredCount = typeof event.registeredCount === "number" ? event.registeredCount : 0;
  if (capacity !== null && registeredCount >= capacity) {
    return jsonError("This event is full.", 409);
  }
  if (!isRegistrationOpen(event)) {
    return jsonError("Registration is closed for this event.", 400);
  }

  // Duplicate prevention (active registration only). TODO(DB): enforce unique constraint.
  const duplicate = mockRegistrations.find(
    (r) => r.eventId === eventId && r.studentId === auth.user.id && isActiveRegistration(r.status),
  );
  if (duplicate) {
    return jsonError("You are already registered for this event.", 409);
  }

  // Optional profile fields from body (prefill-friendly), but identity comes from session.
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const name = typeof body.name === "string" && body.name.trim() ? body.name.trim() : auth.user.name;
  const email = typeof body.email === "string" && body.email.trim() ? body.email.trim() : auth.user.email;
  const phone = typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : (auth.user.phone || "");
  const rollNo = typeof body.rollNo === "string" && body.rollNo.trim() ? body.rollNo.trim() : (auth.user.rollNo || "");
  const department = typeof body.department === "string" && body.department.trim() ? body.department.trim() : (auth.user.department || "");
  const year = typeof body.year === "string" && body.year.trim() ? body.year.trim() : (auth.user.year || "");
  const semester = typeof body.semester === "string" && body.semester.trim() ? body.semester.trim() : auth.user.semester;
  const college =
    typeof body.college === "string" && body.college.trim()
      ? body.college.trim()
      : (auth.user.college || "Thejus Engineering College");

  // Paid events are hidden/disabled unless the launch feature flag is enabled.
  const fee = features.paidEvents && typeof event.fee === "number" && event.fee > 0 ? event.fee : 0;
  // Fee-ready: free events confirm immediately; paid events are pending_payment.
  // TODO(payments): create a pending Payment record and redirect to Razorpay checkout.
  // Hook point: if (fee > 0) { createPaymentIntent({ registrationId, amount: fee, gateway: "razorpay" }); }
  // Never store card details.
  const status: Registration["status"] = fee > 0 ? "pending_payment" : "confirmed";

  const registration: Registration = {
    id: `reg_${Date.now()}`,
    eventId,
    studentId: auth.user.id, // derived from session, never from client
    name,
    email,
    phone,
    rollNo,
    department,
    year,
    semester,
    college,
    answers: {},
    status,
    attendance: "pending",
    registeredAt: new Date().toISOString(),
  };

  // TODO(DB): transaction (insert registration + increment count + payment row) with uniqueness constraint.
  mockRegistrations.push(registration);
  event.registeredCount = (typeof event.registeredCount === "number" ? event.registeredCount : 0) + 1;

  // Fee-ready hook: create a pending payment record (no gateway / no card details).
  // TODO(Razorpay): create order here and return checkout details; verify via webhook before confirming.
  if (fee > 0) {
    recordPendingPayment({ registrationId: registration.id, amount: fee, currency: "INR", gateway: "none" });
  }

  return NextResponse.json({ data: { registration, registered: true, paymentRequired: fee > 0, fee } }, { status: 201 });
}

/**
 * DELETE /api/events/:id/register (auth required)
 * Cancels the current user's active registration for the event.
 */
export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const eventId = await getId(ctx);
  const event = mockEvents.find((e) => e.id === eventId);
  if (!event) return jsonError("Event not found.", 404);

  const reg = mockRegistrations.find(
    (r) => r.eventId === eventId && r.studentId === auth.user.id && isActiveRegistration(r.status),
  );
  if (!reg) return jsonError("Active registration not found for this event.", 404);

  // TODO(DB): transaction. TODO(payments): if paid, mark payment/refund as needed.
  reg.status = "cancelled";
  if (typeof event.registeredCount === "number" && event.registeredCount > 0) {
    event.registeredCount -= 1;
  }

  return NextResponse.json({ data: { ok: true, registered: false } });
}
