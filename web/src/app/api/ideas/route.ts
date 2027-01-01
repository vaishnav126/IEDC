import { NextResponse } from "next/server";
import { mockIdeas } from "../../../lib/mock-data";
import { actorFromUser, jsonError, requireAuth, requirePermission } from "../../../lib/auth";
import { requireString } from "../../../lib/validate";
import type { Idea, IdeaStatus } from "../../../lib/types";

const VALID_STATUSES: IdeaStatus[] = ["new", "reviewing", "accepted", "declined"];

/**
 * GET /api/ideas (admin only)
 * Lists all ideas for review.
 */
export async function GET(request: Request) {
  const auth = await requirePermission(request, "ideas");
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const status = url.searchParams.get("status") as IdeaStatus | null;
  let data = [...mockIdeas].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  if (status) {
    if (!VALID_STATUSES.includes(status)) return jsonError("Invalid status filter.", 400);
    data = data.filter((i) => i.status === status);
  }
  return NextResponse.json({ data });
}

/**
 * POST /api/ideas (any logged-in user)
 * Body: { title, description }
 */
export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const title = requireString(body, "title", { min: 3, max: 160 });
  if ("error" in title) return jsonError(title.error!, 400);
  const description = requireString(body, "description", { min: 10, max: 5000 });
  if ("error" in description) return jsonError(description.error!, 400);

  const now = new Date().toISOString();
  const idea: Idea = {
    id: `idea_${Date.now()}`,
    title: title.value!,
    description: description.value!,
    status: "new",
    createdBy: auth.user.id,
    createdByName: auth.user.name,
    createdAt: now,
    updatedAt: now,
  };

  // TODO(DB): persist.
  mockIdeas.unshift(idea);
  // TODO: notify admins on new idea (separate type) if desired; user gets status-update notifications on PATCH.
  return NextResponse.json({ data: idea }, { status: 201 });
}
