import { NextResponse } from "next/server";
import { requireAuth } from "../../../../lib/auth";
import { listCertificatesForUser } from "../../../../lib/certificate-store";

/**
 * GET /api/me/certificates (auth required)
 * MOCK: lists the current user's issued (available) certificates.
 * Printable URL is /certificates/:id (see /api/me/certificates and the print page).
 */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const data = listCertificatesForUser(auth.user.id).map((c) => ({
    ...c,
    certificateUrl: c.certificateUrl || `/certificates/${encodeURIComponent(c.id)}`,
  }));
  return NextResponse.json({ data });
}
