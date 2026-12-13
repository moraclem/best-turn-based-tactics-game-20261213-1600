// Wraith AI: utility scoring over every reachable tile and every legal act.
// Each option is scored on expected damage, kills, terrain safety and how
// exposed the tile leaves the wraith — then the best one is taken, visibly.

import { ABILITIES } from './data.js';
import { living } from './state.js';
import {
  reachableTiles, canAttack, forecast, terrainAt, manhattan, blastTiles,
} from './rules.js';

// How much pain wardens could deal to a wraith standing on (x, y) next round.
function dangerAt(game, unit, x, y) {
  const ghost = { ...unit, x, y };
  let danger = 0;
  for (const w of living(game, 'warden')) {
    const reach = w.move + w.range[1];
    if (manhattan(w, ghost) <= reach) danger += w.dmg * 0.55;
    if (manhattan(w, ghost) <= w.range[1]) danger += w.dmg * 0.45;
  }
  const t = terrainAt(game, x, y);
  if (t.cover) danger -= 2.5;
  if (t.high) danger -= 1;
  if (t.hazard) danger += 6;
  if (t.wet) danger += 1;
  return danger;
}

function tileScore(game, unit, x, y) {
  const t = terrainAt(game, x, y);
  let score = 0;
  if (t.cover) score += 3;
  if (t.high) score += 2.5;
  if (t.hazard) score -= 8;
  if (t.wet) score -= 1.5;
  // Prefer closing on the nearest warden, but not suicidally.
  const wardens = living(game, 'warden');
  if (wardens.length) {
    const nearest = Math.min(...wardens.map((w) => manhattan({ x, y }, w)));
    score -= nearest * 0.7;
  }
  score -= dangerAt(game, unit, x, y) * (unit.hp <= 8 ? 0.5 : 0.22);
  return score;
}

// Score one concrete act from a hypothetical position.
function actScore(game, unit, x, y, act) {
  const ghost = { ...unit, x, y, movedTiles: manhattan(unit, { x, y }) };
  if (act.kind === 'attack') {
    const fc = forecast(game, ghost, act.target);
    let score = fc.expected * 2.2;
    if (fc.lethal) score += 26;                       // finish them
    if (act.target.hp <= 8) score += 6;               // wounded prey
    if (act.target.cls === 'mender') score += 5;      // kill the healer
    if (act.target.cls === 'archer') score += 3;
    if (fc.counter) score -= fc.counter.expected * 1.4;
    if (unit.cls === 'skitter' && ghost.movedTiles >= 4) score += 4;
    return score;
  }
  if (act.kind === 'ability' && act.id === 'spit') {
    const fc = forecast(game, ghost, act.target);
    return fc.expected * 2 + (act.target.burning ? 0 : 5);
  }
  if (act.kind === 'ability' && act.id === 'slam') {
    const victims = living(game, 'warden').filter((w) => manhattan(ghost, w) === 1);
    const finishing = victims.some((w) => w.hp + w.shield <= 6);
    if (victims.length >= 2) return 8 + victims.length * 9;
    return finishing ? 20 : -99; // a slam that finishes someone is worth it
  }
  return 0;
}

// Decide a wraith's whole activation: where to stand, then what to do.
// Returns { path, destination, act } — main.js animates it step by step.
export function planWraithTurn(game, unit) {
  const reach = reachableTiles(game, unit);
  const wardens = living(game, 'warden');
  let best = null;

  for (const node of reach.values()) {
    const ghost = { ...unit, x: node.x, y: node.y };
    const base = tileScore(game, unit, node.x, node.y);
    const acts = [{ kind: 'wait' }];
    for (const w of wardens) {
      if (canAttack(game, ghost, w)) acts.push({ kind: 'attack', target: w });
    }
    if (unit.abilities.includes('spit') && !(unit.cooldowns.spit > 0)) {
      for (const w of wardens) {
        const d = manhattan(ghost, w);
        const band = ABILITIES.spit.range;
        if (d >= band[0] && d <= band[1]) acts.push({ kind: 'ability', id: 'spit', target: w });
      }
    }
    if (unit.abilities.includes('slam') && !(unit.cooldowns.slam > 0)) {
      acts.push({ kind: 'ability', id: 'slam' });
    }
    for (const act of acts) {
      const total = base + actScore(game, unit, node.x, node.y, act)
        + game.rng() * 0.6; // a little spite, never pure dice
      if (!best || total > best.total) {
        best = { total, path: node.path, destination: { x: node.x, y: node.y }, act };
      }
    }
  }
  return best;
}

// Where a bomb would hurt most — used to warn the player via the log when a
// sapper is about to be punished for bunching up. (Player-side hint only.)
export function blastValue(game, side, cx, cy) {
  const tiles = blastTiles(game, cx, cy);
  return game.units
    .filter((u) => u.alive && u.side !== side && tiles.some((t) => t.x === u.x && t.y === u.y))
    .length;
}
