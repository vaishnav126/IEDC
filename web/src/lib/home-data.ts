import type { Event, Notice } from "./types";
import { mockEvents, mockNotices } from "./mock-data";
import { isRegistrationOpen } from "./utils";

export type HomeSummary = {
  upcomingRegistrations: number;
  certificatesAvailable: number;
  userName: string;
};

type ApiListResponse<T> = { data?: T[] };
type ApiDataResponse<T> = { data?: T };

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

function sortNoticesFallback(notices: Notice[]): Notice[] {
  return [...notices].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.date ?? "") - +new Date(a.date ?? ""),
  );
}

function sortEventsFallback(events: Event[]): Event[] {
  const now = Date.now();
  return [...events]
    .filter((e) => new Date(e.startAt ?? "").getTime() >= now)
    .sort((a, b) => {
      const diff = Number(isRegistrationOpen(b)) - Number(isRegistrationOpen(a));
      if (diff !== 0) return diff;
      return +new Date(a.startAt ?? "") - +new Date(b.startAt ?? "");
    });
}

/**
 * Fetches the latest notices for the home preview.
 * Uses the public notices API; falls back to mock data if the API is unreachable.
 */
export async function getHomeNotices(): Promise<Notice[]> {
  try {
    const json = await fetchJson<ApiListResponse<Notice>>(
      "/api/notices?limit=3&pinnedFirst=true",
    );
    return Array.isArray(json.data) ? json.data : [];
  } catch {
    // Fallback keeps the home page useful in non-API/local preview contexts.
    return sortNoticesFallback(mockNotices).slice(0, 3);
  }
}

/**
 * Fetches upcoming/open events for the home preview.
 * Uses the public events API; falls back to mock data if the API is unreachable.
 */
export async function getHomeEvents(): Promise<Event[]> {
  try {
    const json = await fetchJson<ApiListResponse<Event>>(
      "/api/events?upcoming=true&limit=3&openFirst=true",
    );
    return Array.isArray(json.data) ? json.data : [];
  } catch {
    // Fallback keeps the home page useful in non-API/local preview contexts.
    return sortEventsFallback(mockEvents).slice(0, 3);
  }
}

/**
 * Fetches the logged-in user's summary for the quick status strip.
 * Returns null when unauthenticated (401) or when the endpoint is unavailable.
 */
export async function getHomeSummary(): Promise<HomeSummary | null> {
  try {
    const res = await fetch("/api/me/summary", { cache: "no-store" });
    if (res.status === 401) return null;
    if (!res.ok) return null;
    const json = (await res.json()) as ApiDataResponse<HomeSummary>;
    if (!json.data || typeof json.data.userName !== "string") return null;
    return json.data;
  } catch {
    return null;
  }
}

