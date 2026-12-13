// ai.js — utility AI: every enemy scores every (tile, target) pair it can reach and
// takes the best. Kills, soft targets, cover, high ground and dry feet all pay rent;
// standing in a current or next to a Breakwater costs. Boss and support units have
// their own appetites on top of the same scoring table.
import { reachableTiles, manhattan, hasLineOfSight, unitAt } from './board.js';
import { terrainAt } from './terrain.js';
import { forecastAttack, resolveAttack, enemyAbility, refreshWet } from './combat.js';
import { makeUnit } from './units.js';

function tileScore(state, unit, x, y) {
  const ground = terrainAt(state.grid, x, y);
  let score = 0;
  if (!ground) return -999;
  if (ground.cover) score += 14;
  if (ground.high) score += 16;
  if (ground.current) score -= 46;
  if (ground.wet) score += unit.kind === 'lurker' ? 18 : -7;
  if (state.grid[y][x] === '=') score -= 8;
  if (state.grid[y][x] === 'S') score += state.mission.objectiveType === 'hold' ? 55 : 6;
  // Do not loiter beside the shove-happy Breakwater or in a current's lane.
  for (const other of state.units) {
    if (!other.alive || other.side !== 'warden') continue;
    const dist = Math.abs(other.x - x) + Math.abs(other.y - y);
    if (other.kind === 'breakwater' && dist === 1) score -= 12;
    if (other.kind === 'tidecaller' && ground.wet && dist <= 3) score -= 10;
    // Ranged rust-born hate being hugged: point-blank shots are worse and
    // the next warden in initiative will simply finish them.
    if (unit.range > 1 && dist === 1) score -= 18;
    if (unit.hp <= unit.maxHp * 0.35 && dist <= 2) score -= 8;
  }
  return score;
}

function targetScore(state, unit, fromX, fromY, target) {
  const ghost = { ...unit, x: fromX, y: fromY };
  const forecast = forecastAttack(state, ghost, target);
  let score = forecast.expected * 10;
  if (forecast.lethal) score += 90;
  score += (1 - target.hp / target.maxHp) * 26;
  if (target.kind === 'gearwright' || target.kind === 'bellringer') score += 16;
  if (target.kind === 'engineer') score += 34;
  if (target.marked > 0) score += 12;
  if (target.shield > 0) score -= 8;
  return { score, forecast };
}

export function planEnemyTurn(state, unit) {
  const reach = reachableTiles(state, unit);
  const wardens = state.units.filter((u) => u.alive && u.side === 'warden');
  let best = null;
  for (const tile of reach.tiles) {
    const groundBonus = tileScore(state, unit, tile.x, tile.y);
    const rangeHere = unit.range + (terrainAt(state.grid, tile.x, tile.y)?.high ? 1 : 0);
    let attacked = false;
    for (const target of wardens) {
      const dist = Math.abs(target.x - tile.x) + Math.abs(target.y - tile.y);
      if (dist > rangeHere || dist === 0) continue;
      if (unit.range > 1 && !hasLineOfSight(state.grid, tile, target)) continue;
      attacked = true;
      const { score } = targetScore(state, unit, tile.x, tile.y, target);
      const total = score + groundBonus - tile.cost * 1.5;
      if (!best || total > best.score) best = { score: total, moveTo: tile, target };
    }
    if (!attacked) {
      // No shot from here: value closing distance to the nearest warden.
      const nearest = Math.min(...wardens.map((w) => Math.abs(w.x - tile.x) + Math.abs(w.y - tile.y)), 99);
      const total = groundBonus - nearest * 6 - tile.cost;
      if (!best || total > best.score) best = { score: total, moveTo: tile, target: null };
    }
  }
  return best || { score: 0, moveTo: { x: unit.x, y: unit.y }, target: null };
}

function supportChoice(state, unit) {
  if (unit.kind === 'aegis') {
    const allies = state.units.filter((u) => u.alive && u.side === 'enemy' && u !== unit
      && manhattan(unit, u) <= 2 && u.shield === 0);
    allies.sort((a, b) => a.hp - b.hp);
    return allies[0] || null;
  }
  if (unit.kind === 'revenant') {
    const wardens = state.units.filter((u) => u.alive && u.side === 'warden' && u.kind !== 'engineer'
      && u.marked === 0 && manhattan(unit, u) <= 4
      && hasLineOfSight(state.grid, unit, u));
    wardens.sort((a, b) => b.damage - a.damage);
    return wardens[0] || null;
  }
  return null;
}

// Runs one enemy activation, appending events for the renderer/log to play back.
export function runEnemyTurn(state, unit, rng, events) {
  if (!unit.alive) return;
  // The Mother spends every third round birthing a skitter instead of moving.
  if (unit.boss && state.round % 3 === 0 && !unit.summonedThisRound) {
    unit.summonedThisRound = true;
    const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]
      .map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
      .filter((p) => p.x >= 0 && p.y >= 0 && p.x < 14 && p.y < 10
        && terrainAt(state.grid, p.x, p.y)?.passable && !unitAt(state.units, p.x, p.y));
    if (spots.length) {
      const skitter = makeUnit('skitter', 'enemy', spots[0].x, spots[0].y);
      refreshWet(state, skitter);
      state.units.push(skitter);
      state.order.push(skitter);
      enemyAbility(state, unit, null, events);
      events.push({ type: 'sound', name: 'ability' });
      return;
    }
  }
  const support = supportChoice(state, unit);
  const plan = planEnemyTurn(state, unit);
  if (plan.moveTo && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
    unit.x = plan.moveTo.x; unit.y = plan.moveTo.y;
    refreshWet(state, unit);
    events.push({ type: 'log', text: `${unit.name} advances to ${terrainAt(state.grid, unit.x, unit.y).name.toLowerCase()}.` });
  }
  if (support && (unit.kind === 'aegis' || !plan.target)) {
    enemyAbility(state, unit, support, events);
    return;
  }
  if (plan.target && plan.target.alive) {
    resolveAttack(state, unit, plan.target, rng, events);
  } else {
    events.push({ type: 'log', text: `${unit.name} holds its ground, watching the water.` });
  }
}

// Engineers are brave, not clever: walk the shortest safe-ish route to the sluice.
export function runEngineerTurn(state, unit, events, sluice) {
  if (!unit.alive || !sluice.length) return;
  const reach = reachableTiles(state, unit);
  let best = null;
  for (const tile of reach.tiles) {
    const dist = Math.min(...sluice.map((s) => Math.abs(s.x - tile.x) + Math.abs(s.y - tile.y)));
    const ground = terrainAt(state.grid, tile.x, tile.y);
    const score = -dist * 10 + (ground && ground.cover ? 6 : 0) - (ground && ground.current ? 40 : 0);
    if (!best || score > best.score) best = { score, tile };
  }
  if (best) {
    unit.x = best.tile.x; unit.y = best.tile.y;
    refreshWet(state, unit);
    const arrived = sluice.some((s) => s.x === unit.x && s.y === unit.y);
    events.push({ type: 'log', text: arrived ? `${unit.name} reaches the grand sluice and starts cranking!` : `${unit.name} hurries toward the sluice.` });
  }
}
