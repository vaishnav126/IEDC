import { NextResponse } from "next/server";

/**
 * Standard API response helpers.
 * Contract:
 * - success: { data: ... }
 * - error:   { error: { message, code?, details? } }
 */

export type ApiErrorBody = {
  error: {
    message: string;
    code?: string;
    details?: unknown;
  };
};

export type ApiSuccessBody<T> = { data: T };

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiSuccessBody<T>>({ data }, init);
}

export function created<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiSuccessBody<T>>({ data }, { status: 201, ...init });
}

export function fail(
  message: string,
  status = 400,
  options?: { code?: string; details?: unknown; headers?: HeadersInit },
) {
  return NextResponse.json<ApiErrorBody>(
    {
      error: {
        message,
        ...(options?.code ? { code: options.code } : {}),
        ...(options?.details !== undefined ? { details: options.details } : {}),
      },
    },
    { status, headers: options?.headers },
  );
}

export function unauthorized(message = "Authentication required.") {
  return fail(message, 401, { code: "UNAUTHORIZED" });
}

export function forbidden(message = "You do not have permission to perform this action.") {
  return fail(message, 403, { code: "FORBIDDEN" });
}

export function notFound(message = "Not found.") {
  return fail(message, 404, { code: "NOT_FOUND" });
}

export function badRequest(message: string, details?: unknown) {
  return fail(message, 400, { code: "BAD_REQUEST", details });
}

export function serverError(message = "Internal server error.", details?: unknown) {
  return fail(message, 500, { code: "INTERNAL_SERVER_ERROR", details });
}

export function methodNotAllowed(message = "Method not allowed.") {
  return fail(message, 405, { code: "METHOD_NOT_ALLOWED" });
}

export function conflict(message: string, details?: unknown) {
  return fail(message, 409, { code: "CONFLICT", details });
}

export function asErrorMessage(error: unknown, fallback = "Internal server error."): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
