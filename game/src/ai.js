// Utility AI: every reachable tile × every target is scored, and the
// invader takes the best pair. Considerations mirror what a player
// weighs — kills, soft targets, high ground, dry feet, cover, and not
// standing where the whole warden line can shoot back.

import { tileAt, coverOf, isFlooded } from './terrain.js';
import { movementRange, manhattan, heroesAlive, pushLog, refreshSoak } from './board.js';
import { forecastAttack, resolveAttack, toggleGate } from './combat.js';

// Score one hypothetical: stand on (x,y), strike target (or just stand).
function scoreOption(state, unit, x, y, target) {
  const tile = tileAt(state.board, x, y);
  let score = 0;
  // Terrain taste: high, dry, covered ground is worth real points.
  score += tile.elev * 6;
  score += coverOf(state.board, tile) * 0.35;
  if (isFlooded(state.board, tile)) score -= 14;             // dry feet
  if (tile.surf === 'g') score += 4;                          // near a gate
  // Exposure: each hero who could reach this tile next activation.
  for (const hero of heroesAlive(state)) {
    if (manhattan(hero.x, hero.y, x, y) <= hero.move + hero.range) score -= 5;
  }
  if (!target) {
    // No shot: close distance to the nearest hero, prefer the escort.
    const prey = state.mission.objective.type === 'escort'
      ? heroesAlive(state).find(h => h.kind === 'lantern') : null;
    const nearest = Math.min(...heroesAlive(state).map(h => manhattan(h.x, h.y, x, y)));
    score += Math.max(0, 14 - nearest) * 2.2;
    if (prey) score += Math.max(0, 12 - manhattan(prey.x, prey.y, x, y)) * 1.6;
    return score;
  }
  // Temporarily stand there so forecastAttack sees the real modifiers.
  const ox = unit.x, oy = unit.y;
  unit.x = x; unit.y = y;
  const fc = forecastAttack(state, unit, target, 'strike');
  unit.x = ox; unit.y = oy;
  if (!fc.reachOk) return -Infinity;
  const expected = fc.dmg * fc.hit / 100;
  score += expected * 4;
  if (fc.dmg >= target.hp + target.shield) score += 90;       // secure the kill
  score += (1 - target.hp / target.maxHp) * 22;              // soft targets
  if (target.kind === 'lantern' || target.kind === 'storm') score += 12; // priority prey
  if (target.marked) score += 6;
  return score;
}

// Gatebreakers and cultists sometimes work a gate instead of fighting:
// flooding a band full of wardens (or draining their cover) scores well.
function gateOpportunity(state, unit) {
  if (!['breaker', 'eelcult', 'dryking'].includes(unit.kind)) return null;
  for (const gate of state.board.tiles.filter(t => t.surf === 'g')) {
    if (manhattan(unit.x, unit.y, gate.x, gate.y) > 2) continue;
    const heroesInBand = heroesAlive(state).filter(h => tileAt(state.board, h.x, h.y).band === gate.gateBand);
    const lowHeroes = heroesInBand.filter(h => tileAt(state.board, h.x, h.y).elev <= 1).length;
    if (!gate.gateOpen && lowHeroes >= 2) return gate;        // flood them
    if (gate.gateOpen && state.mission.objective.type === 'hold') return gate;
    if (!gate.gateOpen && state.mission.objective.type === 'hold') return gate; // break the hold
  }
  return null;
}

// Play one enemy activation: maybe work a gate, else move + strike the
// best-scoring pair. Returns a short description for the log/toast.
export function playEnemyActivation(state, unit) {
  const gate = gateOpportunity(state, unit);
  if (gate) {
    toggleGate(state, gate, unit);
    unit.acted = true;
    return `${unit.title} works a floodgate!`;
  }
  const range = movementRange(state, unit);
  const spots = [{ x: unit.x, y: unit.y }, ...range.values()];
  let best = null;
  for (const spot of spots) {
    for (const target of heroesAlive(state)) {
      const score = scoreOption(state, unit, spot.x, spot.y, target);
      if (score > -Infinity && (!best || score > best.score)) {
        best = { score, x: spot.x, y: spot.y, target };
      }
    }
    // A whisper of seeded jitter so identical scores don't always tie-break
    // to the same tile, while ?seed= still replays the battle exactly.
    const idle = scoreOption(state, unit, spot.x, spot.y, null) + state.rng() * 1.5;
    if (!best || idle > best.score) best = { score: idle, x: spot.x, y: spot.y, target: null };
  }
  if (!best) return `${unit.title} hesitates.`;
  const moved = best.x !== unit.x || best.y !== unit.y;
  unit.x = best.x; unit.y = best.y;
  refreshSoak(state);
  if (best.target && best.target.alive) {
    resolveAttack(state, unit, best.target, 'strike');
    unit.acted = true;
    return `${unit.title} strikes ${best.target.name}!`;
  }
  pushLog(state, `${unit.title} advances${moved ? ' up the terraces' : ''}.`);
  unit.acted = true;
  return `${unit.title} advances.`;
}
