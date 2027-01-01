import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../lib/auth";
import { listImportantNotices, upsertImportantNotice } from "../../../../lib/important-notice-store";
import { optionalString, requireString, optionalBoolean } from "../../../../lib/validate";
import { isIsoDate } from "../../../../lib/utils";
import { recordAudit } from "../../../../lib/audit-store";

/**
 * GET /api/admin/important-notice (admin)
 * Lists important notices (for admin management).
 */
export async function GET(request: Request) {
  const auth = await requirePermission(request, "important_notice");
  if (!auth.ok) return auth.response;
  return NextResponse.json({ data: listImportantNotices() });
}

/**
 * POST /api/admin/important-notice (admin)
 * Create/update the important banner notice.
 * Body: { id?, message, linkUrl?, linkLabel?, active?, startsAt?, expiresAt? }
 */
export async function POST(request: Request) {
  const auth = await requirePermission(request, "important_notice");
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const message = requireString(body, "message", { min: 3, max: 300 });
  if ("error" in message) return jsonError(message.error!, 400);
  const linkUrl = optionalString(body, "linkUrl", { max: 500 });
  if ("error" in linkUrl) return jsonError(linkUrl.error!, 400);
  const linkLabel = optionalString(body, "linkLabel", { max: 60 });
  if ("error" in linkLabel) return jsonError(linkLabel.error!, 400);
  const active = optionalBoolean(body, "active");
  if ("error" in active) return jsonError(active.error!, 400);
  const startsAt = optionalString(body, "startsAt");
  if ("error" in startsAt) return jsonError(startsAt.error!, 400);
  const expiresAt = optionalString(body, "expiresAt");
  if ("error" in expiresAt) return jsonError(expiresAt.error!, 400);
  if (startsAt.value && !isIsoDate(startsAt.value)) return jsonError("startsAt must be a valid ISO date/time.", 400);
  if (expiresAt.value && !isIsoDate(expiresAt.value)) return jsonError("expiresAt must be a valid ISO date/time.", 400);

  const saved = upsertImportantNotice({
    id: typeof body.id === "string" ? body.id : undefined,
    message: message.value!,
    linkUrl: linkUrl.value,
    linkLabel: linkLabel.value,
    active: active.value,
    startsAt: startsAt.value,
    expiresAt: expiresAt.value,
  });
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "important_notice",
    action: "publish_important_notice",
    summary: `Published important notice banner: "${saved.message.slice(0, 80)}"`,
    targetId: saved.id,
    targetType: "important_notice",
  });
  return NextResponse.json({ data: saved }, { status: 201 });
}
