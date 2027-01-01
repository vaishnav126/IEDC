import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../lib/auth";
import { auditTypeOfFilter, listAuditEntries, listAuditTypes } from "../../../../lib/audit-store";

/**
 * GET /api/admin/audit?type=event&limit=200 (admin)
 * MOCK: returns admin audit log entries newest-first, optionally filtered by type.
 */
export async function GET(request: Request) {
  const auth = await requirePermission(request, "activity_log");
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const type = (url.searchParams.get("type") || "").trim();
  if (type && !auditTypeOfFilter(type)) {
    return jsonError("Invalid audit type filter.", 400);
  }
  const rawLimit = Number(url.searchParams.get("limit") || "200");
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(500, Math.floor(rawLimit)) : 200;
  const entries = listAuditEntries({ type: type || undefined, limit });
  return NextResponse.json({ data: entries, meta: { types: listAuditTypes() } });
}
