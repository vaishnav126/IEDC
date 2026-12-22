import { NextResponse } from "next/server";
import { ADMIN_POSTS, requireRole } from "../../../lib/auth";
import { mockUsers } from "../../../lib/mock-data";

/**
 * GET /api/users (admin: student_lead | faculty_coordinator)
 * MOCK: lists every mock user for the admin user-management screen.
 * Only faculty_coordinator may later change posts via PATCH /api/users/:id/post.
 */
export async function GET(request: Request) {
  const auth = await requireRole(request, ADMIN_POSTS);
  if (!auth.ok) return auth.response;
  const data = [...mockUsers].sort((a, b) => a.name.localeCompare(b.name));
  return NextResponse.json({ data });
}
