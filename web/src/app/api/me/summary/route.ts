import { NextResponse } from "next/server";
import { mockCertificates, mockRegistrations } from "../../../../lib/mock-data";
import { requireAuth } from "../../../../lib/auth";

/** GET /api/me/summary (auth required) */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const user = auth.user;
  const upcomingRegistrations = mockRegistrations.filter(
    (r) => r.studentId === user.id && r.status === "registered",
  ).length;
  const certificatesAvailable = mockCertificates.filter(
    (c) => c.studentId === user.id && c.status === "available",
  ).length;

  return NextResponse.json({
    data: {
      userName: user.name,
      upcomingRegistrations,
      certificatesAvailable,
    },
  });
}
