// Tactics rules: movement paths, line of sight, combat forecasts and damage.
// Pure functions over game state — the AI and the UI share these exact numbers,
// so the forecast panel never lies about what will happen.

import { COLS, ROWS, TERRAIN, ABILITIES } from './data.js';
import { unitAt } from './state.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (game, x, y) => TERRAIN[game.grid[y][x]] || TERRAIN['.'];
export const tileChar = (game, x, y) => game.grid[y][x];

// Dijkstra over terrain costs. Enemies block passage; allies can be passed
// through but not stopped on. Returns Map key -> {x, y, cost, path}.
export function reachableTiles(game, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(game, x, y);
      if (t.blocks) continue;
      const occupant = unitAt(game, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(k, node);
      frontier.push(node);
    }
  }
  // Cannot end on another unit's tile.
  for (const [k, node] of [...best]) {
    const occupant = unitAt(game, node.x, node.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// Bresenham line; ruin walls block sight, groves and units do not.
export function hasLineOfSight(game, a, b) {
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x0 === b.x && y0 === b.y) return true;
    if (!(x0 === a.x && y0 === a.y) && terrainAt(game, x0, y0).blocks) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
  return true;
}

export function inRangeBand(unit, target, band = unit.range) {
  const d = manhattan(unit, target);
  return d >= band[0] && d <= band[1];
}

export function canAttack(game, attacker, target) {
  return target.alive && target.side !== attacker.side
    && inRangeBand(attacker, target)
    && hasLineOfSight(game, attacker, target);
}

// Every modifier that shapes a shot, named so the forecast can explain itself
// and the log can say exactly why a shot missed.
export function forecast(game, attacker, target, opts = {}) {
  const reasons = [];
  let hit = attacker.hit;
  reasons.push({ label: `${attacker.title} base aim`, delta: attacker.hit, base: true });

  const atkTile = terrainAt(game, attacker.x, attacker.y);
  const defTile = terrainAt(game, target.x, target.y);
  if (atkTile.high && !defTile.high) { hit += 10; reasons.push({ label: 'High ledge', delta: +10 }); }
  if (defTile.high && !atkTile.high) { hit -= 10; reasons.push({ label: 'Target holds the ledge', delta: -10 }); }
  if (defTile.cover) { hit -= defTile.cover; reasons.push({ label: 'Grove cover', delta: -defTile.cover }); }
  if (atkTile.wet) { hit -= 10; reasons.push({ label: 'Firing from the shallows', delta: -10 }); }
  if (target.marked > 0) { hit += 15; reasons.push({ label: 'Marked by the archer', delta: +15 }); }

  const flankers = game.units.filter((u) =>
    u.alive && u.side === attacker.side && u.id !== attacker.id && manhattan(u, target) === 1);
  if (flankers.length) { hit += 10; reasons.push({ label: `Flanked by ${flankers[0].name}`, delta: +10 }); }

  const dist = manhattan(attacker, target);
  if (attacker.range[1] >= 4 && dist > 4) {
    const fall = (dist - 4) * 5;
    hit -= fall; reasons.push({ label: 'Long shot', delta: -fall });
  }
  if (opts.counter) { hit -= 15; reasons.push({ label: 'Counterattack', delta: -15 }); }

  hit = Math.max(15, Math.min(95, hit));

  let dmg = attacker.dmg;
  if (target.marked > 0) dmg += 2;
  if (atkTile.high && !defTile.high) dmg += 1;
  if (attacker.cls === 'skitter' && attacker.movedTiles >= 4) dmg += 3;
  if (opts.counter) dmg = Math.ceil(dmg * 0.6);
  const dmgMin = Math.max(1, dmg - target.armor);
  const dmgMax = Math.max(1, dmg + 2 - target.armor);
  const crit = target.marked > 0 ? 25 : 10;

  // Will the defender strike back?
  let counter = null;
  if (!opts.counter && target.alive && canAttack(game, target, attacker)) {
    counter = forecast(game, target, attacker, { counter: true });
  }
  return {
    hit, dmgMin, dmgMax, crit, reasons, counter,
    expected: (hit / 100) * ((dmgMin + dmgMax) / 2) * (1 + crit / 200),
    lethal: dmgMin >= target.hp + target.shield,
  };
}

// Apply damage through shield first. Returns what actually landed.
export function dealDamage(game, target, amount, source = 'hit') {
  let left = amount;
  const soaked = Math.min(target.shield, left);
  target.shield -= soaked; left -= soaked;
  target.hp -= left;
  target.flash = 1;
  if (target.hp <= 0) { target.hp = 0; target.alive = false; }
  return { soaked, hpLost: left, died: !target.alive, source };
}

// Resolve one attack roll. The returned report feeds animation + log, and
// names the biggest reason a miss happened.
export function resolveAttack(game, attacker, target, opts = {}) {
  const fc = forecast(game, attacker, target, opts);
  const roll = 1 + Math.floor(game.rng() * 100);
  const hitLanded = roll <= fc.hit;
  const report = { attacker, target, forecast: fc, roll, hitLanded, crit: false, damage: 0, died: false, counter: null };
  if (hitLanded) {
    report.crit = game.rng() * 100 < fc.crit;
    let dmg = fc.dmgMin + Math.floor(game.rng() * (fc.dmgMax - fc.dmgMin + 1));
    if (report.crit) dmg = Math.round(dmg * 1.5);
    const dealt = dealDamage(game, target, dmg);
    report.damage = dmg; report.soaked = dealt.soaked; report.died = dealt.died;
    if (attacker.side === 'warden') game.stats.dealt += dmg; else game.stats.taken += dmg;
    if (dealt.died && attacker.side === 'warden') game.stats.kills += 1;
    if (attacker.cls === 'spitter') target.burning = Math.max(target.burning, 2);
  } else {
    if (attacker.side === 'warden') game.stats.misses += 1;
    const negatives = fc.reasons.filter((r) => !r.base && r.delta < 0)
      .sort((a, b) => a.delta - b.delta);
    report.missReason = negatives.length
      ? `${negatives[0].label.toLowerCase()} turned the shot`
      : 'the shot went wide';
  }
  if (!report.died && fc.counter && target.alive) {
    report.counter = resolveAttack(game, target, attacker, { counter: true });
  }
  return report;
}

// Tiles an ability can be aimed at right now.
export function abilityTargets(game, unit, abilityId) {
  const ab = ABILITIES[abilityId];
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = manhattan(unit, { x, y });
    if (d < ab.range[0] || d > ab.range[1]) continue;
    if (!hasLineOfSight(game, unit, { x, y })) continue;
    const occupant = unitAt(game, x, y);
    if (ab.target === 'enemy' && (!occupant || occupant.side === unit.side)) continue;
    if (ab.target === 'ally' && (!occupant || occupant.side !== unit.side)) continue;
    if (ab.target === 'tile' && terrainAt(game, x, y).blocks) continue;
    out.push({ x, y, unit: occupant });
  }
  return out;
}

export function blastTiles(game, cx, cy) {
  const tiles = [{ x: cx, y: cy }];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = cx + dx, y = cy + dy;
    if (inBounds(x, y) && !terrainAt(game, x, y).blocks) tiles.push({ x, y });
  }
  return tiles;
}

// Push a unit one tile away from a source; walls and units stop the push,
// and landing on a vent hurts immediately.
export function shoveUnit(game, target, fromX, fromY) {
  const dx = Math.sign(target.x - fromX), dy = Math.sign(target.y - fromY);
  const nx = target.x + dx, ny = target.y + dy;
  if (!inBounds(nx, ny) || terrainAt(game, nx, ny).blocks || unitAt(game, nx, ny)) {
    // Nowhere to go: the target slams into whatever stopped it.
    dealDamage(game, target, 2, 'slam');
    return { pushed: false, ventDamage: 0, wallDamage: 2 };
  }
  target.x = nx; target.y = ny;
  const hazard = terrainAt(game, nx, ny).hazard;
  if (hazard) dealDamage(game, target, hazard, 'vent');
  return { pushed: true, ventDamage: hazard };
}

// Start-of-activation upkeep: burning ticks, shrine mending, mark fading.
export function activationUpkeep(game, unit, log) {
  const notes = [];
  if (unit.burning > 0) {
    unit.burning -= 1;
    const dealt = dealDamage(game, unit, 2, 'burning');
    notes.push(`${unit.name} burns for 2${dealt.died ? ' and crumbles' : ''}.`);
  }
  if (unit.alive) {
    const nearShrine = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const x = unit.x + dx, y = unit.y + dy;
      return inBounds(x, y) && terrainAt(game, x, y).shrine;
    });
    if (nearShrine && unit.hp < unit.maxHp) {
      const healed = Math.min(3, unit.maxHp - unit.hp);
      unit.hp += healed;
      notes.push(`The shrine mends ${unit.name} for ${healed}.`);
    }
  }
  if (unit.marked > 0) unit.marked -= 1;
  for (const n of notes) log(n, 'status');
  return notes;
}

// End-of-activation: standing on a vent burns.
export function activationEnd(game, unit, log) {
  const hazard = terrainAt(game, unit.x, unit.y).hazard;
  if (unit.alive && hazard) {
    const dealt = dealDamage(game, unit, hazard, 'vent');
    log(`${unit.name} ends on an ember vent and takes ${hazard}${dealt.died ? ' — gone in a flare' : ''}.`, 'status');
  }
}
