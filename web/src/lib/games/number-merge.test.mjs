import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from './test-utils.mjs';

const nm = loadCompiled('lib/games/number-merge.js');

test('slideLeft merges pairs once per move and computes scoreGain', () => {
  const grid = [
    2, 2, 2, 2,
    2, 2, 4, 0,
    0, 4, 0, 4,
    2, 4, 8, 16,
  ];
  const res = nm.move(grid, 'left');
  assert.equal(res.moved, true);
  assert.deepEqual(res.grid, [
    4, 4, 0, 0,
    4, 4, 0, 0,
    8, 0, 0, 0,
    2, 4, 8, 16,
  ]);
  assert.equal(res.scoreGain, 4 + 4 + 4 + 8);
});

test('move works in right, up, and down directions', () => {
  const base = [
    2, 0, 0, 2,
    2, 0, 0, 0,
    0, 0, 0, 4,
    0, 0, 0, 4,
  ];

  const right = nm.move(base, 'right');
  assert.equal(right.moved, true);
  assert.deepEqual(right.grid.slice(0, 4), [0, 0, 0, 4]);
  assert.deepEqual(right.grid.slice(4, 8), [0, 0, 0, 2]);
  assert.equal(right.scoreGain, 4);

  const up = nm.move(base, 'up');
  assert.equal(up.moved, true);
  assert.equal(up.grid[0], 4);
  assert.equal(up.grid[3], 2);
  assert.equal(up.grid[7], 8);
  assert.equal(up.scoreGain, 12);

  const down = nm.move(base, 'down');
  assert.equal(down.moved, true);
  assert.equal(down.grid[12], 4);
  assert.equal(down.grid[11], 2);
  assert.equal(down.grid[15], 8);
  assert.equal(down.scoreGain, 12);
});

test('blocked move reports moved=false and leaves grid unchanged', () => {
  const grid = [
    2, 4, 8, 16,
    0, 0, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0,
  ];
  const left = nm.move(grid, 'left');
  assert.equal(left.moved, false);
  assert.equal(left.scoreGain, 0);
  assert.deepEqual(left.grid, grid);

  const up = nm.move(grid, 'up');
  assert.equal(up.moved, false);
  assert.deepEqual(up.grid, grid);
});

test('canMove detects full locked board vs mergeable board', () => {
  const locked = [
    2, 4, 2, 4,
    4, 2, 4, 2,
    2, 4, 2, 4,
    4, 2, 4, 2,
  ];
  assert.equal(nm.canMove(locked), false);

  const mergeable = [...locked];
  mergeable[15] = 4;
  assert.equal(nm.canMove(mergeable), true);

  const withEmpty = [...locked];
  withEmpty[0] = 0;
  assert.equal(nm.canMove(withEmpty), true);
});

test('hasWon and maxTile reflect 2048 threshold', () => {
  const notYet = nm.emptyGrid();
  notYet[0] = 1024;
  assert.equal(nm.hasWon(notYet), false);
  assert.equal(nm.maxTile(notYet), 1024);

  const winGrid = [...notYet];
  winGrid[5] = 2048;
  assert.equal(nm.hasWon(winGrid), true);
  assert.equal(nm.maxTile(winGrid), 2048);
});

test('createNewGame spawns exactly two 2-or-4 tiles', () => {
  let i = 0;
  const seq = [0.1, 0.2, 0.5, 0.95];
  const g = nm.createNewGame(() => seq[i++ % seq.length]);
  const nonZero = g.filter((v) => v > 0);
  assert.equal(nonZero.length, 2);
  assert.ok(nonZero.every((v) => v === 2 || v === 4));
});
