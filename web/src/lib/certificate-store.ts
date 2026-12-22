import { mockCertificates } from "./mock-data";
import type { Certificate } from "./types";

/**
 * In-memory certificates store (MOCK). TODO(DB): certificates table keyed by
 * (event_id, student_id) with PDF URL from object storage.
 * Certificate URLs are internal printable pages: /certificates/:id
 */
export function certificateUrlFor(id: string): string {
  return `/certificates/${encodeURIComponent(id)}`;
}

export function sortCertificatesNewestFirst(list: Certificate[]): Certificate[] {
  return [...list].sort((a, b) => +new Date(b.issuedAt ?? 0) - +new Date(a.issuedAt ?? 0));
}

export function listCertificatesForEvent(eventId: string): Certificate[] {
  return sortCertificatesNewestFirst(mockCertificates.filter((c) => c.eventId === eventId));
}

export function listCertificatesForUser(studentId: string): Certificate[] {
  return sortCertificatesNewestFirst(
    mockCertificates.filter((c) => c.studentId === studentId && c.status === "available"),
  );
}

export function listAllCertificates(): Certificate[] {
  return sortCertificatesNewestFirst(mockCertificates);
}

export function findCertificateForRegistration(
  eventId: string,
  studentId: string,
): Certificate | undefined {
  return mockCertificates.find(
    (c) => c.eventId === eventId && c.studentId === studentId && c.status === "available",
  );
}

export function findCertificateById(id: string): Certificate | undefined {
  return mockCertificates.find((c) => c.id === id);
}

export function issueCertificate(input: {
  eventId: string;
  eventTitle: string;
  registrationId?: string;
  studentId: string;
  studentName: string;
  issuedAt?: string;
}): Certificate {
  const id = `cert_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const cert: Certificate = {
    id,
    eventId: input.eventId,
    eventTitle: input.eventTitle,
    studentId: input.studentId,
    studentName: input.studentName,
    issuedAt: input.issuedAt ?? new Date().toISOString(),
    certificateUrl: certificateUrlFor(id),
    status: "available",
    ...(input.registrationId ? { registrationId: input.registrationId } : {}),
  };
  mockCertificates.unshift(cert);
  return cert;
}

/** Deletes (revokes) a certificate so it can be re-issued. */
export function deleteCertificate(id: string): Certificate | null {
  const idx = mockCertificates.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const [removed] = mockCertificates.splice(idx, 1);
  return removed;
}

/** Removes all certificates belonging to a user (account deletion mock). */
export function deleteCertificatesForUser(studentId: string): number {
  let removed = 0;
  for (let i = mockCertificates.length - 1; i >= 0; i -= 1) {
    if (mockCertificates[i].studentId === studentId) {
      mockCertificates.splice(i, 1);
      removed += 1;
    }
  }
  return removed;
}
