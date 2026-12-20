import { NextResponse } from "next/server";
import { jsonError, requireAuth } from "../../../../lib/auth";
import { getNotificationSettings, setNotificationSettings } from "../../../../lib/notification-store";
import { mergeNotificationSettings } from "../../../../lib/notification-settings";

/**
 * GET /api/me/notification-settings (auth required)
 * Returns per-user notification settings (defaults when none saved).
 */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json({ data: getNotificationSettings(auth.user.id) });
}

/**
 * PATCH /api/me/notification-settings (auth required)
 * Body: partial/full NotificationSettings. Merged with defaults and validated.
 */
export async function PATCH(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as unknown;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);
  const merged = mergeNotificationSettings(body);
  const saved = setNotificationSettings(auth.user.id, merged);
  return NextResponse.json({ data: saved });
}
