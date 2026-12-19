/** Daily helpers (IST). Used by daily games so everyone gets the same puzzle per day. */

export const IST_OFFSET_MINUTES = 330; // UTC+5:30

export function getISTDate(date: Date = new Date()): Date {
  // Shift UTC epoch by +5:30 so UTC components read as IST wall-clock.
  // Do not include the host timezone offset; this must be timezone-independent.
  return new Date(date.getTime() + IST_OFFSET_MINUTES * 60000);
}

export function getDateKeyIST(date: Date = new Date()): string {
  const d = getISTDate(date);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`; // YYYY-MM-DD in IST
}

export function previousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function isNextDay(previous: string | undefined, current: string): boolean {
  if (!previous) return false;
  return previousDateKey(current) === previous;
}

/** Simple deterministic string hash (FNV-1a 32-bit). */
export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Mulberry32 seeded PRNG. Returns float in [0, 1). */
export function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return function rng() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededInt(rng: () => number, maxExclusive: number): number {
  return Math.floor(rng() * maxExclusive);
}

export function pickDailyIndex(dateKey: string, length: number, salt = ""): number {
  if (length <= 0) return 0;
  return hashString(`${salt}:${dateKey}`) % length;
}

export function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
