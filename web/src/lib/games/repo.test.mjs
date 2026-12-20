import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from './test-utils.mjs';

const { InMemoryGamesRepo } = loadCompiled('lib/repos/games.js');

const NOW = new Date('2026-12-19T12:00:00+05:30');

test('config lists only the six V1 games, all enabled by default', () => {
  const repo = new InMemoryGamesRepo();
  assert.deepEqual(
    repo.listConfigs().map((c) => c.gameId),
    ['word-guess', 'mini-sudoku', 'number-merge', 'memory-match', 'logic-gates', 'tech-quiz'],
  );
  assert.equal(repo.listConfigs().every((c) => c.enabled), true);
});

test('daily scores are accepted once per user per IST day', async () => {
  const repo = new InMemoryGamesRepo();
  const user = { id: 'u1', name: 'Alice Kumar', email: 'alice@example.com', semester: 'S6', showOnLeaderboard: true };

  const first = await repo.submitScore(user, 'word-guess', { won: true, attempts: 3, score: 3, dailyDateKey: '2026-12-19' }, NOW);
  assert.equal(first.ok, true);
  assert.equal(first.data.duplicateDaily, undefined);

  const duplicate = await repo.submitScore(user, 'word-guess', { won: true, attempts: 1, score: 1, dailyDateKey: '2026-12-19' }, NOW);
  assert.equal(duplicate.ok, true);
  assert.equal(duplicate.data.duplicateDaily, true);
  assert.equal(duplicate.data.score.attempts, 3);

  const stats = repo.getMyStats('u1');
  assert.equal(stats.length, 1);
  assert.equal(stats[0].played, 1);
  assert.equal(stats[0].bestScore, 3);
});

test('disabled games reject submissions', async () => {
  const repo = new InMemoryGamesRepo();
  repo.setConfig('logic-gates', false);
  const r = await repo.submitScore(
    { id: 'u1', name: 'Alice Kumar', email: 'alice@example.com' },
    'logic-gates',
    { score: 5, level: 5, won: false },
    NOW,
  );
  assert.equal(r.ok, false);
  assert.equal(r.status, 403);
});

test('leaderboard returns privacy-safe entries and personalizes isMe per caller (cache-safe)', async () => {
  const repo = new InMemoryGamesRepo();
  const alice = { id: 'u1', name: 'Alice Kumar', email: 'alice@example.com', semester: 'S6', showOnLeaderboard: true };
  const bob = { id: 'u2', name: 'Bob Nair', email: 'bob@example.com', semester: 'S4', showOnLeaderboard: false };

  assert.equal((await repo.submitScore(alice, 'number-merge', { score: 100 }, NOW)).ok, true);
  assert.equal((await repo.submitScore(bob, 'number-merge', { score: 200 }, NOW)).ok, true);

  const forBob = await repo.getLeaderboard('number-merge', { period: 'alltime', limit: 10, userId: 'u2', now: NOW });
  assert.equal(forBob.ok, true);
  assert.deepEqual(forBob.data.entries.map((e) => e.name), ['Anonymous', 'Alice K.']);
  assert.equal(forBob.data.entries[0].isMe, true);
  assert.equal(forBob.data.entries[0].semester, undefined);
  assert.equal(forBob.data.entries[1].isMe, false);
  assert.equal(forBob.data.entries[1].semester, 'S6');
  assert.equal('userId' in forBob.data.entries[0], false);
  assert.equal('createdAt' in forBob.data.entries[0], false);
  assert.equal(forBob.data.me.rank, 1);
  assert.equal(forBob.data.me.name, 'Anonymous');

  // Same cache entry, different viewer: must not leak Bob's isMe flag to Alice.
  const forAlice = await repo.getLeaderboard('number-merge', { period: 'alltime', limit: 10, userId: 'u1', now: NOW });
  assert.equal(forAlice.ok, true);
  assert.equal(forAlice.data.entries[0].name, 'Anonymous');
  assert.equal(forAlice.data.entries[0].isMe, false);
  assert.equal(forAlice.data.entries[1].name, 'Alice K.');
  assert.equal(forAlice.data.entries[1].isMe, true);
  assert.equal(forAlice.data.me.rank, 2);
});

test('leaderboard keeps best score per user and supports me outside top limit', async () => {
  const repo = new InMemoryGamesRepo();
  const u1 = { id: 'u1', name: 'Alice Kumar', email: 'alice@example.com', semester: 'S6' };
  const u2 = { id: 'u2', name: 'Bob Nair', email: 'bob@example.com', semester: 'S4' };
  await repo.submitScore(u1, 'tech-quiz', { score: 4 }, NOW);
  await repo.submitScore(u1, 'tech-quiz', { score: 9 }, NOW);
  await repo.submitScore(u2, 'tech-quiz', { score: 10 }, NOW);

  const topOne = await repo.getLeaderboard('tech-quiz', { period: 'alltime', limit: 1, userId: 'u1', now: NOW });
  assert.equal(topOne.ok, true);
  assert.equal(topOne.data.entries.length, 1);
  assert.equal(topOne.data.entries[0].name, 'Bob N.');
  assert.equal(topOne.data.entries[0].score, 10);
  assert.equal(topOne.data.me.rank, 2);
  assert.equal(topOne.data.me.score, 9);
});

test('memory match best stores fastest time and fewest moves', async () => {
  const repo = new InMemoryGamesRepo();
  const user = { id: 'u1', name: 'Alice Kumar', email: 'alice@example.com' };
  await repo.submitScore(user, 'memory-match', { won: true, timeMs: 30000, moves: 20, mode: 'easy' }, NOW);
  await repo.submitScore(user, 'memory-match', { won: true, timeMs: 30000, moves: 12, mode: 'easy' }, NOW);
  const stats = repo.getMyStats('u1')[0];
  assert.equal(stats.bestTimeMs, 30000);
  assert.equal(stats.bestScore, 12);
});

test('admin score listing, deletion and leaderboard reset work', async () => {
  const repo = new InMemoryGamesRepo();
  const user = { id: 'u1', name: 'Alice Kumar', email: 'alice@example.com' };
  await repo.submitScore(user, 'number-merge', { score: 512 }, NOW);
  await repo.submitScore(user, 'number-merge', { score: 1024 }, NOW);
  await repo.submitScore(user, 'tech-quiz', { score: 8 }, NOW);

  const rows = repo.listScores('number-merge', 50);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].score, 1024);

  assert.equal(repo.deleteScore('number-merge', rows[0].id), true);
  assert.equal(repo.deleteScore('number-merge', rows[0].id), false);
  assert.equal(repo.listScores('number-merge', 50).length, 1);

  const reset = repo.resetLeaderboard('number-merge');
  assert.equal(reset.deleted, 1);
  assert.equal(repo.listScores('number-merge', 50).length, 0);
  assert.equal(repo.getMyStats('u1').some((s) => s.gameId === 'number-merge'), false);
  assert.equal(repo.getMyStats('u1').some((s) => s.gameId === 'tech-quiz'), true);
});

test('sync merges local stats by max/best values', () => {
  const repo = new InMemoryGamesRepo();
  const user = { id: 'u1', name: 'Alice Kumar', email: 'alice@example.com', semester: 'S6' };
  const first = repo.syncMyStats(user, [{
    gameId: 'tech-quiz', played: 5, wins: 2, bestScore: 8,
    currentStreak: 2, bestStreak: 3, lastPlayedDate: '2026-12-18', lastWinDate: '2026-12-18',
  }], NOW);
  assert.equal(first.merged.length, 1);
  assert.equal(first.merged[0].played, 5);

  const second = repo.syncMyStats(user, [{
    gameId: 'tech-quiz', played: 3, wins: 4, bestScore: 6,
    currentStreak: 1, bestStreak: 5, lastPlayedDate: '2026-12-17', lastWinDate: '2026-12-19',
  }], NOW);
  const row = second.merged[0];
  assert.equal(row.played, 5);
  assert.equal(row.wins, 4);
  assert.equal(row.bestScore, 8);
  assert.equal(row.currentStreak, 2);
  assert.equal(row.bestStreak, 5);
  assert.equal(row.lastPlayedDate, '2026-12-18');
  assert.equal(row.lastWinDate, '2026-12-19');
});

test('leaderboard supports offset pagination and tie-breaking by earlier submission', async () => {
  const repo = new InMemoryGamesRepo();
  const t1 = new Date('2026-12-19T10:00:00+05:30');
  const t2 = new Date('2026-12-19T10:05:00+05:30');
  const t3 = new Date('2026-12-19T10:10:00+05:30');
  await repo.submitScore({ id: 'u1', name: 'Alice A', semester: 'S6' }, 'tech-quiz', { score: 8 }, t1);
  await repo.submitScore({ id: 'u2', name: 'Bob B', semester: 'S4' }, 'tech-quiz', { score: 8 }, t2);
  await repo.submitScore({ id: 'u3', name: 'Cara C', semester: 'S2' }, 'tech-quiz', { score: 6 }, t3);

  const page1 = await repo.getLeaderboard('tech-quiz', { period: 'alltime', limit: 2, offset: 0, userId: 'u3', now: t3 });
  assert.equal(page1.ok, true);
  assert.equal(page1.data.total, 3);
  assert.equal(page1.data.offset, 0);
  assert.equal(page1.data.hasMore, true);
  assert.deepEqual(page1.data.entries.map((e) => e.name), ['Alice A.', 'Bob B.']);
  assert.equal(page1.data.me.rank, 3);

  const page2 = await repo.getLeaderboard('tech-quiz', { period: 'alltime', limit: 2, offset: 2, userId: 'u1', now: t3 });
  assert.equal(page2.ok, true);
  assert.equal(page2.data.total, 3);
  assert.equal(page2.data.offset, 2);
  assert.equal(page2.data.hasMore, false);
  assert.deepEqual(page2.data.entries.map((e) => e.name), ['Cara C.']);
  assert.equal(page2.data.me.rank, 1);
});

test('sync sanitizes implausible numbers and ignores future dates', () => {
  const repo = new InMemoryGamesRepo();
  const user = { id: 'u9', name: 'Dev User', email: 'dev@example.com' };
  const res = repo.syncMyStats(user, [{
    gameId: 'tech-quiz',
    played: 3,
    wins: 99,
    bestScore: 500,
    currentStreak: -5,
    bestStreak: 2,
    lastPlayedDate: '2099-01-01',
    lastWinDate: '2026-12-18',
  }], NOW);
  const row = res.merged[0];
  assert.equal(row.played, 3);
  assert.equal(row.wins, 3);
  assert.equal(row.bestScore, null);
  assert.equal(row.currentStreak, 0);
  assert.equal(row.bestStreak, 2);
  assert.equal(row.lastPlayedDate, null);
  assert.equal(row.lastWinDate, '2026-12-18');
});
