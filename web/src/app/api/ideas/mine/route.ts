import { NextResponse } from "next/server";
import { mockIdeas } from "../../../../lib/mock-data";
import { requireAuth } from "../../../../lib/auth";

/**
 * GET /api/ideas/mine (auth required)
 * Lists ideas created by the current user.
 */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const data = mockIdeas
    .filter((i) => i.createdBy === auth.user.id)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  return NextResponse.json({ data });
}
