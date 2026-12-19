/** Versioned localStorage for game stats/state. Safe to call in browser only. */
import { isNextDay } from "./daily";

export const GAME_STORAGE_KEY = "iedc_games_v1";
export const GAME_STORAGE_VERSION = 1;

export type GameStats = {
  played: number;
  wins: number;
  bestScore?: number; // higher is better
  bestTimeMs?: number; // lower is better
  currentStreak: number;
  bestStreak: number;
  lastPlayedDate?: string; // IST YYYY-MM-DD
  lastWinDate?: string;
};

export type GameRecord = {
  stats: GameStats;
  state?: unknown; // in-progress state (game-specific)
  meta?: Record<string, unknown>; // per-game extras (e.g. per-difficulty bests)
};

type StoreShape = {
  version: number;
  games: Record<string, GameRecord>;
};

function defaultStats(): GameStats {
  return { played: 0, wins: 0, currentStreak: 0, bestStreak: 0 };
}

function emptyStore(): StoreShape {
  return { version: GAME_STORAGE_VERSION, games: {} };
}

function safeParse(raw: string | null): StoreShape {
  if (!raw) return emptyStore();
  try {
    const parsed = JSON.parse(raw) as StoreShape;
    if (!parsed || typeof parsed !== "object" || parsed.version !== GAME_STORAGE_VERSION || typeof parsed.games !== "object") {
      return emptyStore();
    }
    return parsed;
  } catch {
    return emptyStore();
  }
}

export function loadStore(): StoreShape {
  if (typeof window === "undefined") return emptyStore();
  try {
    return safeParse(window.localStorage.getItem(GAME_STORAGE_KEY));
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: StoreShape): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota / privacy mode errors
  }
}

export function getGameRecord(gameId: string): GameRecord {
  const store = loadStore();
  const rec = store.games[gameId];
  if (!rec || typeof rec !== "object") return { stats: defaultStats() };
  return { stats: { ...defaultStats(), ...(rec.stats || {}) }, state: rec.state, meta: rec.meta };
}

export function getGameStats(gameId: string): GameStats {
  return getGameRecord(gameId).stats;
}

export function saveGameState(gameId: string, state: unknown): void {
  const store = loadStore();
  const prev = store.games[gameId] || { stats: defaultStats() };
  store.games[gameId] = { ...prev, state };
  saveStore(store);
}

export function clearGameState(gameId: string): void {
  const store = loadStore();
  const prev = store.games[gameId];
  if (!prev) return;
  store.games[gameId] = { ...prev, state: undefined };
  saveStore(store);
}

export type RecordResultInput = {
  gameId: string;
  dateKey: string; // IST date key for "today"
  won: boolean;
  score?: number; // higher is better
  timeMs?: number; // lower is better
  // For daily games, streak counts consecutive daily wins (by dateKey).
  daily?: boolean;
};

export function recordGameResult(input: RecordResultInput): GameStats {
  const store = loadStore();
  const prev = store.games[input.gameId] || { stats: defaultStats() };
  const stats: GameStats = { ...defaultStats(), ...(prev.stats || {}) };

  stats.played += 1;
  if (input.won) stats.wins += 1;
  stats.lastPlayedDate = input.dateKey;

  if (typeof input.score === "number" && Number.isFinite(input.score)) {
    if (typeof stats.bestScore !== "number" || input.score > stats.bestScore) {
      stats.bestScore = input.score;
    }
  }
  if (typeof input.timeMs === "number" && Number.isFinite(input.timeMs) && input.timeMs > 0) {
    if (typeof stats.bestTimeMs !== "number" || input.timeMs < stats.bestTimeMs) {
      stats.bestTimeMs = input.timeMs;
    }
  }

  if (input.daily) {
    if (input.won) {
      if (stats.lastWinDate === input.dateKey) {
        // already counted today; keep streak
      } else if (isNextDay(stats.lastWinDate, input.dateKey)) {
        stats.currentStreak = (stats.currentStreak || 0) + 1;
      } else {
        stats.currentStreak = 1;
      }
      stats.lastWinDate = input.dateKey;
      if (stats.currentStreak > stats.bestStreak) stats.bestStreak = stats.currentStreak;
    } else {
      // A loss on a daily game breaks the streak for that day.
      // Only break if they hadn't already won today.
      if (stats.lastWinDate !== input.dateKey) {
        stats.currentStreak = 0;
      }
    }
  }

  store.games[input.gameId] = { ...prev, stats };
  saveStore(store);
  return stats;
}

export function resetGameStats(gameId: string): GameStats {
  const store = loadStore();
  const prev = store.games[gameId];
  const stats = defaultStats();
  store.games[gameId] = { ...prev, stats };
  saveStore(store);
  return stats;
}
