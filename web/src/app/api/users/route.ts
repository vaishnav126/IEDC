import { NextResponse } from "next/server";
import { requirePermission } from "../../../lib/auth";
import { listManagedUsers } from "../../../lib/server/user-store";

/**
 * GET /api/users (admin only - post management)
 */
export async function GET(request: Request) {
  const auth = await requirePermission(request, "users");
  if (!auth.ok) return auth.response;
  const data = await listManagedUsers();
  return NextResponse.json({ data });
}