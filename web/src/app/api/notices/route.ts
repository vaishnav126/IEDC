import { NextResponse } from "next/server";
import { mockNotices } from "../../../lib/mock-data";
import { actorFromUser, jsonError, requirePermission } from "../../../lib/auth";
import { notifyUsers } from "../../../lib/notifications";
import { mockUsers } from "../../../lib/mock-data";
import { optionalBoolean, optionalString, requireString } from "../../../lib/validate";
import { recordAudit } from "../../../lib/audit-store";

/** GET /api/notices?limit=3&pinnedFirst=true (public) */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") || "0");
  const pinnedFirst = url.searchParams.get("pinnedFirst") === "true";

  let data = [...mockNotices];
  if (pinnedFirst) {
    data.sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        +new Date(b.createdAt || b.date || 0) - +new Date(a.createdAt || a.date || 0),
    );
  } else {
    data.sort((a, b) => +new Date(b.createdAt || b.date || 0) - +new Date(a.createdAt || a.date || 0));
  }
  if (limit > 0) data = data.slice(0, limit);
  return NextResponse.json({ data });
}

/** POST /api/notices (admin: student_lead | faculty_coordinator) */
export async function POST(request: Request) {
  const auth = await requirePermission(request, "notices");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const title = requireString(body, "title", { min: 3, max: 160 });
  if ("error" in title) return jsonError(title.error!, 400);
  const bodyText = requireString(body, "body", { min: 1, max: 5000 });
  if ("error" in bodyText) return jsonError(bodyText.error!, 400);
  const pinned = optionalBoolean(body, "pinned");
  if ("error" in pinned) return jsonError(pinned.error!, 400);
  const createdAtRaw = optionalString(body, "createdAt");
  if ("error" in createdAtRaw) return jsonError(createdAtRaw.error!, 400);

  let createdAt = new Date().toISOString();
  if (createdAtRaw.value) {
    const d = new Date(createdAtRaw.value);
    if (Number.isNaN(d.getTime())) return jsonError("createdAt must be a valid ISO date/time.", 400);
    createdAt = d.toISOString();
  }

  const notice = {
    id: `notice_${Date.now()}`,
    title: title.value!,
    body: bodyText.value!,
    pinned: pinned.value ?? false,
    createdAt,
    updatedAt: createdAt,
    postedBy: auth.user.name,
    date: createdAt,
  };
  mockNotices.unshift(notice); // TODO(DB): persist.
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "notice",
    action: "publish_notice",
    summary: `Published notice "${notice.title}"`,
    targetId: notice.id,
    targetType: "notice",
  });

  // Notify users based on notice-board settings (all vs pinned-only) + quiet hours.
  try {
    notifyUsers(mockUsers, { type: 'noticeBoard', title: notice.pinned ? ('Pinned notice: ' + notice.title) : ('New notice: ' + notice.title), body: notice.body.slice(0, 140), url: '/notices', pinned: !!notice.pinned });
  } catch (e) { console.warn('notify notice failed', e); }

  return NextResponse.json({ data: notice }, { status: 201 });
}
