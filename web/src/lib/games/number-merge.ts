/** Pure Number Merge (2048-style) 4x4 grid rules. 0 = empty cell. */

export const NUMBER_MERGE_SIZE = 4;

export type NumberMergeGrid = number[]; // length 16, 0 empty
export type NumberMergeDir = "left" | "right" | "up" | "down";

export function emptyGrid(): NumberMergeGrid {
  return Array(NUMBER_MERGE_SIZE * NUMBER_MERGE_SIZE).fill(0);
}

export function addRandomTile(grid: NumberMergeGrid, rng: () => number = Math.random): NumberMergeGrid {
  const empties = grid.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empties.length === 0) return grid;
  const next = grid.slice();
  const idx = empties[Math.floor(rng() * empties.length)];
  next[idx] = rng() < 0.9 ? 2 : 4;
  return next;
}

export function rotateRight(grid: NumberMergeGrid): NumberMergeGrid {
  const out = emptyGrid();
  for (let r = 0; r < NUMBER_MERGE_SIZE; r++) {
    for (let c = 0; c < NUMBER_MERGE_SIZE; c++) {
      out[c * NUMBER_MERGE_SIZE + (NUMBER_MERGE_SIZE - 1 - r)] = grid[r * NUMBER_MERGE_SIZE + c];
    }
  }
  return out;
}

export function slideLeft(grid: NumberMergeGrid): { grid: NumberMergeGrid; scoreGain: number; moved: boolean } {
  const out = emptyGrid();
  let scoreGain = 0;
  let moved = false;
  for (let r = 0; r < NUMBER_MERGE_SIZE; r++) {
    const row: number[] = [];
    for (let c = 0; c < NUMBER_MERGE_SIZE; c++) {
      const v = grid[r * NUMBER_MERGE_SIZE + c];
      if (v !== 0) row.push(v);
    }
    const merged: number[] = [];
    let i = 0;
    while (i < row.length) {
      if (i + 1 < row.length && row[i] === row[i + 1]) {
        const v = row[i] * 2;
        merged.push(v);
        scoreGain += v;
        i += 2;
      } else {
        merged.push(row[i]);
        i += 1;
      }
    }
    for (let c = 0; c < NUMBER_MERGE_SIZE; c++) {
      const v = merged[c] || 0;
      out[r * NUMBER_MERGE_SIZE + c] = v;
      if (v !== grid[r * NUMBER_MERGE_SIZE + c]) moved = true;
    }
  }
  return { grid: out, scoreGain, moved };
}

export function move(grid: NumberMergeGrid, dir: NumberMergeDir): { grid: NumberMergeGrid; scoreGain: number; moved: boolean } {
  let g = grid.slice();
  const rotations = dir === "left" ? 0 : dir === "up" ? 3 : dir === "right" ? 2 : 1;
  for (let i = 0; i < rotations; i++) g = rotateRight(g);
  const res = slideLeft(g);
  let out = res.grid;
  const back = (4 - rotations) % 4;
  for (let i = 0; i < back; i++) out = rotateRight(out);
  return { grid: out, scoreGain: res.scoreGain, moved: res.moved };
}

export function canMove(grid: NumberMergeGrid): boolean {
  if (grid.some((v) => v === 0)) return true;
  for (let r = 0; r < NUMBER_MERGE_SIZE; r++) {
    for (let c = 0; c < NUMBER_MERGE_SIZE; c++) {
      const v = grid[r * NUMBER_MERGE_SIZE + c];
      if (c + 1 < NUMBER_MERGE_SIZE && grid[r * NUMBER_MERGE_SIZE + c + 1] === v) return true;
      if (r + 1 < NUMBER_MERGE_SIZE && grid[(r + 1) * NUMBER_MERGE_SIZE + c] === v) return true;
    }
  }
  return false;
}

export function hasWon(grid: NumberMergeGrid): boolean {
  return grid.some((v) => v >= 2048);
}

export function maxTile(grid: NumberMergeGrid): number {
  return grid.reduce((a, b) => Math.max(a, b), 0);
}

export function createNewGame(rng: () => number = Math.random): NumberMergeGrid {
  let g = emptyGrid();
  g = addRandomTile(g, rng);
  g = addRandomTile(g, rng);
  return g;
}
