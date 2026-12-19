import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from './test-utils.mjs';

const daily = loadCompiled('lib/daily.js');

test('IST date key is correct on both sides of the IST midnight boundary', () => {
  // 2026-12-19 00:15 IST = 2026-12-18 18:45 UTC
  assert.equal(daily.getDateKeyIST(new Date('2026-12-18T18:45:00Z')), '2026-12-19');
  // 2026-12-18 23:45 IST = 2026-12-18 18:15 UTC
  assert.equal(daily.getDateKeyIST(new Date('2026-12-18T18:15:00Z')), '2026-12-18');
});

test('previousDateKey and isNextDay handle month/year boundaries', () => {
  assert.equal(daily.previousDateKey('2027-01-01'), '2026-12-31');
  assert.equal(daily.isNextDay('2026-12-31', '2027-01-01'), true);
  assert.equal(daily.isNextDay('2026-12-30', '2027-01-01'), false);
  assert.equal(daily.isNextDay(undefined, '2027-01-01'), false);
});

test('pickDailyIndex is deterministic per salt and date', () => {
  const a = daily.pickDailyIndex('2026-12-19', 46, 'tech-quiz');
  const b = daily.pickDailyIndex('2026-12-19', 46, 'tech-quiz');
  const c = daily.pickDailyIndex('2026-12-20', 46, 'tech-quiz');
  assert.equal(a, b);
  assert.ok(a >= 0 && a < 46);
  assert.notEqual(a, c);
});
