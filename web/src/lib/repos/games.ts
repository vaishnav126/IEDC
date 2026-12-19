import { getDateKeyIST, isNextDay, previousDateKey } from "../daily";
import { displayNameForUser, isBetterScore, isDailyGame, validateScoreSubmission, type GameId, type GameScorePayload } from "../games/rules";

export type GameConfig = { gameId: string; enabled: boolean; updatedAt: string };

export type ScoreRow = {
  id: string;
  userId: string;
  gameId: GameId;
  mode: string | null;
  size: string | null;
  score: number | null;
  timeMs: number | null;
  won: boolean | null;
  moves: number | null;
  attempts: number | null;
  level: number | null;
  dailyDateKey: string | null;
  createdAt: string;
};

export type GameStatsRow = {
  userId: string;
  gameId: GameId;
  played: number;
  wins: number;
  bestScore: number | null;
  bestTimeMs: number | null;
  currentStreak: number;
  bestStreak: number;
  lastPlayedDate: string | null;
  lastWinDate: string | null;
  updatedAt: string;
};

export type LeaderboardEntry = {
  rank: number;
  userId: string; // internal use; do not expose publicly except mapped
  name: string;
  semester?: string;
  score?: number | null;
  timeMs?: number | null;
  moves?: number | null;
  attempts?: number | null;
  level?: number | null;
  dateKey?: string | null;
  createdAt: string;
  isMe?: boolean;
};

export type PublicLeaderboardEntry = {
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

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeNonNegInt(n: unknown, max: number): number {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.floor(n));
}

function sanitizeDateKey(v: unknown, todayIst: string): string | null {
  if (typeof v !== "string" || !DATE_KEY_RE.test(v)) return null;
  if (v > todayIst) return null;
  return v;
}

export type LeaderboardResult = { entries: PublicLeaderboardEntry[]; me?: PublicLeaderboardEntry | null; period: "daily"|"weekly"|"alltime"; gameId: GameId; total?: number; offset?: number; hasMore?: boolean };

export type SubmitResult = { score: ScoreRow; stats: GameStatsRow; duplicateDaily?: boolean };

export type SyncStatsInput = {
  gameId: GameId;
  played?: number;
  wins?: number;
  bestScore?: number;
  bestTimeMs?: number;
  currentStreak?: number;
  bestStreak?: number;
  lastPlayedDate?: string;
  lastWinDate?: string;
};

export interface GamesRepo {
  getConfig(gameId: string): GameConfig;
  listConfigs(): GameConfig[];
  setConfig(gameId: string, enabled: boolean): GameConfig;
  submitScore(user: { id: string; name?: string; email?: string; semester?: string; showOnLeaderboard?: boolean }, gameId: string, payload: GameScorePayload, now?: Date): Promise<{ ok: true; data: SubmitResult } | { ok: false; message: string; status: number }>;
  getLeaderboard(gameId: string, opts: { period: "daily"|"weekly"|"alltime"; limit: number; offset?: number; userId?: string; now?: Date }): Promise<{ ok: true; data: LeaderboardResult } | { ok: false; message: string; status: number }>;
  getMyStats(userId: string): GameStatsRow[];
  syncMyStats(user: { id: string; name?: string; email?: string; semester?: string; showOnLeaderboard?: boolean }, items: SyncStatsInput[], now?: Date): { merged: GameStatsRow[] };
  listScores(gameId: string, limit: number): ScoreRow[];
  deleteScore(gameId: string, scoreId: string): boolean;
  resetLeaderboard(gameId: string): { deleted: number };
}

function nowIso(now = new Date()) { return now.toISOString(); }
function uid(prefix: string) { return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2,8)}`; }

function defaultStats(userId: string, gameId: GameId): GameStatsRow {
  return { userId, gameId, played: 0, wins: 0, bestScore: null, bestTimeMs: null, currentStreak: 0, bestStreak: 0, lastPlayedDate: null, lastWinDate: null, updatedAt: nowIso() };
}

function keyFor(userId: string, gameId: string) { return `${userId}::${gameId}`; }

function weekStartKeyIST(now = new Date()): string {
  // IST week starting Monday (timezone-independent shift).
  const d = new Date(now.getTime() + 330 * 60000);
  const day = d.getUTCDay(); // 0 Sun
  const diff = (day === 0 ? -6 : 1 - day);
  d.setUTCDate(d.getUTCDate() + diff);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`;
}

function inCurrentIstWeek(dateKey: string, now = new Date()): boolean {
  return dateKey >= weekStartKeyIST(now) && dateKey <= getDateKeyIST(now);
}

function cmpLeaderboard(a: LeaderboardEntry, b: LeaderboardEntry, gameId: GameId): number {
  // lower better for word-guess attempts, mini-sudoku time, memory-match time then moves
  // higher better for number-merge, logic-gates, tech-quiz
  switch (gameId) {
    case "word-guess":
      return (a.attempts ?? a.score ?? 99) - (b.attempts ?? b.score ?? 99) || (+new Date(a.createdAt) - +new Date(b.createdAt));
    case "mini-sudoku":
      return (a.timeMs ?? Number.MAX_SAFE_INTEGER) - (b.timeMs ?? Number.MAX_SAFE_INTEGER) || (+new Date(a.createdAt) - +new Date(b.createdAt));
    case "memory-match":
      return (a.timeMs ?? Number.MAX_SAFE_INTEGER) - (b.timeMs ?? Number.MAX_SAFE_INTEGER) || (a.moves ?? Number.MAX_SAFE_INTEGER) - (b.moves ?? Number.MAX_SAFE_INTEGER) || (+new Date(a.createdAt) - +new Date(b.createdAt));
    case "number-merge":
    case "logic-gates":
    case "tech-quiz":
      return (b.score ?? -1) - (a.score ?? -1) || (+new Date(a.createdAt) - +new Date(b.createdAt));
  }
}

function scoreDateKey(row: ScoreRow): string | null {
  return row.dailyDateKey || (row.createdAt ? getDateKeyIST(new Date(row.createdAt)) : null);
}

export class InMemoryGamesRepo implements GamesRepo {
  private configs = new Map<string, GameConfig>();
  private scores: ScoreRow[] = [];
  private stats = new Map<string, GameStatsRow>();
  private leaderboardCache = new Map<string, { at: number; mapped: LeaderboardEntry[] }>();

  constructor() {
    const now = nowIso();
    for (const id of ["word-guess","mini-sudoku","number-merge","memory-match","logic-gates","tech-quiz","logic-grid","word-sprint","number-dash"]) {
      this.configs.set(id, { gameId: id, enabled: ["word-guess","mini-sudoku","number-merge","memory-match","logic-gates","tech-quiz"].includes(id), updatedAt: now });
    }
  }

  private bustLeaderboard(gameId: string) {
    for (const k of this.leaderboardCache.keys()) if (k.startsWith(gameId+"|")) this.leaderboardCache.delete(k);
  }

  getConfig(gameId: string): GameConfig {
    return this.configs.get(gameId) || { gameId, enabled: true, updatedAt: nowIso() };
  }
  listConfigs(): GameConfig[] { return Array.from(this.configs.values()); }
  setConfig(gameId: string, enabled: boolean): GameConfig {
    const next = { gameId, enabled, updatedAt: nowIso() };
    this.configs.set(gameId, next);
    this.bustLeaderboard(gameId);
    return next;
  }

  async submitScore(user: { id: string; name?: string; email?: string; semester?: string; showOnLeaderboard?: boolean }, gameId: string, payload: GameScorePayload, now = new Date()): Promise<{ ok: true; data: SubmitResult } | { ok: false; message: string; status: number }> {
    this.rememberUser(user);
    const config = this.getConfig(gameId);
    if (!config.enabled) return { ok: false, message: "This game is currently disabled.", status: 403 };
    const v = validateScoreSubmission(gameId, payload, now);
    if (!v.ok) return { ok: false, message: v.message, status: v.status ?? 400 };
    const n = v.normalized;
    const gid = n.gameId;

    // Daily once-per-user-per-day (IST)
    if (isDailyGame(gid) && n.dailyDateKey) {
      const existing = this.scores.find((s) => s.userId === user.id && s.gameId === gid && s.dailyDateKey === n.dailyDateKey);
      if (existing) {
        const stats = this.stats.get(keyFor(user.id, gid)) || defaultStats(user.id, gid);
        return { ok: true, data: { score: existing, stats, duplicateDaily: true } };
      }
    }

    const row: ScoreRow = {
      id: uid("gscore"),
      userId: user.id,
      gameId: gid,
      mode: n.mode,
      size: n.size,
      score: n.score,
      timeMs: n.timeMs,
      won: n.won,
      moves: n.moves,
      attempts: n.attempts,
      level: n.level,
      dailyDateKey: n.dailyDateKey,
      createdAt: nowIso(now),
    };
    this.scores.push(row);
    const stats = this.applyScoreToStats(user.id, gid, row, now);
    this.bustLeaderboard(gid);
    return { ok: true, data: { score: row, stats } };
  }

  private applyScoreToStats(userId: string, gameId: GameId, row: ScoreRow, now = new Date()): GameStatsRow {
    const k = keyFor(userId, gameId);
    const cur = this.stats.get(k) || defaultStats(userId, gameId);
    const day = row.dailyDateKey || getDateKeyIST(now);
    const playedToday = cur.lastPlayedDate === day;
    const next: GameStatsRow = { ...cur };
    if (!playedToday) {
      // streak counts play days (daily games) or wins? keep simple: count days played for daily games, wins for others
      if (isDailyGame(gameId)) {
        if (cur.lastPlayedDate && isNextDay(cur.lastPlayedDate, day)) next.currentStreak = cur.currentStreak + 1;
        else if (cur.lastPlayedDate === day) next.currentStreak = cur.currentStreak;
        else next.currentStreak = 1;
      } else {
        // non-daily: streak based on win days
        if (row.won) {
          if (cur.lastWinDate && isNextDay(cur.lastWinDate, day)) next.currentStreak = cur.currentStreak + 1;
          else next.currentStreak = 1;
        } else {
          // loss breaks win-streak for non-daily
          next.currentStreak = 0;
        }
      }
    } else {
      // same day: if a daily duplicate was blocked before this, we won't be here; for non-daily allow multiple plays but don't double-count day streak
      if (!isDailyGame(gameId) && row.won && cur.currentStreak === 0) next.currentStreak = 1;
    }
    next.played = cur.played + 1;
    if (row.won) next.wins = cur.wins + 1;
    next.bestStreak = Math.max(next.bestStreak, next.currentStreak);
    next.lastPlayedDate = day;
    if (row.won) next.lastWinDate = day;

    // bests
    if (isBetterScore(gameId, { score: row.score, timeMs: row.timeMs, attempts: row.attempts, moves: row.moves }, { score: cur.bestScore, timeMs: cur.bestTimeMs, attempts: cur.bestScore, moves: cur.bestScore })) {
      // store the primary metric in bestScore/bestTimeMs depending on game
      if (gameId === "mini-sudoku") next.bestTimeMs = row.timeMs;
      else if (gameId === "memory-match") { next.bestTimeMs = row.timeMs; next.bestScore = row.moves; /* moves in score slot */ }
      else if (gameId === "word-guess") next.bestScore = row.attempts ?? row.score;
      else next.bestScore = row.score;
    } else {
      // still set first values
      if (gameId === "mini-sudoku" && next.bestTimeMs == null) next.bestTimeMs = row.timeMs;
      if (gameId === "memory-match") { if (next.bestTimeMs == null) next.bestTimeMs = row.timeMs; if (next.bestScore == null) next.bestScore = row.moves; }
      if (gameId !== "mini-sudoku" && gameId !== "memory-match" && next.bestScore == null) next.bestScore = row.score ?? row.attempts;
    }
    next.updatedAt = nowIso(now);
    this.stats.set(k, next);
    return next;
  }

  async getLeaderboard(gameId: string, opts: { period: "daily"|"weekly"|"alltime"; limit: number; offset?: number; userId?: string; now?: Date }): Promise<{ ok: true; data: LeaderboardResult } | { ok: false; message: string; status: number }> {
    const gid = gameId as GameId;
    if (!["word-guess","mini-sudoku","number-merge","memory-match","logic-gates","tech-quiz"].includes(gameId)) return { ok: false, message: "Unknown game.", status: 404 };
    const now = opts.now || new Date();
    const today = getDateKeyIST(now);
    const limit = Math.min(50, Math.max(1, Math.floor(opts.limit) || 20));
    const offset = Math.max(0, Math.floor(opts.offset || 0));
    // Cache is keyed by game+period+day (not limit/offset) so one sorted snapshot serves all pages.
    const cacheKey = `${gameId}|${opts.period}|${today}`;
    const cached = this.leaderboardCache.get(cacheKey);
    let mapped: LeaderboardEntry[];

    if (cached && Date.now() - cached.at < 30_000) {
      // Cache stores internal ranked rows; privacy + isMe are applied per caller below.
      mapped = cached.mapped;
    } else {
      let rows = this.scores.filter((s) => s.gameId === gid);
      if (opts.period === "daily") {
        rows = rows.filter((s) => scoreDateKey(s) === today);
      } else if (opts.period === "weekly") {
        rows = rows.filter((s) => {
          const dk = scoreDateKey(s);
          return dk ? inCurrentIstWeek(dk, now) : false;
        });
      }

      // best per user for the period
      const byUser = new Map<string, ScoreRow>();
      for (const row of rows) {
        const prev = byUser.get(row.userId);
        if (!prev || isBetterScore(gid, row, prev)) byUser.set(row.userId, row);
      }

      mapped = Array.from(byUser.values()).map((row) => ({
        rank: 0,
        userId: row.userId,
        name: this.resolveName(row.userId),
        semester: this.resolveSemester(row.userId),
        score: row.score,
        timeMs: row.timeMs,
        moves: row.moves,
        attempts: row.attempts,
        level: row.level,
        dateKey: scoreDateKey(row),
        createdAt: row.createdAt,
      }));
      mapped.sort((a,b) => cmpLeaderboard(a,b,gid));
      mapped.forEach((e, i) => { e.rank = i + 1; });
      this.leaderboardCache.set(cacheKey, { at: Date.now(), mapped });
    }

    const total = mapped.length;
    const entries = mapped.slice(offset, offset + limit).map((e) => this.publicEntry(e, opts.userId));
    const data: LeaderboardResult = {
      entries,
      period: opts.period,
      gameId: gid,
      total,
      offset,
      hasMore: offset + entries.length < total,
      me: opts.userId ? this.findMeFromMapped(mapped, opts.userId) : null,
    };
    return { ok: true, data };
  }

  private findMeFromMapped(mapped: LeaderboardEntry[], userId: string): PublicLeaderboardEntry | null {
    const found = mapped.find((e) => e.userId === userId);
    return found ? this.publicEntry(found, userId) : null;
  }

  // Minimal user cache for leaderboard display (never returned raw).
  private userCache = new Map<string, { name: string; semester?: string; showOnLeaderboard: boolean }>();
  rememberUser(user: { id: string; name?: string; email?: string; semester?: string; showOnLeaderboard?: boolean }) {
    const prev = this.userCache.get(user.id);
    const hasNameSource = !!(user.name?.trim() || user.email?.trim());
    this.userCache.set(user.id, {
      name: hasNameSource ? displayNameForUser({ name: user.name, email: user.email }) : (prev?.name ?? "Anonymous"),
      semester: user.semester || prev?.semester,
      showOnLeaderboard: typeof user.showOnLeaderboard === "boolean" ? user.showOnLeaderboard : (prev?.showOnLeaderboard ?? true),
    });
  }
  private resolveName(userId: string): string {
    const u = this.userCache.get(userId);
    return u ? u.name : "Anonymous";
  }
  private resolveSemester(userId: string): string | undefined {
    const u = this.userCache.get(userId);
    return u?.semester;
  }
  private publicEntry(e: LeaderboardEntry, viewerId?: string): PublicLeaderboardEntry {
    const u = this.userCache.get(e.userId);
    const isMe = !!viewerId && e.userId === viewerId;
    const show = u ? u.showOnLeaderboard : false;
    return {
      rank: e.rank,
      name: show ? e.name : "Anonymous",
      semester: show ? e.semester : undefined,
      score: e.score, timeMs: e.timeMs, moves: e.moves, attempts: e.attempts, level: e.level,
      dateKey: e.dateKey, isMe,
    };
  }

  getMyStats(userId: string): GameStatsRow[] {
    return Array.from(this.stats.values()).filter((s) => s.userId === userId);
  }

  syncMyStats(user: { id: string; name?: string; email?: string; semester?: string; showOnLeaderboard?: boolean }, items: SyncStatsInput[], now = new Date()): { merged: GameStatsRow[] } {
    this.rememberUser(user);
    const todayIst = getDateKeyIST(now);
    const merged: GameStatsRow[] = [];
    for (const item of items) {
      if (!item || typeof item.gameId !== "string") continue;
      const gid = item.gameId as GameId;
      if (!["word-guess","mini-sudoku","number-merge","memory-match","logic-gates","tech-quiz"].includes(gid)) continue;
      const k = keyFor(user.id, gid);
      const cur = this.stats.get(k) || defaultStats(user.id, gid);
      const next: GameStatsRow = { ...cur };
      const candPlayed = sanitizeNonNegInt(item.played, 100_000);
      const candWins = sanitizeNonNegInt(item.wins, Math.max(candPlayed, cur.played, 100_000));
      const candCurStreak = sanitizeNonNegInt(item.currentStreak, 10_000);
      const candBestStreak = sanitizeNonNegInt(item.bestStreak, 10_000);
      next.played = Math.max(cur.played, candPlayed);
      next.wins = Math.min(next.played, Math.max(cur.wins, candWins));
      next.currentStreak = Math.max(cur.currentStreak, candCurStreak);
      next.bestStreak = Math.max(cur.bestStreak, candBestStreak, next.currentStreak);
      // bests (bounded by game plausibility)
      if (gid === "mini-sudoku" || gid === "memory-match") {
        const minTime = gid === "mini-sudoku" ? 15_000 : 3_000;
        const candTime = typeof item.bestTimeMs === "number" && Number.isFinite(item.bestTimeMs) && item.bestTimeMs >= minTime && item.bestTimeMs <= 2 * 60 * 60 * 1000 ? Math.floor(item.bestTimeMs) : null;
        if (candTime != null && (next.bestTimeMs == null || candTime < next.bestTimeMs)) next.bestTimeMs = candTime;
        if (gid === "memory-match") {
          const candMoves = typeof item.bestScore === "number" && Number.isFinite(item.bestScore) && item.bestScore >= 6 && item.bestScore <= 500 ? Math.floor(item.bestScore) : null;
          if (candMoves != null && (next.bestScore == null || candMoves < next.bestScore)) next.bestScore = candMoves;
        }
      } else if (gid === "word-guess") {
        const cand = typeof item.bestScore === "number" && Number.isFinite(item.bestScore) ? Math.floor(item.bestScore) : null;
        if (cand != null && cand >= 1 && cand <= 6 && (next.bestScore == null || cand < next.bestScore)) next.bestScore = cand;
      } else {
        const maxScore = gid === "tech-quiz" ? 10 : gid === "logic-gates" ? 20 : 200_000;
        const cand = typeof item.bestScore === "number" && Number.isFinite(item.bestScore) && item.bestScore >= 0 && item.bestScore <= maxScore ? Math.floor(item.bestScore) : null;
        if (cand != null && (next.bestScore == null || cand > next.bestScore)) next.bestScore = cand;
      }
      // dates (reject malformed or future dates)
      const lp = sanitizeDateKey(item.lastPlayedDate, todayIst);
      const lw = sanitizeDateKey(item.lastWinDate, todayIst);
      if (lp && (!next.lastPlayedDate || lp > next.lastPlayedDate)) next.lastPlayedDate = lp;
      if (lw && (!next.lastWinDate || lw > next.lastWinDate)) next.lastWinDate = lw;
      next.updatedAt = nowIso(now);
      this.stats.set(k, next);
      merged.push(next);
    }
    return { merged };
  }

  listScores(gameId: string, limit: number): ScoreRow[] {
    const max = Math.min(100, Math.max(1, Math.floor(limit) || 50));
    return this.scores.filter((s) => s.gameId === gameId).slice(-max).reverse();
  }

  deleteScore(gameId: string, scoreId: string): boolean {
    const before = this.scores.length;
    this.scores = this.scores.filter((s) => !(s.gameId === gameId && s.id === scoreId));
    const changed = this.scores.length !== before;
    if (changed) this.bustLeaderboard(gameId);
    return changed;
  }

  resetLeaderboard(gameId: string): { deleted: number } {
    const before = this.scores.length;
    this.scores = this.scores.filter((s) => s.gameId !== gameId);
    // also reset stats for that game
    for (const k of Array.from(this.stats.keys())) if (k.endsWith(`::${gameId}`)) this.stats.delete(k);
    this.bustLeaderboard(gameId);
    return { deleted: before - this.scores.length };
  }
}

// singleton
const g = globalThis as unknown as { __iedcGamesRepo?: InMemoryGamesRepo };
export const gamesRepo: InMemoryGamesRepo = g.__iedcGamesRepo || (g.__iedcGamesRepo = new InMemoryGamesRepo());
export function rememberGamesUser(user: { id: string; name?: string; email?: string; semester?: string; showOnLeaderboard?: boolean }) {
  gamesRepo.rememberUser(user);
}
