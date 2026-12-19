import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from './test-utils.mjs';

const sudoku = loadCompiled('lib/games/sudoku.js');
const logic = loadCompiled('config/logic-gates.js');

test('sudoku generator produces a valid solved grid and unique puzzle', () => {
  const daily = sudoku.getDailySudoku('2026-12-19');
  assert.equal(daily.puzzle.length, 36);
  assert.equal(daily.solution.length, 36);
  // solution valid
  assert.equal(sudoku.findConflicts(daily.solution).size, 0);
  // puzzle is subset
  for (let i = 0; i < 36; i++) {
    assert.ok(daily.puzzle[i] === 0 || daily.puzzle[i] === daily.solution[i]);
  }
  // unique
  const count = sudoku.countSolutions(daily.puzzle, 2);
  assert.equal(count, 1);
});

test('sudoku daily puzzle is deterministic for an IST date key', () => {
  const a = sudoku.getDailySudoku('2026-12-19');
  const b = sudoku.getDailySudoku('2026-12-19');
  assert.deepEqual(a.puzzle, b.puzzle);
  assert.deepEqual(a.solution, b.solution);
});

test('logic gates has 20 levels with unique ids', () => {
  assert.equal(logic.LOGIC_LEVELS.length, 20);
  const ids = new Set(logic.LOGIC_LEVELS.map((l) => l.id));
  assert.equal(ids.size, 20);
});

test('logic gate levels are solvable (using the intended gate choice)', () => {
  for (const level of logic.LOGIC_LEVELS) {
    const inputIds = level.inputs.filter((i) => i.fixed === undefined).map((i) => i.id);
    if (level.choice) {
      assert.ok(level.choice.options.includes(level.choice.answer), `Answer not in options: ${level.id}`);
    }
    const choices = level.choice ? [level.choice.answer] : [null];
    let solved = false;
    const total = 1 << inputIds.length;
    for (let mask = 0; mask < total && !solved; mask++) {
      const values = {};
      inputIds.forEach((id, idx) => { values[id] = ((mask >> idx) & 1) ? 1 : 0; });
      for (const choice of choices) {
        const res = logic.evaluateCircuit(level, values, choice || undefined);
        if (res.output === level.target) { solved = true; break; }
      }
    }
    assert.equal(solved, true, `Level not solvable: ${level.id}`);
  }
});
