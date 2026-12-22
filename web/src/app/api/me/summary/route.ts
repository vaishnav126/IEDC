import { NextResponse } from "next/server";
import { mockCertificates, mockRegistrations } from "../../../../lib/mock-data";
import { requireAuth } from "../../../../lib/auth";
import { countMyActiveRegistrations, isActiveRegistrationStatus } from "../../../../lib/content-rules";

/** GET /api/me/summary (auth required) */
export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const user = auth.user;
  const mine = mockRegistrations.filter((r) => r.studentId === user.id);
  // Count confirmed registrations, including legacy "registered" rows.
  const upcomingRegistrations = countMyActiveRegistrations(
    mine.filter((r) => isActiveRegistrationStatus(r.status)),
  );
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
