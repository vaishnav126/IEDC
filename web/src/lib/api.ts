// Single frontend API client. Pages/components should call this instead of fetch().
// Backend handoff: set NEXT_PUBLIC_API_BASE_URL and set NEXT_PUBLIC_USE_MOCKS=false.

import type { Contact, Event, Idea, ImportantNotice, Notice, Registration } from "./types";
import {
  mockContacts,
  mockEvents,
  mockIdeas,
  mockNotices,
  mockRegistrations,
  mockCertificates,
} from "./mock-data";

export type ApiError = { message: string; status?: number };
export type ApiResult<T> = { data: T; error?: undefined } | { data?: undefined; error: ApiError };

const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
const USE_MOCKS = (process.env.NEXT_PUBLIC_USE_MOCKS || "true").toLowerCase() !== "false";

function url(path: string) {
  if (/^https?:\/\//.test(path)) return path;
  return `${BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url(path), {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
      cache: init?.cache ?? "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: { message: json?.error?.message || `Request failed (${res.status})`, status: res.status } };
    }
    return { data: (json?.data ?? json) as T };
  } catch (e) {
    return { error: { message: e instanceof Error ? e.message : "Network error" } };
  }
}

function ok<T>(data: T): ApiResult<T> { return { data }; }

// ---------------- Notices ----------------
export async function listNotices(params?: { limit?: number; pinnedFirst?: boolean }): Promise<ApiResult<Notice[]>> {
  const q = new URLSearchParams();
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.pinnedFirst) q.set("pinnedFirst", "true");
  const res = await request<Notice[]>(`/api/notices${q.size ? `?${q}` : ""}`);
  if (res.data) return res;
  if (USE_MOCKS) {
    let items = [...mockNotices];
    if (params?.pinnedFirst) items.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
    if (params?.limit) items = items.slice(0, params.limit);
    return ok(items);
  }
  return res;
}

export async function getNotice(id: string): Promise<ApiResult<Notice>> {
  // PROPOSED endpoint (see docs/API_SPEC.md): GET /api/notices/:id
  const res = await request<Notice>(`/api/notices/${encodeURIComponent(id)}`);
  if (res.data) return res;
  if (USE_MOCKS) {
    const found = mockNotices.find((n) => n.id === id);
    return found ? ok(found) : { error: { message: "Notice not found", status: 404 } };
  }
  return res;
}

// ---------------- Events ----------------
export type EventWithRegistration = Event & { registered?: boolean; registrationStatus?: string | null };

export async function listEvents(params?: { upcoming?: boolean; open?: boolean; openFirst?: boolean; limit?: number; type?: string; q?: string }): Promise<ApiResult<EventWithRegistration[]>> {
  const q = new URLSearchParams();
  if (params?.upcoming) q.set("upcoming", "true");
  if (params?.open) q.set("open", "true");
  if (params?.openFirst) q.set("openFirst", "true");
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.type) q.set("type", params.type);
  if (params?.q) q.set("q", params.q); // PROPOSED
  const res = await request<EventWithRegistration[]>(`/api/events${q.size ? `?${q}` : ""}`);
  if (res.data) {
    // client-side q fallback if backend ignores it
    const qv = (params?.q || "").trim().toLowerCase();
    if (qv) return ok(res.data.filter((e) => `${e.title} ${e.description || ""} ${e.venue || ""}`.toLowerCase().includes(qv)));
    return res;
  }
  if (USE_MOCKS) {
    let items = [...mockEvents] as EventWithRegistration[];
    const qv = (params?.q || "").trim().toLowerCase();
    if (params?.open) items = items.filter((e) => e.registrationOpen);
    if (qv) items = items.filter((e) => `${e.title} ${e.description} ${e.venue}`.toLowerCase().includes(qv));
    if (params?.type) items = items.filter((e) => e.type === params.type);
    return ok(items);
  }
  return res;
}

export async function getEvent(id: string): Promise<ApiResult<EventWithRegistration>> {
  const res = await request<EventWithRegistration>(`/api/events/${encodeURIComponent(id)}`);
  if (res.data) return res;
  if (USE_MOCKS) {
    const found = mockEvents.find((e) => e.id === id) as EventWithRegistration | undefined;
    return found ? ok(found) : { error: { message: "Event not found", status: 404 } };
  }
  return res;
}

export async function registerForEvent(eventId: string): Promise<ApiResult<any>> {
  return request(`/api/events/${encodeURIComponent(eventId)}/register`, { method: "POST", body: "{}" });
}
export async function cancelRegistration(eventId: string): Promise<ApiResult<any>> {
  return request(`/api/events/${encodeURIComponent(eventId)}/register`, { method: "DELETE" });
}

// ---------------- Me / Auth (mock-friendly) ----------------
export type Me = { id: string; name: string; email: string; phone?: string; post?: string; role?: string; college?: string; semester?: string; photoUrl?: string; avatarUrl?: string };

export async function getMe(): Promise<ApiResult<Me>> {
  const res = await request<Me>("/api/me");
  if (res.data) return res;
  if (USE_MOCKS) {
    if (typeof window !== "undefined" && localStorage.getItem("iedc_signed_out") === "1") {
      return { error: { message: "Not signed in", status: 401 } };
    }
    return ok({ id: "stu_001", name: localStorage.getItem("iedc_name") || "Student Name", email: localStorage.getItem("iedc_email") || "student@college.edu", phone: localStorage.getItem("iedc_phone") || "", college: localStorage.getItem("iedc_college") || "Thejus Engineering College", semester: localStorage.getItem("iedc_semester") || "S6", post: "student", role: "student" });
  }
  return res;
}

export async function login(payload: { email: string; password: string }): Promise<ApiResult<{ user: Me }>> {
  // PROPOSED: POST /api/auth/login
  const res = await request<{ user: Me }>("/api/auth/login", { method: "POST", body: JSON.stringify(payload) });
  if (res.data) return res;
  if (USE_MOCKS) {
    if (typeof window !== "undefined") { localStorage.setItem("iedc_signed_out", "0"); localStorage.setItem("iedc_email", payload.email); }
    return ok({ user: { id: "stu_001", name: "Student Name", email: payload.email, post: "student", role: "student" } });
  }
  return res;
}

export async function signup(payload: { name: string; email: string; password: string; phone?: string }): Promise<ApiResult<{ user: Me }>> {
  // PROPOSED: POST /api/auth/signup
  const res = await request<{ user: Me }>("/api/auth/signup", { method: "POST", body: JSON.stringify(payload) });
  if (res.data) return res;
  if (USE_MOCKS) {
    if (typeof window !== "undefined") { localStorage.setItem("iedc_signed_out", "0"); localStorage.setItem("iedc_email", payload.email); localStorage.setItem("iedc_name", payload.name); if (payload.phone) localStorage.setItem("iedc_phone", payload.phone); }
    return ok({ user: { id: "stu_001", name: payload.name, email: payload.email, phone: payload.phone, post: "student", role: "student" } });
  }
  return res;
}

export async function logout(): Promise<ApiResult<{ ok: true }>> {
  const res = await request<{ ok: true }>("/api/auth/logout", { method: "POST" });
  if (typeof window !== "undefined") localStorage.setItem("iedc_signed_out", "1");
  if (res.data || USE_MOCKS) return ok({ ok: true });
  return res;
}

// ---------------- Registrations / Certificates ----------------
export type MyRegistration = Registration & { event?: Event };

export async function listMyRegistrations(): Promise<ApiResult<MyRegistration[]>> {
  // PROPOSED: GET /api/me/registrations (spec currently has /api/registrations/me; we support both)
  let res = await request<MyRegistration[]>("/api/me/registrations");
  if (!res.data) res = await request<MyRegistration[]>("/api/registrations/me");
  if (res.data) return res;
  if (USE_MOCKS) {
    const mine = mockRegistrations.filter((r) => r.studentId === "stu_001").map((r) => ({ ...r, event: mockEvents.find((e) => e.id === r.eventId) }));
    return ok(mine);
  }
  return res;
}

export type CertificateItem = { id: string; eventId: string; eventTitle: string; issuedAt?: string; certificateUrl?: string; status: string };

export async function listMyCertificates(): Promise<ApiResult<CertificateItem[]>> {
  // PROPOSED: GET /api/me/certificates
  const res = await request<CertificateItem[]>("/api/me/certificates");
  if (res.data) return res;
  if (USE_MOCKS) return ok(mockCertificates.map((c) => ({ id: c.id, eventId: c.eventId, eventTitle: c.eventTitle, issuedAt: c.issuedAt, certificateUrl: c.certificateUrl, status: c.status })));
  return res;
}

// ---------------- Contacts ----------------
export async function listContacts(): Promise<ApiResult<Contact[]>> {
  const res = await request<Contact[]>("/api/contacts");
  if (res.data) return res;
  if (USE_MOCKS) return ok(mockContacts);
  return res;
}

export const apiConfig = { BASE, USE_MOCKS };
