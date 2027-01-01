import { NextResponse } from "next/server";
import { mockIdeas, mockUsers } from "../../../../lib/mock-data";
import { notifyUsers } from "../../../../lib/notifications";
import { actorFromUser, jsonError, requirePermission } from "../../../../lib/auth";
import { optionalString } from "../../../../lib/validate";
import { recordAudit } from "../../../../lib/audit-store";
import type { IdeaStatus } from "../../../../lib/types";

type Ctx = { params: Promise<{ id: string }> };
async function getId(ctx: Ctx) { return (await ctx.params).id; }

const VALID_STATUSES: IdeaStatus[] = ["new", "reviewing", "accepted", "declined"];

export async function GET(request: Request, ctx: Ctx) {
  // Admin-only detail view (aligns with idea review). Owners use GET /api/ideas/mine.
  const auth = await requirePermission(request, "ideas");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const idea = mockIdeas.find((i) => i.id === id);
  if (!idea) return jsonError("Idea not found.", 404);
  return NextResponse.json({ data: idea });
}

/**
 * PATCH /api/ideas/:id (admin only)
 * Body: { status, reviewNote? }
 */
export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requirePermission(request, "ideas");
  if (!auth.ok) return auth.response;
  const id = await getId(ctx);
  const idea = mockIdeas.find((i) => i.id === id);
  if (!idea) return jsonError("Idea not found.", 404);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const statusRaw = body.status;
  if (typeof statusRaw !== "string" || !VALID_STATUSES.includes(statusRaw as IdeaStatus)) {
    return jsonError("status must be one of: new, reviewing, accepted, declined.", 400);
  }
  const reviewNote = optionalString(body, "reviewNote", { max: 1000 });
  if ("error" in reviewNote) return jsonError(reviewNote.error!, 400);

  // TODO(DB): persist.
  idea.status = statusRaw as IdeaStatus;
  if (reviewNote.value !== undefined) idea.reviewNote = reviewNote.value;
  idea.updatedAt = new Date().toISOString();
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "idea",
    action: "update_idea_status",
    summary: `Set idea "${idea.title}" to ${idea.status}`,
    targetId: idea.id,
    targetType: "idea",
    meta: { status: idea.status },
  });
  // Notify the idea owner about status update (respects their notification settings/quiet hours).
  try {
    const owner = mockUsers.find((u) => u.id === idea.createdBy);
    if (owner) {
      notifyUsers([owner], { type: "ideaStatusUpdates", title: "Idea status: " + idea.title, body: "Your idea is now \"" + idea.status + "\". " + (idea.reviewNote ? ("Note: " + idea.reviewNote) : ""), url: "/ideas" });
    }
  } catch (e) { console.warn("notify idea status failed", e); }
  return NextResponse.json({ data: idea });
}
