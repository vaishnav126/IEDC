// Single frontend API client. Pages/components should call this instead of fetch().
// Backend handoff: set NEXT_PUBLIC_API_BASE_URL and set NEXT_PUBLIC_USE_MOCKS=false.

import type {
  AuditEntry,
  BTechResource,
  Certificate,
  Contact,
  Event,
  Idea,
  ImportantNotice,
  Notice,
  NotificationSettings,
  Post,
  QuoteOverride,
  Registration,
  User,
} from "./types";
import {
  mockContacts,
  mockEvents,
  mockIdeas,
  mockNotices,
  mockRegistrations,
  mockCertificates,
} from "./mock-data";
import { setFlashToast } from "./flash-toast";

export type ApiError = { message: string; status?: number };
export type ApiResult<T> = { data: T; error?: undefined } | { data?: undefined; error: ApiError };

const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
const USE_MOCKS = (process.env.NEXT_PUBLIC_USE_MOCKS || "true").toLowerCase() !== "false";

function url(path: string) {
  if (/^https?:\/\//.test(path)) return path;
  return `${BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

type RequestOptions = {
  /** Suppress the central 401 redirect (used by auth probes like TopBar /api/me). */
  skipAuthRedirect?: boolean;
};

/**
 * Stashes a flash toast and sends the browser to /login?next=...
 * Exported so event registration (which allows anonymous GETs) can reuse the
 * same session-expired flow as the central 401 handler.
 */
export function redirectToLogin(nextPath?: string, message?: string) {
  if (typeof window === "undefined") return;
  setFlashToast(message || "Your session expired. Please sign in again.", "error");
  const current = `${window.location.pathname}${window.location.search}`;
  const next = nextPath || current || "/";
  const target = `/login?next=${encodeURIComponent(next)}`;
  // Absolute URL keeps this acceptable to the Next.js navigation lint rule.
  window.location.assign(new URL(target, window.location.origin).toString());
}

function isPublicRequest(path: string, method: string) {
  const clean = path.split("?")[0];
  if (method !== "GET") return false;
  if (clean === "/api/important-notice" || clean === "/api/games/config") return true;
  if (/^\/api\/games\/[^/]+\/leaderboard$/.test(clean)) return true;
  return [
    "/api/notices",
    "/api/events",
    "/api/quote",
    "/api/btech",
    "/api/contacts",
  ].some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`));
}

function handleUnauthorized(path: string, message: string) {
  if (typeof window === "undefined") return;
  if (path.startsWith("/api/auth/")) return;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current.startsWith("/login") || current.startsWith("/signup")) return;
  redirectToLogin(current || "/", message);
}

async function request<T>(
  path: string,
  init?: RequestInit,
  opts: RequestOptions = {},
): Promise<ApiResult<T>> {
  try {
    const method = (init?.method || "GET").toUpperCase();
    const res = await fetch(url(path), {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
      cache: init?.cache ?? "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401 && !opts.skipAuthRedirect && !isPublicRequest(path, method)) {
      const msg = json?.error?.message || "Your session expired. Please sign in again.";
      handleUnauthorized(path, msg);
    }
    if (!res.ok) {
      return {
        error: {
          message: json?.error?.message || `Request failed (${res.status})`,
          status: res.status,
        },
      };
    }
    return { data: (json?.data ?? json) as T };
  } catch (e) {
    return { error: { message: e instanceof Error ? e.message : "Network error" } };
  }
}

function ok<T>(data: T): ApiResult<T> {
  return { data };
}

// ---------------- Notices ----------------
export async function listNotices(params?: {
  limit?: number;
  pinnedFirst?: boolean;
}): Promise<ApiResult<Notice[]>> {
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
  const res = await request<Notice>(`/api/notices/${encodeURIComponent(id)}`);
  if (res.data) return res;
  if (USE_MOCKS) {
    const found = mockNotices.find((n) => n.id === id);
    return found ? ok(found) : { error: { message: "Notice not found", status: 404 } };
  }
  return res;
}

// ---------------- Events ----------------
export type EventWithRegistration = Event & {
  registered?: boolean;
  registrationStatus?: Registration["status"] | null;
};

export async function listEvents(params?: {
  upcoming?: boolean;
  open?: boolean;
  openFirst?: boolean;
  limit?: number;
  type?: string;
  q?: string;
}): Promise<ApiResult<EventWithRegistration[]>> {
  const q = new URLSearchParams();
  if (params?.upcoming) q.set("upcoming", "true");
  if (params?.open) q.set("open", "true");
  if (params?.openFirst) q.set("openFirst", "true");
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.type) q.set("type", params.type);
  if (params?.q) q.set("q", params.q);
  const res = await request<EventWithRegistration[]>(`/api/events${q.size ? `?${q}` : ""}`);
  if (res.data) {
    const qv = (params?.q || "").trim().toLowerCase();
    if (qv) {
      return ok(
        res.data.filter((e) =>
          `${e.title} ${e.description || ""} ${e.venue || ""}`.toLowerCase().includes(qv),
        ),
      );
    }
    return res;
  }
  if (USE_MOCKS) {
    let items = [...mockEvents] as EventWithRegistration[];
    const qv = (params?.q || "").trim().toLowerCase();
    if (params?.open) items = items.filter((e) => e.registrationOpen);
    if (qv)
      items = items.filter((e) =>
        `${e.title} ${e.description} ${e.venue}`.toLowerCase().includes(qv),
      );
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

export async function registerForEvent(
  eventId: string,
  opts: RequestOptions = {},
): Promise<ApiResult<any>> {
  return request(
    `/api/events/${encodeURIComponent(eventId)}/register`,
    { method: "POST", body: "{}" },
    opts,
  );
}
export async function cancelRegistration(
  eventId: string,
  opts: RequestOptions = {},
): Promise<ApiResult<any>> {
  return request(
    `/api/events/${encodeURIComponent(eventId)}/register`,
    { method: "DELETE" },
    opts,
  );
}

// ---------------- Me / Auth (mock-friendly) ----------------
export type Me = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  post?: string;
  role?: string;
  college?: string;
  semester?: string;
  photoUrl?: string;
  avatarUrl?: string;
  showOnLeaderboard?: boolean;
};

export async function getMe(opts: RequestOptions = {}): Promise<ApiResult<Me>> {
  const res = await request<Me>("/api/me", undefined, opts);
  if (res.data) return res;
  if (USE_MOCKS) {
    if (typeof window === "undefined") return res;
    if (localStorage.getItem("iedc_signed_out") === "1") {
      return { error: { message: "Not signed in", status: 401 } };
    }
    return ok({
      id: "stu_001",
      name: localStorage.getItem("iedc_name") || "Student Name",
      email: localStorage.getItem("iedc_email") || "student@college.edu",
      phone: localStorage.getItem("iedc_phone") || "",
      college: localStorage.getItem("iedc_college") || "Thejus Engineering College",
      semester: localStorage.getItem("iedc_semester") || "S6",
      post: "student",
      role: "student",
    });
  }
  return res;
}

export type UpdateMePayload = {
  name?: string;
  college?: string;
  semester?: string;
  phone?: string;
  photoUrl?: string;
  showOnLeaderboard?: boolean;
};

/** PATCH /api/me (auth required). Role/post/email cannot be changed here. */
export async function updateMe(
  payload: UpdateMePayload,
  opts: RequestOptions = {},
): Promise<ApiResult<Me>> {
  return request<Me>("/api/me", { method: "PATCH", body: JSON.stringify(payload) }, opts);
}

/** GET /api/me/notification-settings (auth required). */
export async function getMyNotificationSettings(
  opts: RequestOptions = {},
): Promise<ApiResult<NotificationSettings>> {
  return request<NotificationSettings>("/api/me/notification-settings", undefined, opts);
}

/** PATCH /api/me/notification-settings (auth required). */
export async function updateMyNotificationSettings(
  settings: NotificationSettings,
  opts: RequestOptions = {},
): Promise<ApiResult<NotificationSettings>> {
  return request<NotificationSettings>(
    "/api/me/notification-settings",
    { method: "PATCH", body: JSON.stringify(settings) },
    opts,
  );
}

export async function login(payload: {
  email: string;
  password: string;
}): Promise<ApiResult<{ user: Me }>> {
  // PROPOSED: POST /api/auth/login
  const res = await request<{ user: Me }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (res.data) return res;
  if (USE_MOCKS) {
    if (typeof window !== "undefined") {
      localStorage.setItem("iedc_signed_out", "0");
      localStorage.setItem("iedc_email", payload.email);
    }
    return ok({
      user: {
        id: "stu_001",
        name: "Student Name",
        email: payload.email,
        post: "student",
        role: "student",
      },
    });
  }
  return res;
}

export async function signup(payload: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  consentAcceptedAt?: string;
}): Promise<ApiResult<{ user: Me }>> {
  // PROPOSED: POST /api/auth/signup
  const res = await request<{ user: Me }>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (res.data) return res;
  if (USE_MOCKS) {
    if (typeof window !== "undefined") {
      localStorage.setItem("iedc_signed_out", "0");
      localStorage.setItem("iedc_email", payload.email);
      localStorage.setItem("iedc_name", payload.name);
      if (payload.phone) localStorage.setItem("iedc_phone", payload.phone);
      localStorage.setItem(
        "iedc_consent_accepted_at",
        payload.consentAcceptedAt || new Date().toISOString(),
      );
    }
    return ok({
      user: {
        id: "stu_001",
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        post: "student",
        role: "student",
      },
    });
  }
  return res;
}

export async function logout(): Promise<ApiResult<{ ok: true }>> {
  const res = await request<{ ok: true }>("/api/auth/logout", { method: "POST" });
  if (typeof window !== "undefined" && USE_MOCKS) {
    localStorage.setItem("iedc_signed_out", "1");
  }
  if (res.data || USE_MOCKS) return ok({ ok: true });
  return res;
}

/** DELETE /api/me - clears the mock user's data and signs out. */
export async function deleteMyAccount(): Promise<
  ApiResult<{ ok: true; signedOut: boolean }>
> {
  const res = await request<{ ok: true; signedOut: boolean }>("/api/me", { method: "DELETE" });
  if (res.data) {
    if (typeof window !== "undefined" && USE_MOCKS) {
      localStorage.setItem("iedc_signed_out", "1");
    }
    return res;
  }
  return res;
}

// ---------------- Registrations / Certificates ----------------
export type MyRegistration = Registration & {
  event?: Event | null;
  certificate?: Certificate | null;
};

export async function listMyRegistrations(
  opts: RequestOptions = {},
): Promise<ApiResult<MyRegistration[]>> {
  const res = await request<MyRegistration[]>("/api/me/registrations", undefined, opts);
  if (res.data) return res;
  if (USE_MOCKS) {
    const mine = mockRegistrations
      .filter((r) => r.studentId === "stu_001")
      .map((r) => ({
        ...r,
        event: mockEvents.find((e) => e.id === r.eventId),
        certificate: null,
      }));
    return ok(mine);
  }
  return res;
}

export type CertificateItem = {
  id: string;
  eventId: string;
  eventTitle: string;
  studentName?: string;
  issuedAt?: string;
  certificateUrl?: string;
  status: string;
};

export async function listMyCertificates(): Promise<ApiResult<CertificateItem[]>> {
  const res = await request<CertificateItem[]>("/api/me/certificates");
  if (res.data) return res;
  if (USE_MOCKS) {
    return ok(
      mockCertificates
        .filter((c) => c.studentId === "stu_001" && c.status === "available")
        .map((c) => ({
          id: c.id,
          eventId: c.eventId,
          eventTitle: c.eventTitle,
          studentName: c.studentName,
          issuedAt: c.issuedAt,
          certificateUrl: c.certificateUrl || `/certificates/${c.id}`,
          status: c.status,
        })),
    );
  }
  return res;
}

export type CertificateDetail = {
  certificate: {
    id: string;
    eventId: string;
    studentId: string;
    eventTitle: string;
    studentName: string;
    issuedAt?: string;
    certificateUrl?: string;
    status: string;
  };
  event: {
    id: string;
    title: string;
    date: string;
    startAt?: string;
    venue: string;
    mode?: string;
  } | null;
};

export async function getCertificate(id: string): Promise<ApiResult<CertificateDetail>> {
  return request<CertificateDetail>(`/api/certificates/${encodeURIComponent(id)}`, undefined, {
    skipAuthRedirect: true,
  });
}

export type IdeaPayload = { title: string; description: string };

/** GET /api/ideas/mine (auth required). Skip redirect so the page can show a sign-in prompt. */
export async function listMyIdeas(): Promise<ApiResult<Idea[]>> {
  return request<Idea[]>("/api/ideas/mine", undefined, { skipAuthRedirect: true });
}

/** POST /api/ideas (auth required). */
export async function createIdea(payload: IdeaPayload): Promise<ApiResult<Idea>> {
  return request<Idea>("/api/ideas", {
    method: "POST",
    body: JSON.stringify(payload),
  }, { skipAuthRedirect: true });
}

// ---------------- Contacts ----------------
export async function listContacts(): Promise<ApiResult<Contact[]>> {
  const res = await request<Contact[]>("/api/contacts");
  if (res.data) return res;
  if (USE_MOCKS) return ok(mockContacts);
  return res;
}

export type ContactPayload = Partial<Omit<Contact, "id">>;

export async function createContact(payload: ContactPayload): Promise<ApiResult<Contact>> {
  return request<Contact>("/api/contacts", { method: "POST", body: JSON.stringify(payload) });
}
export async function updateContact(
  id: string,
  payload: ContactPayload,
): Promise<ApiResult<Contact>> {
  return request<Contact>(`/api/contacts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
export async function deleteContact(id: string): Promise<ApiResult<{ ok: true }>> {
  return request<{ ok: true }>(`/api/contacts/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---------------- B.Tech resources ----------------
export async function listBTechResources(): Promise<ApiResult<BTechResource[]>> {
  return request<BTechResource[]>("/api/btech/resources");
}

export type BTechPayload = Partial<Omit<BTechResource, "id" | "updatedAt">>;

export async function createBTechResource(
  payload: BTechPayload,
): Promise<ApiResult<BTechResource>> {
  return request<BTechResource>("/api/admin/btech/resources", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function updateBTechResource(
  id: string,
  payload: BTechPayload,
): Promise<ApiResult<BTechResource>> {
  return request<BTechResource>(`/api/admin/btech/resources/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
export async function deleteBTechResource(id: string): Promise<ApiResult<{ ok: true }>> {
  return request<{ ok: true }>(`/api/admin/btech/resources/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// ---------------- Admin: users ----------------
export async function listUsers(): Promise<ApiResult<User[]>> {
  return request<User[]>("/api/users");
}
export async function updateUserPost(id: string, post: Post): Promise<ApiResult<User>> {
  return request<User>(`/api/users/${encodeURIComponent(id)}/post`, {
    method: "PATCH",
    body: JSON.stringify({ post }),
  });
}

// ---------------- Admin: events / registrations / attendance / certificates ----------------
export type AdminEventSummary = {
  id: string;
  title: string;
  date: string;
  venue: string;
  capacity?: number;
  registeredCount: number;
};

export type RegistrationSummaryCounts = {
  total: number;
  confirmed: number;
  cancelled: number;
  pendingPayment: number;
  capacityLeft: number | null;
};

export type AdminRegistrationsResponse = {
  event: AdminEventSummary;
  registrations: Registration[];
  summary: RegistrationSummaryCounts;
};

export async function getAdminEventRegistrations(
  eventId: string,
): Promise<ApiResult<AdminRegistrationsResponse>> {
  return request<AdminRegistrationsResponse>(
    `/api/admin/events/${encodeURIComponent(eventId)}/registrations`,
  );
}

export async function saveEventAttendance(
  eventId: string,
  updates: { registrationId: string; attendance: "pending" | "present" | "absent" }[],
): Promise<ApiResult<{ eventId: string; updated: Registration[]; summary: { present: number; absent: number; pending: number } }>> {
  return request(`/api/admin/events/${encodeURIComponent(eventId)}/attendance`, {
    method: "PATCH",
    body: JSON.stringify({ updates }),
  });
}

export type AdminCertificateCandidate = Registration & {
  certificateState: "eligible" | "issued" | "ineligible";
  certificateEligible: boolean;
  eligibilityReason: string | null;
  certificateId?: string;
  certificateUrl?: string;
};

export type AdminEventCertificatesResponse = {
  event: { id: string; title: string; date: string; venue: string };
  certificates: Certificate[];
  registrations: AdminCertificateCandidate[];
};

export async function getAdminEventCertificates(
  eventId: string,
): Promise<ApiResult<AdminEventCertificatesResponse>> {
  return request<AdminEventCertificatesResponse>(
    `/api/admin/events/${encodeURIComponent(eventId)}/certificates`,
  );
}

export async function issueCertificates(
  eventId: string,
  payload: { registrationIds?: string[]; allAttended?: boolean },
): Promise<ApiResult<{ issued: Certificate[]; skipped: { registrationId: string; reason: string }[] }>> {
  return request(`/api/admin/events/${encodeURIComponent(eventId)}/certificates`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listAdminCertificates(): Promise<ApiResult<Certificate[]>> {
  return request<Certificate[]>("/api/admin/certificates");
}

export async function revokeCertificate(id: string): Promise<ApiResult<{ ok: true }>> {
  return request<{ ok: true }>(`/api/admin/certificates/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// ---------------- Quote override ----------------
export async function getActiveQuote(): Promise<
  ApiResult<{ text: string; attribution: string; startsAt?: string; endsAt?: string } | null>
> {
  return request("/api/quote");
}
export async function getAdminQuote(): Promise<ApiResult<QuoteOverride | null>> {
  return request<QuoteOverride | null>("/api/admin/quote");
}
export async function setQuoteOverride(payload: {
  text: string;
  attribution: string;
  startsAt?: string;
  endsAt?: string;
}): Promise<ApiResult<QuoteOverride>> {
  return request<QuoteOverride>("/api/admin/quote", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export async function clearQuoteOverride(): Promise<ApiResult<{ ok: true; cleared: boolean }>> {
  return request<{ ok: true; cleared: boolean }>("/api/admin/quote", { method: "DELETE" });
}

// ---------------- Admin: audit log ----------------
export async function listAuditEntries(params?: {
  type?: string;
  limit?: number;
}): Promise<ApiResult<AuditEntry[]>> {
  const q = new URLSearchParams();
  if (params?.type) q.set("type", params.type);
  if (params?.limit) q.set("limit", String(params.limit));
  return request<AuditEntry[]>(`/api/admin/audit${q.size ? `?${q}` : ""}`);
}

// ---------------- Games ----------------
// Real endpoints (see docs/API_SPEC.md). Server validates, rate-limits, and stores scores.
export type GameScorePayload = {
  score?: number;
  timeMs?: number;
  won?: boolean;
  moves?: number;
  attempts?: number;
  level?: number;
  mode?: string;
  size?: string;
  dailyDateKey?: string;
  meta?: Record<string, unknown>;
};
export type GameLeaderboardEntry = {
  rank: number;
  name: string;
  semester?: string;
  score?: number | null;
  timeMs?: number | null;
  moves?: number | null;
  attempts?: number | null;
  level?: number | null;
  dateKey?: string | null;
  isMe?: boolean;
};
export type GameLeaderboardResponse = {
  entries: GameLeaderboardEntry[];
  me?: GameLeaderboardEntry | null;
  period: "daily" | "weekly" | "alltime";
  gameId: string;
  total?: number;
  offset?: number;
  hasMore?: boolean;
};

export async function submitGameScore(
  gameId: string,
  payload: GameScorePayload,
): Promise<ApiResult<{ ok: true; saved?: boolean; duplicateDaily?: boolean }>> {
  const res = await request<{ ok: true; saved?: boolean; duplicateDaily?: boolean }>(
    `/api/games/${encodeURIComponent(gameId)}/score`,
    { method: "POST", body: JSON.stringify(payload) },
  );
  if (res.data) return res;
  return res;
}

export async function getGameLeaderboard(
  gameId: string,
  period: "daily" | "weekly" | "alltime" = "alltime",
  limit = 20,
  offset = 0,
): Promise<ApiResult<GameLeaderboardResponse>> {
  const qs = new URLSearchParams({ period, limit: String(limit) });
  if (offset > 0) qs.set("offset", String(offset));
  const res = await request<GameLeaderboardResponse>(
    `/api/games/${encodeURIComponent(gameId)}/leaderboard?${qs}`,
  );
  if (res.data) return res;
  return res;
}

export async function getMyGameStats(): Promise<ApiResult<any[]>> {
  return request<any[]>("/api/games/stats");
}

export async function syncMyGameStats(stats: any[]): Promise<ApiResult<{ merged: any[] }>> {
  return request<{ merged: any[] }>("/api/games/sync", {
    method: "POST",
    body: JSON.stringify({ stats }),
  });
}

export const apiConfig = { BASE, USE_MOCKS };
