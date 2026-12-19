type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  // Keep memory bounded under sustained traffic from many users.
  if (buckets.size > 500) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }
  const prev = buckets.get(key);
  if (!prev || prev.resetAt <= now) {
    const next = { count: 1, resetAt: now + windowMs };
    buckets.set(key, next);
    return { ok: true, remaining: limit - 1, resetAt: next.resetAt };
  }
  if (prev.count >= limit) return { ok: false, remaining: 0, resetAt: prev.resetAt };
  prev.count += 1;
  return { ok: true, remaining: Math.max(0, limit - prev.count), resetAt: prev.resetAt };
}

export function rateLimitHeaders(info: { remaining: number; resetAt: number; limit: number }): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(info.limit),
    "X-RateLimit-Remaining": String(Math.max(0, info.remaining)),
    "X-RateLimit-Reset": String(Math.ceil(info.resetAt / 1000)),
  };
}
