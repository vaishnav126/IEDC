import { isIsoDate, isValidEmail, isValidPhone, parsePositiveInt, safeTrim } from "./utils";

export function requireString(obj: Record<string, unknown>, field: string, opts?: { min?: number; max?: number }) {
  const value = safeTrim(obj[field]);
  if (!value) return { error: `${field} is required.` };
  if (opts?.min && value.length < opts.min) return { error: `${field} is too short.` };
  if (opts?.max && value.length > opts.max) return { error: `${field} is too long.` };
  return { value };
}

export function optionalString(obj: Record<string, unknown>, field: string, opts?: { max?: number }) {
  const raw = obj[field];
  if (raw === undefined || raw === null || raw === "") return { value: undefined as string | undefined };
  const value = safeTrim(raw);
  if (!value) return { value: undefined as string | undefined };
  if (opts?.max && value.length > opts.max) return { error: `${field} is too long.` };
  return { value };
}

export function requireBoolean(obj: Record<string, unknown>, field: string) {
  const value = obj[field];
  if (typeof value !== "boolean") return { error: `${field} must be a boolean.` };
  return { value };
}

export function optionalBoolean(obj: Record<string, unknown>, field: string) {
  const value = obj[field];
  if (value === undefined) return { value: undefined as boolean | undefined };
  if (typeof value !== "boolean") return { error: `${field} must be a boolean.` };
  return { value };
}

export function requireIsoDate(obj: Record<string, unknown>, field: string) {
  const value = safeTrim(obj[field]);
  if (!value) return { error: `${field} is required.` };
  if (!isIsoDate(value)) return { error: `${field} must be a valid ISO date/time.` };
  return { value: new Date(value).toISOString() };
}

export function optionalIsoDate(obj: Record<string, unknown>, field: string) {
  const raw = obj[field];
  if (raw === undefined || raw === null || raw === "") return { value: undefined as string | undefined };
  const value = safeTrim(raw);
  if (!isIsoDate(value)) return { error: `${field} must be a valid ISO date/time.` };
  return { value: new Date(value).toISOString() };
}

export function optionalCapacity(obj: Record<string, unknown>, field = "capacity") {
  const raw = obj[field];
  if (raw === undefined || raw === null || raw === "") return { value: undefined as number | undefined };
  const value = parsePositiveInt(raw);
  if (value === undefined) return { error: `${field} must be a non-negative integer.` };
  if (value === 0) return { error: `${field} must be greater than 0 when provided.` };
  return { value };
}

export function validateEmail(value: string) {
  return isValidEmail(value);
}
export function validatePhone(value: string) {
  return isValidPhone(value);
}
