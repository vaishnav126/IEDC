import { NextResponse } from "next/server";
import { actorFromUser, requirePermission } from "../../../../lib/auth";
import { listAllCertificates } from "../../../../lib/certificate-store";

/**
 * GET /api/admin/certificates?eventId=optional (admin)
 * MOCK: overview of every issued certificate (newest first).
 */
export async function GET(request: Request) {
  const auth = await requirePermission(request, "certificates");
  if (!auth.ok) return auth.response;
  const eventId = new URL(request.url).searchParams.get("eventId")?.trim();
  const list = listAllCertificates();
  const data = eventId ? list.filter((c) => c.eventId === eventId) : list;
  return NextResponse.json({ data });
}
