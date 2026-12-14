// Board state and turn machinery: seeded RNG, initiative order, movement
// ranges over the terraces, and mission objective checks. Rendering and
// input read this state; combat.js mutates hit points.

import { parseTerraces, tileAt, canStep, enterCost, isFlooded } from './terrain.js';
import { makeUnit, resetUnitIds } from './units.js';

// Deterministic mulberry32 so ?seed= replays a battle exactly.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBattle(mission, seed) {
  resetUnitIds();
  const board = parseTerraces(mission.rows);
  // Apply the mission's starting gate states, band by band.
  for (const t of board.tiles) {
    if (t.surf === 'g') t.gateOpen = Boolean(mission.gatesOpen[t.gateBand]);
  }
  const units = [
    ...mission.heroes.map(([kind, x, y]) => makeUnit('hero', kind, x, y)),
    ...mission.enemies.map(([kind, x, y]) => makeUnit('enemy', kind, x, y)),
  ];
  const state = {
    mission, board, units, seed,
    rng: makeRng(seed),
    round: 1, queue: [], activeId: null,
    selectedAbility: 'strike', hover: null, forecast: null,
    log: [], floaters: [], beams: [], splashes: [],
    over: null, heroesLost: 0, startedAt: Date.now(),
    shake: 0, banner: '',
  };
  refreshSoak(state);
  buildInitiative(state);
  pushLog(state, `${mission.title} — ${mission.objective.text}`);
  return state;
}

// Initiative: fastest first; ties go to heroes, then to unit id. The strip
// in the HUD is this queue, so the player always sees who acts next.
export function buildInitiative(state) {
  state.queue = state.units.filter(u => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1))
    .map(u => u.id);
  state.activeId = state.queue[0] ?? null;
  const active = activeUnit(state);
  if (active) { active.moved = false; active.acted = false; }
}

export function unitById(state, id) { return state.units.find(u => u.id === id) || null; }
export function activeUnit(state) { return unitById(state, state.activeId); }
export function unitAt(state, x, y) { return state.units.find(u => u.alive && u.x === x && u.y === y) || null; }
export function heroesAlive(state) { return state.units.filter(u => u.side === 'hero' && u.alive); }
export function enemiesAlive(state) { return state.units.filter(u => u.side === 'enemy' && u.alive); }

// Anyone standing in floodwater is soaked: lightning conducts through
// them and they take +2 from storm attacks.
export function refreshSoak(state) {
  for (const u of state.units) {
    if (u.alive) u.soaked = isFlooded(state.board, tileAt(state.board, u.x, u.y));
  }
}

export function pushLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 30) state.log.pop();
}

export function addFloater(state, x, y, text, color = '#fff3df', big = false) {
  state.floaters.push({ x, y, text, color, big, born: performance.now() });
}

// Dijkstra over terrace steps: returns Map key "x,y" -> {cost, prev} for
// every tile the unit can reach with its movement points. Flooded tiles
// cost 2, climbing two tiers at once is impossible without steps, and
// occupied tiles block both passing and stopping.
export function movementRange(state, unit, budget = null) {
  const points = budget ?? (unit.move + unit.bonusMove);
  const start = tileAt(state.board, unit.x, unit.y);
  const dist = new Map([[`${unit.x},${unit.y}`, { cost: 0, prev: null, x: unit.x, y: unit.y }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curTile = tileAt(state.board, cur.x, cur.y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const tile = tileAt(state.board, nx, ny);
      if (!tile || !canStep(state.board, curTile, tile)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = cur.cost + enterCost(state.board, tile, unit);
      if (cost > points) continue;
      const key = `${nx},${ny}`;
      if (!dist.has(key) || cost < dist.get(key).cost) {
        dist.set(key, { cost, prev: `${cur.x},${cur.y}`, x: nx, y: ny });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  dist.delete(`${unit.x},${unit.y}`);
  return dist;
}

// Reconstruct the step-by-step path to a reachable tile (for path dots).
export function pathTo(range, x, y) {
  const path = [];
  let key = `${x},${y}`;
  while (key && range.has(key)) {
    const node = range.get(key);
    path.unshift({ x: node.x, y: node.y });
    key = node.prev;
  }
  return path;
}

export function manhattan(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }

// Tiles a unit could strike from where it stands, honouring the high
// ground reach bonus (+1 range per tier above the target's band is too
// strong; instead +1 when strictly higher than every... see combat.js:
// forecast applies it per target, the overlay shows the generous case).
export function attackTiles(state, unit, range) {
  const tiles = [];
  const myElev = tileAt(state.board, unit.x, unit.y).elev;
  for (const t of state.board.tiles) {
    const d = manhattan(unit.x, unit.y, t.x, t.y);
    const reach = range + (myElev > t.elev ? 1 : 0);
    if (d >= 1 && d <= reach) tiles.push(t);
  }
  return tiles;
}

// Advance to the next living unit in the queue; wrap into a new round
// (and re-check round-based objectives) when the queue runs out.
export function advanceActivation(state) {
  // A rally bonus lasts for the activation it was granted for, then ends.
  const previous = activeUnit(state);
  if (previous) previous.bonusMove = 0;
  const idx = state.queue.indexOf(state.activeId);
  for (let i = idx + 1; i < state.queue.length; i++) {
    const u = unitById(state, state.queue[i]);
    if (u && u.alive) {
      state.activeId = u.id;
      u.moved = false; u.acted = false;
      return u;
    }
  }
  state.round += 1;
  buildInitiative(state);
  pushLog(state, `— Round ${state.round} —`);
  return activeUnit(state);
}

// Objective evaluation. Returns 'win' | 'lose' | null.
export function checkObjective(state) {
  if (heroesAlive(state).length === 0) return 'lose';
  const obj = state.mission.objective;
  const gates = state.board.tiles.filter(t => t.surf === 'g');
  switch (obj.type) {
    case 'rout':
      return enemiesAlive(state).length === 0 ? 'win' : null;
    case 'boss': {
      const boss = state.units.find(u => u.kind === 'dryking');
      return boss && !boss.alive ? 'win' : null;
    }
    case 'escort': {
      const wulan = state.units.find(u => u.kind === 'lantern');
      if (!wulan.alive) return 'lose';
      return wulan.x >= state.board.width - 1 ? 'win' : null;
    }
    case 'drain':
      return gates.every(g => !g.gateOpen) && enemiesAlive(state).length === 0 ? 'win' : null;
    case 'hold': {
      const closed = gates.filter(g => !g.gateOpen).length;
      if (closed < 2) return 'lose';
      return state.round > obj.rounds ? 'win' : null;
    }
    case 'survive':
      return state.round > obj.rounds ? 'win' : null;
    default:
      return null;
  }
}

// Star rating: finish, finish with everyone standing, finish inside par.
export function starRating(state) {
  let stars = 1;
  if (state.heroesLost === 0) stars += 1;
  if (state.round <= state.mission.par) stars += 1;
  return stars;
}
