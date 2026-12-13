// board.js — grid geometry: movement reach, paths, line of sight and range rings.
import { terrainAt, tileCharAt } from './terrain.js';

export const BOARD_W = 14;
export const BOARD_H = 10;
export const TILE_PX = 64;

export function inBoard(x, y) { return x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H; }
export function tileKey(x, y) { return `${x},${y}`; }
export function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Occupied tiles block passing through enemies and
// cannot be stopped on; allies may be passed through but not shared.
export function reachableTiles(state, unit, budgetOverride) {
  const budget = budgetOverride === undefined ? unit.move : budgetOverride;
  const best = new Map();
  const cameFrom = new Map();
  const startKey = tileKey(unit.x, unit.y);
  best.set(startKey, 0);
  // Dial's algorithm: edge costs are 1 or 2 and budgets are tiny, so cost
  // buckets beat re-sorting a frontier on every pop.
  const buckets = Array.from({ length: budget + 1 }, () => []);
  buckets[0].push({ x: unit.x, y: unit.y, cost: 0 });
  for (let bucketCost = 0; bucketCost <= budget; bucketCost++) {
    while (buckets[bucketCost].length) {
      const node = buckets[bucketCost].pop();
      if (node.cost > (best.get(tileKey(node.x, node.y)) ?? Infinity)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = node.x + dx; const ny = node.y + dy;
        if (!inBoard(nx, ny)) continue;
        const terrain = terrainAt(state.grid, nx, ny);
        if (!terrain || !terrain.passable) continue;
        const occupant = unitAt(state.units, nx, ny);
        if (occupant && occupant.side !== unit.side) continue;
        const cost = node.cost + terrain.moveCost;
        if (cost > budget) continue;
        const key = tileKey(nx, ny);
        if (cost < (best.get(key) ?? Infinity)) {
          best.set(key, cost);
          cameFrom.set(key, tileKey(node.x, node.y));
          buckets[cost].push({ x: nx, y: ny, cost });
        }
      }
    }
  }
  const tiles = [];
  for (const [key, cost] of best) {
    const [x, y] = key.split(',').map(Number);
    if (unitAt(state.units, x, y) && !(x === unit.x && y === unit.y)) continue;
    tiles.push({ x, y, cost });
  }
  return { tiles, cameFrom, costOf: (x, y) => best.get(tileKey(x, y)) };
}

export function pathTo(reach, unit, tx, ty) {
  const path = [];
  let key = tileKey(tx, ty);
  const startKey = tileKey(unit.x, unit.y);
  let guard = 0;
  while (key && key !== startKey && guard < 64) {
    const [x, y] = key.split(',').map(Number);
    path.unshift({ x, y });
    key = reach.cameFrom.get(key);
    guard += 1;
  }
  return path;
}

// Bresenham sight line; warehouses and gear housings block, units never do.
export function hasLineOfSight(grid, from, to) {
  let x = from.x; let y = from.y;
  const dx = Math.abs(to.x - from.x); const dy = Math.abs(to.y - from.y);
  const stepX = from.x < to.x ? 1 : -1; const stepY = from.y < to.y ? 1 : -1;
  let err = dx - dy; let guard = 0;
  while (!(x === to.x && y === to.y) && guard < 64) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += stepX; }
    if (e2 < dx) { err += dx; y += stepY; }
    guard += 1;
    if (x === to.x && y === to.y) break;
    const terrain = terrainAt(grid, x, y);
    if (terrain && terrain.blocksSight) return false;
  }
  return true;
}

export function effectiveRange(state, unit) {
  const terrain = terrainAt(state.grid, unit.x, unit.y);
  return unit.range + (terrain && terrain.high ? 1 : 0);
}

export function attackTilesFrom(state, unit, fromX, fromY) {
  const range = unit.range + (terrainAt(state.grid, fromX, fromY)?.high ? 1 : 0);
  const tiles = [];
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const dist = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (dist === 0 || dist > range) continue;
      if (unit.range > 1 && !hasLineOfSight(state.grid, { x: fromX, y: fromY }, { x, y })) continue;
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canAttack(state, attacker, target) {
  if (!attacker.alive || !target.alive || attacker.range === 0) return false;
  const dist = manhattan(attacker, target);
  if (dist > effectiveRange(state, attacker)) return false;
  if (attacker.range > 1 && !hasLineOfSight(state.grid, attacker, target)) return false;
  return true;
}

export function sluiceTiles(grid) {
  const tiles = [];
  grid.forEach((row, y) => {
    [...row].forEach((ch, x) => { if (ch === 'S') tiles.push({ x, y }); });
  });
  return tiles;
}

export function neighbours(x, y) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    .filter((p) => inBoard(p.x, p.y));
}

export function isBlockedFor(state, x, y) {
  if (!inBoard(x, y)) return true;
  const terrain = terrainAt(state.grid, x, y);
  if (!terrain || !terrain.passable) return true;
  return Boolean(unitAt(state.units, x, y));
}

export { tileCharAt };
