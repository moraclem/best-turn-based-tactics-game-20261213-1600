// Combat resolution: the forecast card and the dice must agree, so both
// read forecastAttack(). Elevation, cover, marks and soaking all appear
// as named modifiers — the player always knows why a shot missed.

import { tileAt, coverOf, isFlooded, surfaceName, gateForBand } from './terrain.js';
import { ABILITIES } from './units.js';
import { manhattan, unitAt, pushLog, addFloater, refreshSoak } from './board.js';
import { sfx } from './audio.js';

// Full modifier breakdown for attacker -> defender with an ability.
// Returns {hit, dmg, mods:[{label, value, good}], reachOk, fallNote}.
export function forecastAttack(state, attacker, defender, abilityId = 'strike') {
  const ability = ABILITIES[abilityId];
  const aTile = tileAt(state.board, attacker.x, attacker.y);
  const dTile = tileAt(state.board, defender.x, defender.y);
  const elevDiff = aTile.elev - dTile.elev;
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const baseRange = ability.range > 0 ? ability.range : attacker.range;
  const reach = baseRange + (elevDiff > 0 ? 1 : 0);
  const mods = [];
  let hit = attacker.hit;
  let dmg = Math.round(attacker.dmg * (ability.dmgMul ?? 1));

  if (elevDiff > 0) {
    hit += 8 * elevDiff; dmg += 2 * elevDiff;
    mods.push({ label: `high ground ▲${aTile.elev} vs ▲${dTile.elev}`, value: `+${8 * elevDiff} hit, +${2 * elevDiff} dmg, +1 reach`, good: true });
  } else if (elevDiff < 0) {
    hit += 10 * elevDiff; dmg += elevDiff;
    mods.push({ label: `shooting uphill ▲${aTile.elev} vs ▲${dTile.elev}`, value: `${10 * elevDiff} hit, ${elevDiff} dmg`, good: false });
  }
  const cover = coverOf(state.board, dTile);
  if (cover > 0) {
    hit -= cover;
    mods.push({ label: `${surfaceName(state.board, dTile)} cover`, value: `-${cover} hit`, good: false });
  }
  if (defender.marked) {
    hit += 15; dmg += 3;
    mods.push({ label: 'marked prey', value: '+15 hit, +3 dmg', good: true });
  }
  if (defender.soaked && (ability.chain || attacker.kind === 'storm' || attacker.kind === 'eelcult')) {
    dmg += 2;
    mods.push({ label: 'soaked target conducts', value: '+2 dmg', good: true });
  }
  if (dist > 2 && baseRange >= 3) {
    hit -= (dist - 2) * 4;
    mods.push({ label: 'long shot', value: `-${(dist - 2) * 4} hit`, good: false });
  }
  if (defender.kind === 'hound' || defender.kind === 'harrier') {
    hit -= 8;
    mods.push({ label: 'swift target dodges', value: '-8 hit', good: false });
  }
  let fallNote = '';
  if (ability.push) {
    const drop = previewPushDrop(state, attacker, defender, ability.push);
    if (drop > 0) fallNote = `push drops ${drop} tier${drop > 1 ? 's' : ''}: +${drop * 3} fall damage`;
    else fallNote = `pushes ${ability.push} tile${ability.push > 1 ? 's' : ''} (no ledge)`;
  }
  if (ability.chain) {
    const chained = chainTargets(state, defender).length;
    fallNote = chained ? `⚡ arcs to ${chained} soaked ${chained === 1 ? 'enemy' : 'enemies'} (+5 each)` : '⚡ no soaked enemies to arc to';
  }
  return {
    hit: Math.max(5, Math.min(98, hit)),
    dmg: Math.max(1, dmg),
    mods, reachOk: dist <= reach && dist >= 1, dist, reach, fallNote, elevDiff,
  };
}

// Where a push would send the defender, and how many tiers it falls.
export function pushDestination(state, attacker, defender, push) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  // Push along the dominant axis so diagonal shoves stay readable.
  const stepX = Math.abs(defender.x - attacker.x) >= Math.abs(defender.y - attacker.y) ? dx : 0;
  const stepY = stepX === 0 ? dy : 0;
  let x = defender.x, y = defender.y, moved = 0;
  for (let i = 0; i < push; i++) {
    const nx = x + stepX, ny = y + stepY;
    const tile = tileAt(state.board, nx, ny);
    if (!tile || tile.surf === '#' || unitAt(state, nx, ny)) break;
    x = nx; y = ny; moved += 1;
  }
  return { x, y, moved, stepX, stepY };
}

function previewPushDrop(state, attacker, defender, push) {
  const dest = pushDestination(state, attacker, defender, push);
  const from = tileAt(state.board, defender.x, defender.y).elev;
  const to = tileAt(state.board, dest.x, dest.y).elev;
  return Math.max(0, from - to);
}

// Soaked enemies (of the defender's side) within 2 tiles, for lightning.
export function chainTargets(state, defender) {
  return state.units.filter(u =>
    u.alive && u.id !== defender.id && u.side === defender.side && u.soaked &&
    manhattan(u.x, u.y, defender.x, defender.y) <= 2);
}

// Apply damage through shield first; returns actual HP lost.
export function dealDamage(state, target, amount, sourceLabel) {
  let remaining = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
    if (absorbed > 0) addFloater(state, target.x, target.y, `🛡-${absorbed}`, '#bfe3ff');
  }
  target.hp -= remaining;
  target.flash = performance.now();
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    if (target.side === 'hero') state.heroesLost += 1;
    addFloater(state, target.x, target.y, '💀 DOWN', '#ff9d8a', true);
    pushLog(state, `${target.name} (${target.title}) is down — ${sourceLabel}.`);
    sfx.death();
  }
  return remaining;
}

// Knock a unit away from its attacker; falling tiers and landing in
// floodwater both hurt (and soak).
export function applyKnockback(state, attacker, defender, push) {
  const dest = pushDestination(state, attacker, defender, push);
  if (dest.moved === 0) {
    addFloater(state, defender.x, defender.y, 'no room to push!', '#e8c9a8');
    return;
  }
  const fromElev = tileAt(state.board, defender.x, defender.y).elev;
  defender.x = dest.x; defender.y = dest.y;
  const toTile = tileAt(state.board, dest.x, dest.y);
  const drop = fromElev - toTile.elev;
  refreshSoak(state);
  if (drop > 0) {
    const fall = drop * 3;
    addFloater(state, defender.x, defender.y, `⬇ fell ${drop} tier${drop > 1 ? 's' : ''} -${fall}`, '#ffd94d', true);
    pushLog(state, `${defender.name} tumbles down ${drop} terrace tier${drop > 1 ? 's' : ''} (-${fall}).`);
    dealDamage(state, defender, fall, 'the fall');
    sfx.fall();
  }
  if (isFlooded(state.board, toTile)) {
    addFloater(state, defender.x, defender.y, '💧 SOAKED', '#7fd4ff');
    state.splashes.push({ x: defender.x, y: defender.y, born: performance.now() });
    sfx.splash();
  }
}

// Resolve one attack ability. Misses name their reason: the modifier
// that hurt most, so the feedback teaches the terrain rules.
export function resolveAttack(state, attacker, defender, abilityId = 'strike') {
  const ability = ABILITIES[abilityId];
  const fc = forecastAttack(state, attacker, defender, abilityId);
  const swings = ability.hits ?? 1;
  for (let i = 0; i < swings && defender.alive; i++) {
    const roll = Math.floor(state.rng() * 100) + 1;
    if (roll <= fc.hit) {
      const dealt = dealDamage(state, defender, fc.dmg, ability.label);
      addFloater(state, defender.x, defender.y, `-${fc.dmg}`, '#ff6b5c', fc.dmg >= 12);
      pushLog(state, `${attacker.name} ${ability.label} → ${defender.name}: ${fc.dmg} dmg (${fc.hit}% hit).`);
      sfx.hit();
      if (fc.elevDiff > 0) state.shake = Math.max(state.shake, 3);
      if (ability.soak) { defender.soaked = true; addFloater(state, defender.x, defender.y, '💧 SOAKED', '#7fd4ff'); }
      if (ability.push && defender.alive) applyKnockback(state, attacker, defender, ability.push);
      if (ability.chain) resolveChain(state, attacker, defender);
    } else {
      // Name the biggest hit penalty: cover and uphill teach the most.
      const penalty = m => Math.abs(parseInt(m.value, 10) || 0);
      const worst = fc.mods.filter(m => !m.good).sort((a, b) => penalty(b) - penalty(a))[0];
      const reason = worst ? worst.label : 'a clean dodge';
      addFloater(state, defender.x, defender.y, `MISS — ${reason}`, '#e8c9a8');
      pushLog(state, `${attacker.name} ${ability.label} → ${defender.name}: MISS (${roll} vs ${fc.hit}%) — ${reason}.`);
      sfx.miss();
    }
  }
  refreshSoak(state);
}

// Lightning arcs from the struck target through every soaked neighbour.
export function resolveChain(state, attacker, defender) {
  for (const other of chainTargets(state, defender)) {
    state.beams.push({ x1: defender.x, y1: defender.y, x2: other.x, y2: other.y, born: performance.now() });
    addFloater(state, other.x, other.y, '⚡ -5', '#ffe066', true);
    pushLog(state, `Lightning arcs through the floodwater into ${other.name} (-5).`);
    dealDamage(state, other, 5, 'chain lightning');
  }
  sfx.thunder();
}

// Open or close a floodgate: its whole band floods or drains at once.
// Units caught in the new flood become soaked; drained bands give mud
// and reed cover back.
export function toggleGate(state, gateTile, actor) {
  gateTile.gateOpen = !gateTile.gateOpen;
  refreshSoak(state);
  const bandName = ['upper', 'middle', 'lower'][gateTile.gateBand] || 'terrace';
  const verb = gateTile.gateOpen ? 'OPEN — the band floods! 💧' : 'CLOSED — the band drains to mud & reeds 🌾';
  addFloater(state, gateTile.x, gateTile.y, gateTile.gateOpen ? '🌊 GATE OPEN' : '🌾 GATE CLOSED', '#7fd4ff', true);
  pushLog(state, `${actor.name} works the ${bandName} floodgate: ${verb}`);
  for (const t of state.board.tiles) {
    if (t.band === gateTile.gateBand && isFlooded(state.board, t) && state.rng() < 0.3) {
      state.splashes.push({ x: t.x, y: t.y, born: performance.now() });
    }
  }
  sfx.gate();
  return gateTile.gateOpen;
}

// Support abilities: mend, aegis, mark, rally.
export function resolveSupport(state, actor, target, abilityId) {
  const ability = ABILITIES[abilityId];
  if (abilityId === 'mend') {
    const healed = Math.min(ability.amount, target.maxHp - target.hp);
    target.hp += healed;
    addFloater(state, target.x, target.y, `✚ +${healed}`, '#7ed957', true);
    pushLog(state, `${actor.name} mends ${target.name} (+${healed} HP).`);
    sfx.heal();
  } else if (abilityId === 'aegis') {
    target.shield += ability.amount;
    addFloater(state, target.x, target.y, `🛡 +${ability.amount}`, '#bfe3ff', true);
    pushLog(state, `${actor.name} wraps ${target.name} in lamplight (shield ${target.shield}).`);
    sfx.heal();
  } else if (abilityId === 'mark') {
    target.marked = true;
    addFloater(state, target.x, target.y, '◎ MARKED', '#ffd94d', true);
    pushLog(state, `${actor.name} marks ${target.name}: +15 hit, +3 dmg for everyone.`);
    sfx.select();
  } else if (abilityId === 'rally') {
    let count = 0;
    for (const u of state.units) {
      if (u.alive && u.side === actor.side && u.id !== actor.id && manhattan(u.x, u.y, actor.x, actor.y) <= 1) {
        u.bonusMove += 2; count += 1;
        addFloater(state, u.x, u.y, '☀ +2 move', '#ffd98a');
      }
    }
    pushLog(state, `${actor.name} rallies ${count} adjacent allies (+2 move).`);
    sfx.heal();
  }
}

export { gateForBand };
