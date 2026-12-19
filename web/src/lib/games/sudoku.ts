/** 6x6 Sudoku (2x3 boxes) generator/solver. Digits 1-6, 0 = empty. */
import { createRng, hashString } from "../daily";

export const SIZE = 6;
export const BOX_R = 2;
export const BOX_C = 3;

export type SudokuGrid = number[]; // length 36

export function cloneGrid(g: SudokuGrid): SudokuGrid { return g.slice(); }

export function isValid(grid: SudokuGrid, index: number, value: number): boolean {
  if (value === 0) return true;
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  for (let c = 0; c < SIZE; c++) {
    if (c !== col && grid[row * SIZE + c] === value) return false;
  }
  for (let r = 0; r < SIZE; r++) {
    if (r !== row && grid[r * SIZE + col] === value) return false;
  }
  const br = Math.floor(row / BOX_R) * BOX_R;
  const bc = Math.floor(col / BOX_C) * BOX_C;
  for (let r = br; r < br + BOX_R; r++) {
    for (let c = bc; c < bc + BOX_C; c++) {
      const i = r * SIZE + c;
      if (i !== index && grid[i] === value) return false;
    }
  }
  return true;
}

export function findConflicts(grid: SudokuGrid): Set<number> {
  const bad = new Set<number>();
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    if (!v) continue;
    const row = Math.floor(i / SIZE);
    const col = i % SIZE;
    for (let c = 0; c < SIZE; c++) {
      const j = row * SIZE + c;
      if (j !== i && grid[j] === v) { bad.add(i); bad.add(j); }
    }
    for (let r = 0; r < SIZE; r++) {
      const j = r * SIZE + col;
      if (j !== i && grid[j] === v) { bad.add(i); bad.add(j); }
    }
    const br = Math.floor(row / BOX_R) * BOX_R;
    const bc = Math.floor(col / BOX_C) * BOX_C;
    for (let r = br; r < br + BOX_R; r++) {
      for (let c = bc; c < bc + BOX_C; c++) {
        const j = r * SIZE + c;
        if (j !== i && grid[j] === v) { bad.add(i); bad.add(j); }
      }
    }
  }
  return bad;
}

function shuffled<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function solveFill(grid: SudokuGrid, rng: () => number): boolean {
  const idx = grid.indexOf(0);
  if (idx === -1) return true;
  const nums = shuffled([1,2,3,4,5,6], rng);
  for (const n of nums) {
    if (isValid(grid, idx, n)) {
      grid[idx] = n;
      if (solveFill(grid, rng)) return true;
      grid[idx] = 0;
    }
  }
  return false;
}

export function generateSolved(rng: () => number): SudokuGrid {
  const grid: SudokuGrid = Array(SIZE * SIZE).fill(0);
  solveFill(grid, rng);
  return grid;
}

export function countSolutions(grid: SudokuGrid, limit = 2): number {
  let count = 0;
  function dfs() {
    if (count >= limit) return;
    const idx = grid.indexOf(0);
    if (idx === -1) { count++; return; }
    for (let n = 1; n <= 6; n++) {
      if (isValid(grid, idx, n)) {
        grid[idx] = n;
        dfs();
        grid[idx] = 0;
        if (count >= limit) return;
      }
    }
  }
  dfs();
  return count;
}

export type SudokuPuzzle = { puzzle: SudokuGrid; solution: SudokuGrid };

export function generatePuzzle(seed: number, clues = 18): SudokuPuzzle {
  const rng = createRng(seed);
  const solution = generateSolved(rng);
  const puzzle = solution.slice();
  // remove cells while preserving unique solution
  const positions = shuffled(Array.from({ length: SIZE * SIZE }, (_, i) => i), rng);
  let removed = 0;
  const targetRemove = SIZE * SIZE - clues;
  for (const pos of positions) {
    if (removed >= targetRemove) break;
    const backup = puzzle[pos];
    puzzle[pos] = 0;
    const copy = puzzle.slice();
    const solutions = countSolutions(copy, 2);
    if (solutions !== 1) {
      puzzle[pos] = backup; // revert
    } else {
      removed++;
    }
  }
  return { puzzle, solution };
}

export function getDailySudoku(dateKey: string): SudokuPuzzle {
  // Use a hash of dateKey as seed. Clues=18 gives medium 6x6.
  const seed = hashString(`sudoku:${dateKey}`);
  return generatePuzzle(seed, 18);
}

export function isSolved(grid: SudokuGrid, solution: SudokuGrid): boolean {
  for (let i = 0; i < SIZE * SIZE; i++) if (grid[i] !== solution[i]) return false;
  return true;
}
