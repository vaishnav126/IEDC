import { getDateKeyIST } from "./daily";

export type SubmitGameResultInput = {
  gameId: string;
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

const QUEUE_KEY = "iedc_games_pending_v1";

type Pending = SubmitGameResultInput & { queuedAt: string };

function readQueue(): Pending[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}
function writeQueue(items: Pending[]) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-100))); } catch {}
}

export function queueGameSubmission(input: SubmitGameResultInput) {
  const q = readQueue();
  q.push({ ...input, queuedAt: new Date().toISOString() });
  writeQueue(q);
}

async function postScore(input: SubmitGameResultInput): Promise<"ok" | "retry" | "drop"> {
  const res = await fetch(`/api/games/${encodeURIComponent(input.gameId)}/score`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (res.ok || res.status === 409) return "ok"; // duplicate daily treated as ok
  // Only retry transient failures (rate limit / server error). Do not queue 400/401/403/404 permanently.
  if (res.status === 429 || res.status >= 500) return "retry";
  return "drop";
}

export async function submitGameResult(input: SubmitGameResultInput): Promise<{ savedRemote: boolean; queued: boolean }> {
  if (typeof window === "undefined") return { savedRemote: false, queued: false };
  // Never block gameplay; only queue retryable failures.
  try {
    const outcome = await postScore(input);
    if (outcome === "ok") {
      // also flush any older queued items
      void flushQueuedGameSubmissions();
      return { savedRemote: true, queued: false };
    }
    if (outcome === "drop") {
      return { savedRemote: false, queued: false };
    }
  } catch {
    // network error: fall through to queue
  }
  try {
    queueGameSubmission(input);
    return { savedRemote: false, queued: true };
  } catch {
    return { savedRemote: false, queued: false };
  }
}

export async function flushQueuedGameSubmissions(): Promise<void> {
  if (typeof window === "undefined") return;
  const q = readQueue();
  if (q.length === 0) return;
  const remaining: Pending[] = [];
  for (const item of q) {
    try {
      const outcome = await postScore(item);
      if (outcome === "retry") remaining.push(item);
      // "ok" and "drop" are removed so invalid/unauthorized entries don't loop forever.
    } catch {
      remaining.push(item);
    }
  }
  writeQueue(remaining);
}

export type LeaderboardResponse = {
  entries: Array<{ rank: number; name: string; semester?: string; score?: number | null; timeMs?: number | null; moves?: number | null; attempts?: number | null; level?: number | null; dateKey?: string | null; isMe?: boolean }>;
  me?: { rank: number; name: string; semester?: string; score?: number | null; timeMs?: number | null; moves?: number | null; attempts?: number | null; level?: number | null; dateKey?: string | null; isMe?: boolean } | null;
  period: "daily"|"weekly"|"alltime";
  gameId: string;
  total?: number;
  offset?: number;
  hasMore?: boolean;
};

export async function fetchLeaderboard(gameId: string, period: "daily"|"weekly"|"alltime", limit = 20, offset = 0): Promise<{ data?: LeaderboardResponse; error?: string; status?: number }> {
  try {
    const qs = new URLSearchParams({ period, limit: String(limit) });
    if (offset > 0) qs.set("offset", String(offset));
    const res = await fetch(`/api/games/${encodeURIComponent(gameId)}/leaderboard?${qs}`, { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { error: json?.error?.message || `Request failed (${res.status})`, status: res.status };
    return { data: json.data as LeaderboardResponse };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Network error" };
  }
}

export async function fetchMyGameStats(): Promise<{ data?: any[]; error?: string }> {
  try {
    const res = await fetch("/api/games/stats", { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { error: json?.error?.message || `Request failed (${res.status})` };
    return { data: json.data || [] };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Network error" };
  }
}

export async function fetchGameConfigs(): Promise<Record<string, boolean>> {
  try {
    const res = await fetch("/api/games/config", { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    const map: Record<string, boolean> = {};
    for (const item of (json?.data || [])) {
      if (item && typeof item.gameId === "string") map[item.gameId] = item.enabled !== false;
    }
    return map;
  } catch {
    return {};
  }
}

const SYNC_FLAG = "iedc_games_synced_v1";
export async function syncLocalGamesToServer(): Promise<{ synced: boolean; merged?: any[] }> {
  if (typeof window === "undefined") return { synced: false };
  if (localStorage.getItem(SYNC_FLAG) === "1") {
    // still flush queued submissions
    void flushQueuedGameSubmissions();
    return { synced: true };
  }
  let result: { synced: boolean; merged?: any[] } = { synced: false };
  try {
    const raw = localStorage.getItem("iedc_games_v1");
    if (!raw) { localStorage.setItem(SYNC_FLAG, "1"); void flushQueuedGameSubmissions(); return { synced: true }; }
    const parsed = JSON.parse(raw);
    const games = parsed?.games && typeof parsed.games === "object" ? parsed.games : {};
    const stats = Object.entries(games).map(([gameId, rec]: any) => ({
      gameId,
      played: rec?.stats?.played || 0,
      wins: rec?.stats?.wins || 0,
      bestScore: rec?.stats?.bestScore,
      bestTimeMs: rec?.stats?.bestTimeMs,
      currentStreak: rec?.stats?.currentStreak || 0,
      bestStreak: rec?.stats?.bestStreak || 0,
      lastPlayedDate: rec?.stats?.lastPlayedDate,
      lastWinDate: rec?.stats?.lastWinDate,
    }));
    if (stats.length === 0) { localStorage.setItem(SYNC_FLAG, "1"); void flushQueuedGameSubmissions(); return { synced: true }; }
    const res = await fetch("/api/games/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stats }) });
    if (res.ok) {
      localStorage.setItem(SYNC_FLAG, "1");
      const json = await res.json().catch(() => ({}));
      result = { synced: true, merged: Array.isArray(json?.data?.merged) ? json.data.merged : undefined };
    }
  } catch {
    // ignore; will retry next login/load
  }
  void flushQueuedGameSubmissions();
  return result;
}

export function localDailyDateKey(): string {
  return getDateKeyIST();
}
