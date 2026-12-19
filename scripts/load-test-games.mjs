#!/usr/bin/env node
/**
 * Games feature load test (no external dependencies; uses Node built-in fetch).
 *
 * Simulates N concurrent virtual students (default 200) submitting scores and reading
 * leaderboards/stats against a running server, then prints HTTP status counts, error rate,
 * throughput, and p50/p95/p99 latency per operation.
 *
 * Usage:
 *   node scripts/load-test-games.mjs
 *   BASE_URL=http://127.0.0.1:3000 USERS=200 CONCURRENCY=25 node scripts/load-test-games.mjs
 */

const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const USERS = Math.max(1, Number(process.env.USERS || 200));
const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY || 25));

function getDateKeyIST(date = new Date()) {
  const d = new Date(date.getTime() + 330 * 60000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

function fmtMs(ms) {
  return `${ms.toFixed(1)}ms`;
}

const todayIst = getDateKeyIST();
const stats = {
  submit: { latencies: [], statuses: {}, errors: 0 },
  leaderboard: { latencies: [], statuses: {}, errors: 0 },
  stats: { latencies: [], statuses: {}, errors: 0 },
};

async function timedFetch(bucket, url, init) {
  const start = performance.now();
  try {
    const res = await fetch(url, init);
    // Drain body so sockets are returned cleanly to the pool.
    await res.text().catch(() => {});
    const dt = performance.now() - start;
    bucket.latencies.push(dt);
    bucket.statuses[res.status] = (bucket.statuses[res.status] || 0) + 1;
    if (!res.ok && res.status !== 409 && res.status !== 429) {
      bucket.errors += 1;
    }
    return res.status;
  } catch {
    bucket.latencies.push(performance.now() - start);
    bucket.statuses.NETWORK_ERROR = (bucket.statuses.NETWORK_ERROR || 0) + 1;
    bucket.errors += 1;
    return 0;
  }
}

async function simulateUser(i) {
  const headers = {
    "Content-Type": "application/json",
    "x-iedc-user-id": `load_user_${i}`,
  };
  // Mix of daily & non-daily submissions
  const pick = i % 3;
  const gameId = pick === 0 ? "number-merge" : pick === 1 ? "tech-quiz" : "word-guess";
  const body =
    gameId === "number-merge"
      ? { score: 256 + (i % 20) * 64, won: i % 5 === 0, mode: "4x4", size: "4x4" }
      : gameId === "tech-quiz"
        ? { score: 3 + (i % 8), mode: "10q" }
        : { won: true, attempts: 1 + (i % 6), score: 1 + (i % 6), dailyDateKey: todayIst };

  await timedFetch(stats.submit, `${BASE_URL}/api/games/${gameId}/score`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const period = i % 3 === 0 ? "daily" : i % 3 === 1 ? "weekly" : "alltime";
  await timedFetch(
    stats.leaderboard,
    `${BASE_URL}/api/games/${gameId}/leaderboard?period=${period}&limit=20`,
    { headers },
  );

  await timedFetch(stats.stats, `${BASE_URL}/api/games/stats`, { headers });
}

async function run() {
  console.log(`Load testing ${BASE_URL} with ${USERS} users (concurrency=${CONCURRENCY}, IST date=${todayIst})`);
  const startedAt = performance.now();
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < USERS) {
      const i = nextIdx++;
      await simulateUser(i);
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, USERS) }, () => worker()));
  const elapsedSec = (performance.now() - startedAt) / 1000;
  const totalReqs =
    stats.submit.latencies.length + stats.leaderboard.latencies.length + stats.stats.latencies.length;
  const totalErrors = stats.submit.errors + stats.leaderboard.errors + stats.stats.errors;

  console.log(`\nCompleted ${totalReqs} requests in ${elapsedSec.toFixed(2)}s (${(totalReqs / Math.max(0.001, elapsedSec)).toFixed(1)} req/s)`);
  for (const [name, b] of Object.entries(stats)) {
    console.log(
      `  ${name.padEnd(12)} count=${b.latencies.length} errors=${b.errors} ` +
        `p50=${fmtMs(percentile(b.latencies, 50))} p95=${fmtMs(percentile(b.latencies, 95))} p99=${fmtMs(percentile(b.latencies, 99))} ` +
        `statuses=${JSON.stringify(b.statuses)}`,
    );
  }
  console.log("\nNote: In dev auth scaffold mode, x-iedc-user-id is ignored and all requests share the mock user,");
  console.log("so 429 rate-limit responses are expected when simulating 200 users against the stub auth.");

  if (totalErrors > 0) {
    process.exitCode = 1;
  }
}

run();
