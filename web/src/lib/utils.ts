import { isReservedAdminEmail } from "./admin-identity";
import type { Event } from "./types";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Returns the canonical event date ISO string from either new or legacy fields. */
export function getEventDate(event: Pick<Event, "date" | "startAt">) {
  return event.date || event.startAt || "";
}

type RegistrationWindowEvent = {
  registrationOpen: boolean;
  registrationDeadline?: string;
  date?: string;
  startAt?: string;
  capacity?: number;
  registeredCount?: number;
};

/**
 * Returns a user-facing reason when registration is unavailable, or null when open.
 * Order: closed flag -> deadline -> full capacity.
 */
export function registrationClosedReason(
  event: RegistrationWindowEvent,
  now: number = Date.now(),
): string | null {
  if (!event.registrationOpen) return "Registration is closed for this event.";
  const deadlineIso = event.registrationDeadline || event.date || event.startAt;
  if (deadlineIso && new Date(deadlineIso).getTime() < now) {
    return "The registration deadline has passed.";
  }
  if (
    typeof event.capacity === "number" &&
    typeof event.registeredCount === "number" &&
    event.registeredCount >= event.capacity
  ) {
    return "This event is full.";
  }
  return null;
}

export function isRegistrationOpen(event: RegistrationWindowEvent) {
  return registrationClosedReason(event) === null;
}

export function isValidEmail(email: string) {
  // Allow standard emails plus the reserved admin login email (`admin@iedctec`).
  if (isReservedAdminEmail(email)) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string) {
  return /^[0-9+\-\s]{8,15}$/.test(phone.trim());
}

export function safeTrim(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parsePositiveInt(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return undefined;
  return n;
}

export function isIsoDate(value: string) {
  if (!value) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

export function isValidIndianMobile(value: string): boolean {
  const v = value.replace(/[\s-]/g, "");
  return /^(\+91)?[6-9]\d{9}$/.test(v);
}

/**
 * Sanitises a post-login `next` redirect target. Only same-origin absolute paths
 * are allowed; anything else falls back to the given default.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/profile"): string {
  if (!next) return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}