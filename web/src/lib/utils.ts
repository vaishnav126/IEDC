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

export function isRegistrationOpen(event: {
  registrationOpen: boolean;
  registrationDeadline?: string;
  date?: string;
  startAt?: string;
  capacity?: number;
  registeredCount?: number;
}) {
  const now = Date.now();
  const deadlineIso = event.registrationDeadline || event.date || event.startAt;
  const deadlineOk = deadlineIso ? new Date(deadlineIso).getTime() >= now : true;
  const capacityOk =
    typeof event.capacity !== "number" ||
    typeof event.registeredCount !== "number" ||
    event.registeredCount < event.capacity;
  return event.registrationOpen && deadlineOk && capacityOk;
}

export function isValidEmail(email: string) {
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
  const v = value.replace(/[\s-]/g, """");
  return /^(\+91)?[6-9]\d{9}$/.test(v);
}