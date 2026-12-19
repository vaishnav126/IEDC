import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from './test-utils.mjs';

const rules = loadCompiled('lib/games/rules.js');
const { validateScoreSubmission, displayNameForUser, isBetterScore } = rules;

test('word guess accepts valid daily win', () => {
  const r = validateScoreSubmission('word-guess', { won: true, attempts: 3, score: 3, dailyDateKey: '2026-12-19' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(r.ok, true);
  assert.equal(r.normalized.attempts, 3);
});

test('word guess rejects wrong attempts for loss', () => {
  const r = validateScoreSubmission('word-guess', { won: false, attempts: 5, score: 5, dailyDateKey: '2026-12-19' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(r.ok, false);
});

test('word guess rejects future date', () => {
  const r = validateScoreSubmission('word-guess', { won: true, attempts: 2, score: 2, dailyDateKey: '2026-12-20' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(r.ok, false);
});

test('daily submission requires today IST key', () => {
  const r = validateScoreSubmission('mini-sudoku', { won: true, timeMs: 45000, dailyDateKey: '2026-12-18' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(r.ok, false);
});

test('non-daily games reject dailyDateKey', () => {
  const r = validateScoreSubmission('number-merge', { score: 2048, dailyDateKey: '2026-12-19' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(r.ok, false);
});

test('mini sudoku rejects implausibly fast time', () => {
  const r = validateScoreSubmission('mini-sudoku', { won: true, timeMs: 1000, dailyDateKey: '2026-12-19' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(r.ok, false);
});

test('number merge accepts valid score and rejects huge score', () => {
  const ok = validateScoreSubmission('number-merge', { score: 2048, won: true }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(ok.ok, true);
  const bad = validateScoreSubmission('number-merge', { score: 9999999, won: true }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(bad.ok, false);
});

test('memory match validates mode/moves/time', () => {
  const ok = validateScoreSubmission('memory-match', { won: true, timeMs: 30000, moves: 12, mode: 'easy' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(ok.ok, true);
  const bad = validateScoreSubmission('memory-match', { won: true, timeMs: 100, moves: 2, mode: 'easy' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(bad.ok, false);
  const badMode = validateScoreSubmission('memory-match', { won: true, timeMs: 30000, moves: 12, mode: 'expert' }, new Date('2026-12-19T12:00:00+05:30'));
  assert.equal(badMode.ok, false);
});

test('tech quiz score bounds', () => {
  assert.equal(validateScoreSubmission('tech-quiz', { score: 10 }, new Date()).ok, true);
  assert.equal(validateScoreSubmission('tech-quiz', { score: 11 }, new Date()).ok, false);
});

test('logic gates level bounds', () => {
  assert.equal(validateScoreSubmission('logic-gates', { score: 20, level: 20, won: true }, new Date()).ok, true);
  assert.equal(validateScoreSubmission('logic-gates', { score: 21, level: 21, won: true }, new Date()).ok, false);
});

test('unknown game is rejected', () => {
  const r = validateScoreSubmission('not-a-game', { score: 1 }, new Date());
  assert.equal(r.ok, false);
});

test('displayNameForUser uses first name + last initial', () => {
  assert.equal(displayNameForUser({ name: 'Vaishnav M', email: 'v@x.com' }), 'Vaishnav M.');
  assert.equal(displayNameForUser({ name: 'Vaishnav', email: 'v@x.com' }), 'Vaishnav');
  assert.equal(displayNameForUser({ name: '', email: 'student@college.edu' }), 'student');
});

test('isBetterScore compares by game', () => {
  assert.equal(isBetterScore('word-guess', { attempts: 3 }, { attempts: 5 }), true);
  assert.equal(isBetterScore('mini-sudoku', { timeMs: 30000 }, { timeMs: 40000 }), true);
  assert.equal(isBetterScore('number-merge', { score: 4096 }, { score: 2048 }), true);
  assert.equal(isBetterScore('memory-match', { timeMs: 30000, moves: 10 }, { timeMs: 30000, moves: 12 }), true);
  assert.equal(isBetterScore('memory-match', { timeMs: 30000, moves: 14 }, { timeMs: 30000, moves: 12 }), false);
});
