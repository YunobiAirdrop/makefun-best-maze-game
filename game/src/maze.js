// Hedge-maze generation and route finding. A maze is a grid of cells;
// 1 is hedge, 0 is path. Braiding knocks extra gaps in the hedges so the
// garden has loops — shortcuts worth taking, and worth remembering.

import { shuffle } from './random.js';

export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function generateMaze(cols, rows, rng, braidChance = 0.16) {
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = shuffle(rng, DIRS)
      .map((d) => ({ x: cur.x + d.x * 2, y: cur.y + d.y * 2, wx: cur.x + d.x, wy: cur.y + d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && grid[c.y][c.x] === 1);
    if (!options.length) { stack.pop(); continue; }
    const next = options[0];
    grid[next.wy][next.wx] = 0;
    grid[next.y][next.x] = 0;
    stack.push({ x: next.x, y: next.y });
  }
  // Braid: open some hedge cells that join two paths, making loops.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== 1) continue;
      const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
      const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
      if ((horizontal || vertical) && rng() < braidChance) grid[y][x] = 0;
    }
  }
  return grid;
}

export function isPath(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === 0;
}

export function pathCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === 0) cells.push({ x, y });
  return cells;
}

// Breadth-first distances from one cell; -1 where the hedge blocks the way.
// `extraCost(x, y)` lets the autopilot (and cautious players' clicks) give
// keeper-haunted cells a wide berth without changing the maze itself.
export function distancesFrom(grid, start, extraCost = null) {
  const rows = grid.length, cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const prev = new Map();
  const queue = [{ x: start.x, y: start.y, d: 0 }];
  dist[start.y][start.x] = 0;
  const seenCost = new Map([[start.y * cols + start.x, 0]]);
  while (queue.length) {
    // Small grids: a linear scan for the cheapest cell is plenty fast.
    let best = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].d < queue[best].d) best = i;
    const cur = queue.splice(best, 1)[0];
    if (cur.d > (seenCost.get(cur.y * cols + cur.x) ?? Infinity)) continue;
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      if (!isPath(grid, nx, ny)) continue;
      const cost = cur.d + 1 + (extraCost ? extraCost(nx, ny) : 0);
      const key = ny * cols + nx;
      if (cost < (seenCost.get(key) ?? Infinity)) {
        seenCost.set(key, cost);
        dist[ny][nx] = cost;
        prev.set(key, cur.y * cols + cur.x);
        queue.push({ x: nx, y: ny, d: cost });
      }
    }
  }
  return { dist, prev, cols };
}

export function routeTo(grid, start, goal, extraCost = null) {
  const { dist, prev, cols } = distancesFrom(grid, start, extraCost);
  if (dist[goal.y][goal.x] < 0) return [];
  const route = [];
  let key = goal.y * cols + goal.x;
  const startKey = start.y * cols + start.x;
  while (key !== startKey) {
    route.push({ x: key % cols, y: Math.floor(key / cols) });
    key = prev.get(key);
    if (key === undefined) return [];
  }
  return route.reverse();
}

export function farthestCell(grid, start, candidates) {
  const { dist } = distancesFrom(grid, start);
  let best = candidates[0], bestD = -1;
  for (const c of candidates) {
    const d = dist[c.y][c.x];
    if (d > bestD) { bestD = d; best = c; }
  }
  return { cell: best, distance: bestD };
}
