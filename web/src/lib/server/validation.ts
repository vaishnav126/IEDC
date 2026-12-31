import { badRequest } from "./api-response";

/**
 * Small validation helpers for route handlers.
 * (No external schema dependency; works with existing project validate utils.)
 */

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: ReturnType<typeof badRequest> };

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function invalidBody(details?: unknown) {
  return { ok: false as const, response: badRequest("Invalid request body.", details) };
}

export function invalidQuery(details?: unknown) {
  return { ok: false as const, response: badRequest("Invalid query parameters.", details) };
}

export function parseSearchParams(request: Request): URLSearchParams {
  return new URL(request.url).searchParams;
}

export function requireObjectBody(body: unknown): ValidationResult<Record<string, unknown>> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return invalidBody("Expected a JSON object.");
  }
  return { ok: true, data: body as Record<string, unknown> };
}
