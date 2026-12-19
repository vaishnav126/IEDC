import { getDateKeyIST } from "../daily";

export type GameId =
  | "word-guess"
  | "mini-sudoku"
  | "number-merge"
  | "memory-match"
  | "logic-gates"
  | "tech-quiz";

export const GAME_IDS: GameId[] = [
  "word-guess",
  "mini-sudoku",
  "number-merge",
  "memory-match",
  "logic-gates",
  "tech-quiz",
];

export type GameScorePayload = {
  score?: number;
  timeMs?: number;
  won?: boolean;
  moves?: number;
  attempts?: number;
  level?: number;
  mode?: string;
  size?: string;
  dailyDateKey?: string; // client-sent; server validates against IST today
  meta?: Record<string, unknown>;
};

export type ScoreValidationOk = {
  ok: true;
  normalized: {
    gameId: GameId;
    score: number | null;
    timeMs: number | null;
    won: boolean | null;
    moves: number | null;
    attempts: number | null;
    level: number | null;
    mode: string | null;
    size: string | null;
    dailyDateKey: string | null;
  };
};

export type ScoreValidationErr = { ok: false; message: string; status?: number };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isFiniteInt(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && Number.isInteger(n);
}

export function isDailyGame(gameId: string): boolean {
  return gameId === "word-guess" || gameId === "mini-sudoku";
}

export function validGameId(id: string): id is GameId {
  return (GAME_IDS as string[]).includes(id);
}

export function normalizeDailyDateKey(input: unknown): string | null {
  if (typeof input !== "string" || !DATE_RE.test(input)) return null;
  return input;
}

/** Validate and normalize a score submission server-side. */
export function validateScoreSubmission(
  gameIdRaw: string,
  body: unknown,
  now = new Date(),
): ScoreValidationOk | ScoreValidationErr {
  if (!validGameId(gameIdRaw)) return { ok: false, message: "Unknown game.", status: 404 };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid JSON body.", status: 400 };
  const b = body as GameScorePayload;

  const score = b.score === undefined ? null : b.score;
  const timeMs = b.timeMs === undefined ? null : b.timeMs;
  const won = b.won === undefined ? null : b.won;
  const moves = b.moves === undefined ? null : b.moves;
  const attempts = b.attempts === undefined ? null : b.attempts;
  const level = b.level === undefined ? null : b.level;
  const mode = b.mode === undefined ? null : b.mode;
  const size = b.size === undefined ? null : b.size;
  const dailyDateKey = normalizeDailyDateKey(b.dailyDateKey);

  if (score !== null && (!isFiniteInt(score) || score < 0)) return { ok: false, message: "score must be a non-negative integer." };
  if (timeMs !== null && (!isFiniteInt(timeMs) || timeMs < 0)) return { ok: false, message: "timeMs must be a non-negative integer." };
  if (won !== null && typeof won !== "boolean") return { ok: false, message: "won must be a boolean." };
  if (moves !== null && (!isFiniteInt(moves) || moves < 0)) return { ok: false, message: "moves must be a non-negative integer." };
  if (attempts !== null && (!isFiniteInt(attempts) || attempts < 1)) return { ok: false, message: "attempts must be a positive integer." };
  if (level !== null && (!isFiniteInt(level) || level < 0)) return { ok: false, message: "level must be a non-negative integer." };
  if (mode !== null && (typeof mode !== "string" || mode.length > 30)) return { ok: false, message: "mode is invalid." };
  if (size !== null && (typeof size !== "string" || size.length > 20)) return { ok: false, message: "size is invalid." };

  const todayIst = getDateKeyIST(now);
  if (isDailyGame(gameIdRaw)) {
    if (!dailyDateKey) return { ok: false, message: "dailyDateKey (YYYY-MM-DD IST) is required for daily games." };
    if (dailyDateKey !== todayIst) {
      if (dailyDateKey > todayIst) return { ok: false, message: "Future dailyDateKey is not allowed.", status: 400 };
      return { ok: false, message: "Daily submission must be for today's IST date.", status: 400 };
    }
  } else if (dailyDateKey) {
    return { ok: false, message: "dailyDateKey is only valid for daily games." };
  }

  switch (gameIdRaw) {
    case "word-guess": {
      if (won === null || attempts === null) return { ok: false, message: "Word Guess requires won and attempts." };
      if (attempts < 1 || attempts > 6) return { ok: false, message: "Word Guess attempts must be between 1 and 6." };
      if (won === false && attempts !== 6) return { ok: false, message: "Lost Word Guess must report 6 attempts." };
      if (score !== null && score !== attempts) return { ok: false, message: "Word Guess score must equal attempts." };
      return ok(gameIdRaw, { score: attempts, timeMs, won, moves: null, attempts, level: null, mode: null, size: null, dailyDateKey });
    }
    case "mini-sudoku": {
      if (won !== true) return { ok: false, message: "Mini Sudoku submissions must be a win." };
      if (timeMs === null) return { ok: false, message: "Mini Sudoku requires timeMs." };
      if (timeMs < 15_000) return { ok: false, message: "Mini Sudoku time is implausibly fast." };
      if (timeMs > 2 * 60 * 60 * 1000) return { ok: false, message: "Mini Sudoku time is too large." };
      return ok(gameIdRaw, { score: null, timeMs, won: true, moves: null, attempts: null, level: null, mode: "daily-6x6", size: "6x6", dailyDateKey });
    }
    case "number-merge": {
      if (score === null) return { ok: false, message: "Number Merge requires score." };
      if (score > 200_000) return { ok: false, message: "Number Merge score is implausibly high." };
      return ok(gameIdRaw, { score, timeMs: null, won: won ?? false, moves: null, attempts: null, level: null, mode: "4x4", size: "4x4", dailyDateKey: null });
    }
    case "memory-match": {
      const allowed = new Set(["easy", "medium", "hard"]);
      const m = (mode || "easy").toLowerCase();
      if (!allowed.has(m)) return { ok: false, message: "Memory Match mode must be easy, medium, or hard." };
      if (won !== true) return { ok: false, message: "Memory Match submission must be a completed win." };
      if (timeMs === null || moves === null) return { ok: false, message: "Memory Match requires timeMs and moves." };
      const minTime = m === "easy" ? 3000 : m === "medium" ? 5000 : 8000;
      const minMoves = m === "easy" ? 6 : m === "medium" ? 8 : 12;
      if (timeMs < minTime) return { ok: false, message: "Memory Match time is implausibly fast." };
      if (timeMs > 60 * 60 * 1000) return { ok: false, message: "Memory Match time is too large." };
      if (moves < minMoves || moves > 500) return { ok: false, message: "Memory Match moves value is out of range." };
      const sz = m === "easy" ? "4x3" : m === "medium" ? "4x4" : "6x4";
      return ok(gameIdRaw, { score: null, timeMs, won: true, moves, attempts: null, level: null, mode: m, size: sz, dailyDateKey: null });
    }
    case "logic-gates": {
      const lv = level ?? score ?? 0;
      if (!isFiniteInt(lv) || lv < 0 || lv > 20) return { ok: false, message: "Logic Gates level/score must be 0-20." };
      return ok(gameIdRaw, { score: lv, timeMs, won: !!won || lv === 20, moves: null, attempts: null, level: lv, mode: "levels", size: null, dailyDateKey: null });
    }
    case "tech-quiz": {
      if (score === null) return { ok: false, message: "Tech Quiz requires score." };
      if (score < 0 || score > 10) return { ok: false, message: "Tech Quiz score must be 0-10." };
      return ok(gameIdRaw, { score, timeMs: null, won: score >= 6, moves: null, attempts: null, level: null, mode: "10q", size: null, dailyDateKey: null });
    }
  }
}

function ok(gameId: GameId, normalized: Omit<ScoreValidationOk["normalized"], "gameId">): ScoreValidationOk {
  return { ok: true, normalized: { ...normalized, gameId } };
}

export function displayNameForUser(user: { name?: string; email?: string }): string {
  const name = (user.name || "").trim();
  if (!name) {
    const email = (user.email || "").trim();
    if (!email) return "Anonymous";
    return email.split("@")[0].slice(0, 16) || "Anonymous";
  }
  const parts = name.split(/\s+/).filter(Boolean);
  const first = parts[0] || "Anonymous";
  const lastInitial = parts.length > 1 ? `${parts[parts.length - 1][0].toUpperCase()}.` : "";
  return lastInitial ? `${first} ${lastInitial}` : first;
}

export function isBetterScore(gameId: GameId, candidate: { score?: number | null; timeMs?: number | null; attempts?: number | null; moves?: number | null }, current: { score?: number | null; timeMs?: number | null; attempts?: number | null; moves?: number | null } | undefined): boolean {
  if (!current) return true;
  switch (gameId) {
    case "word-guess": {
      const a = candidate.attempts ?? candidate.score ?? 99;
      const b = current.attempts ?? current.score ?? 99;
      return a < b;
    }
    case "mini-sudoku": {
      const a = candidate.timeMs ?? Number.MAX_SAFE_INTEGER;
      const b = current.timeMs ?? Number.MAX_SAFE_INTEGER;
      return a < b;
    }
    case "number-merge":
    case "logic-gates":
    case "tech-quiz": {
      const a = candidate.score ?? -1;
      const b = current.score ?? -1;
      return a > b;
    }
    case "memory-match": {
      const at = candidate.timeMs ?? Number.MAX_SAFE_INTEGER;
      const bt = current.timeMs ?? Number.MAX_SAFE_INTEGER;
      if (at !== bt) return at < bt;
      const am = candidate.moves ?? Number.MAX_SAFE_INTEGER;
      const bm = current.moves ?? Number.MAX_SAFE_INTEGER;
      return am < bm;
    }
  }
}
