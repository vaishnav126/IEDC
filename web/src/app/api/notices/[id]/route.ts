import { NextResponse } from "next/server";
import { mockNotices } from "../../../../lib/mock-data";
import { actorFromUser, jsonError, requirePermission } from "../../../../lib/auth";
import { optionalBoolean, optionalString } from "../../../../lib/validate";
import { recordAudit } from "../../../../lib/audit-store";

type Ctx = { params: Promise<{ id: string }> };

async function getId(ctx: Ctx) {
  const p = await ctx.params;
  return p.id;
}

export async function GET(_request: Request, ctx: Ctx) {
  const id = await getId(ctx);
  const notice = mockNotices.find((n) => n.id === id);
  if (!notice) return jsonError("Notice not found.", 404);
  return NextResponse.json({ data: notice });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "notices");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const notice = mockNotices.find((n) => n.id === id);
  if (!notice) return jsonError("Notice not found.", 404);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const title = optionalString(body, "title", { max: 160 });
  if ("error" in title) return jsonError(title.error!, 400);
  const bodyText = optionalString(body, "body", { max: 5000 });
  if ("error" in bodyText) return jsonError(bodyText.error!, 400);
  const pinned = optionalBoolean(body, "pinned");
  if ("error" in pinned) return jsonError(pinned.error!, 400);
  if (title.value !== undefined && title.value.length < 3) return jsonError("title is too short.", 400);
  if (bodyText.value !== undefined && bodyText.value.length < 1) return jsonError("body is required.", 400);

  // TODO(DB): persist.
  if (title.value !== undefined) notice.title = title.value;
  if (bodyText.value !== undefined) notice.body = bodyText.value;
  if (pinned.value !== undefined) notice.pinned = pinned.value;
  notice.updatedAt = new Date().toISOString();
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "notice",
    action: "update_notice",
    summary: `Updated notice "${notice.title}"`,
    targetId: notice.id,
    targetType: "notice",
  });
  return NextResponse.json({ data: notice });
}

export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "notices");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const idx = mockNotices.findIndex((n) => n.id === id);
  if (idx === -1) return jsonError("Notice not found.", 404);
  // TODO(DB): delete.
  const [removed] = mockNotices.splice(idx, 1);
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "notice",
    action: "delete_notice",
    summary: `Deleted notice "${removed?.title ?? id}"`,
    targetId: id,
    targetType: "notice",
  });
  return NextResponse.json({ data: { ok: true } });
}
