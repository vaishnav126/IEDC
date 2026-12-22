import type {
  AttendanceStatus,
  Certificate,
  Event,
  Post,
  Registration,
  User,
} from "./types";

/**
 * Pure content/registration rules shared by mock API handlers and Node tests.
 * Keep this file free of Next.js imports so it can be compiled and tested with plain Node.
 */

export const ACTIVE_REGISTRATION_STATUSES = ["registered", "confirmed", "pending_payment"] as const;

export function isActiveRegistrationStatus(status: string | null | undefined): boolean {
  return status === "registered" || status === "confirmed" || status === "pending_payment";
}

/** Legacy "registered" rows count as confirmed for free events. */
export function isConfirmedRegistration(reg: Pick<Registration, "status">): boolean {
  return reg.status === "confirmed" || reg.status === "registered";
}

/** Count confirmed + legacy registered registrations for the current user's summary. */
export function countMyActiveRegistrations(regs: Array<Pick<Registration, "status">>): number {
  return regs.filter((r) => r.status === "confirmed" || r.status === "registered").length;
}

export function isAttendedRegistration(
  reg: Pick<Registration, "status" | "attendance">,
): boolean {
  return isConfirmedRegistration(reg) && reg.attendance === "present";
}

export type RegistrationSummary = {
  total: number;
  confirmed: number;
  cancelled: number;
  pendingPayment: number;
  capacityLeft: number | null;
};

export function summarizeRegistrations(
  regs: Array<Pick<Registration, "status">>,
  capacity?: number,
): RegistrationSummary {
  const confirmed = regs.filter(isConfirmedRegistration).length;
  const cancelled = regs.filter((r) => r.status === "cancelled").length;
  const pendingPayment = regs.filter((r) => r.status === "pending_payment").length;
  const capacityLeft =
    typeof capacity === "number" && Number.isFinite(capacity) && capacity > 0
      ? Math.max(0, capacity - confirmed)
      : null;
  return { total: regs.length, confirmed, cancelled, pendingPayment, capacityLeft };
}

export type CertificateCandidateState = "eligible" | "issued" | "ineligible";

export type CertificateEligibility = {
  state: CertificateCandidateState;
  eligible: boolean;
  reason: string | null;
  certificateId?: string;
};

/**
 * Only confirmed registrants marked present can receive a certificate.
 * An already-issued (available) certificate is reported separately so admins
 * can see it in the list and choose an explicit re-issue.
 */
export function evaluateCertificateCandidate(
  reg: Pick<Registration, "status" | "attendance">,
  existing?: Pick<Certificate, "id" | "status"> | null,
): CertificateEligibility {
  if (!isConfirmedRegistration(reg)) {
    return {
      state: "ineligible",
      eligible: false,
      reason:
        reg.status === "cancelled"
          ? "Registration was cancelled."
          : reg.status === "pending_payment"
            ? "Payment is pending, so the registration is not confirmed."
            : "Registration is not confirmed.",
      certificateId: existing?.id,
    };
  }
  if (reg.attendance !== "present") {
    return {
      state: "ineligible",
      eligible: false,
      reason:
        reg.attendance === "absent"
          ? "Marked absent. Only attendees can receive a certificate."
          : "Attendance is still pending. Mark the student present first.",
      certificateId: existing?.id,
    };
  }
  if (existing) {
    return {
      state: "issued",
      eligible: false,
      reason:
        existing.status === "available"
          ? "Certificate already issued."
          : "Certificate record already exists.",
      certificateId: existing.id,
    };
  }
  return { state: "eligible", eligible: true, reason: null };
}

/** True when changing targetId to nextPost would remove the last faculty coordinator. */
export function wouldRemoveLastFacultyCoordinator(
  users: Array<Pick<User, "id" | "post">>,
  targetId: string,
  nextPost: Post,
): boolean {
  if (nextPost === "faculty_coordinator") return false;
  const target = users.find((u) => u.id === targetId);
  if (!target || target.post !== "faculty_coordinator") return false;
  const facultyCount = users.filter((u) => u.post === "faculty_coordinator").length;
  return facultyCount <= 1;
}

export function isEventFull(event: Pick<Event, "capacity" | "registeredCount">): boolean {
  return (
    typeof event.capacity === "number" &&
    typeof event.registeredCount === "number" &&
    event.registeredCount >= event.capacity
  );
}

/**
 * Human-readable reason registration is currently unavailable, or null when
 * registration is open. Shared by UI messaging and mock API error checks.
 */
export function getRegistrationClosedReason(
  event: Pick<
    Event,
    "registrationOpen" | "registrationDeadline" | "date" | "startAt" | "capacity" | "registeredCount"
  >,
  now: number = Date.now(),
): string | null {
  if (!event.registrationOpen) return "Registration is closed for this event.";
  const deadlineIso = event.registrationDeadline || event.date || event.startAt;
  if (deadlineIso && new Date(deadlineIso).getTime() < now) {
    return "Registration deadline has passed.";
  }
  if (isEventFull(event)) return "This event is full.";
  return null;
}

export const ATTENDANCE_VALUES: AttendanceStatus[] = ["pending", "present", "absent"];

export function isAttendanceStatus(value: unknown): value is AttendanceStatus {
  return value === "pending" || value === "present" || value === "absent";
}
