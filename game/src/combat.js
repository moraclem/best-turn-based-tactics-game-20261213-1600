// combat.js — damage forecasts with named modifiers, hit resolution with miss reasons,
// and every combo ability: mark then pierce, shove into the current, chain through the wet.
import { terrainAt, isWetTile } from './terrain.js';
import { manhattan, hasLineOfSight, unitAt, isBlockedFor, inBoard, neighbours } from './board.js';

export function refreshWet(state, unit) {
  unit.wet = isWetTile(state.grid, unit.x, unit.y);
  return unit.wet;
}

export function forecastAttack(state, attacker, target, options = {}) {
  const modifiers = [];
  let hit = attacker.hit;
  let damage = attacker.damage;
  const dist = manhattan(attacker, target);
  const atkGround = terrainAt(state.grid, attacker.x, attacker.y);
  const defGround = terrainAt(state.grid, target.x, target.y);
  modifiers.push({ label: `${attacker.weapon} base ${attacker.hit}%`, good: null });

  if (atkGround && atkGround.high) {
    hit += 15; damage += 2;
    modifiers.push({ label: 'High ground +15 hit, +2 damage', good: true });
  }
  if (defGround && defGround.cover && options.piercing) {
    modifiers.push({ label: 'Piercing Peal ignores cover entirely', good: true });
  } else if (defGround && defGround.cover && !(atkGround && atkGround.high)) {
    hit -= 25; damage -= 2;
    modifiers.push({ label: `${defGround.name} cover −25 hit, −2 damage`, good: false });
  } else if (defGround && defGround.cover && atkGround && atkGround.high) {
    modifiers.push({ label: 'High ground sees over the cover', good: true });
  }
  if (state.grid[target.y][target.x] === '=') {
    hit += 10;
    modifiers.push({ label: 'Exposed on the bridge +10 hit', good: true });
  }
  if (target.marked > 0) {
    hit += 25; damage += 4;
    modifiers.push({ label: 'Lantern-marked +25 hit, +4 damage', good: true });
  }
  if (attacker.range > 1 && dist === 1) {
    hit -= 10;
    modifiers.push({ label: 'Point blank with a ranged weapon −10 hit', good: false });
  }
  if (attacker.kind === 'lurker' && attacker.wet) {
    damage += 3;
    modifiers.push({ label: 'Lurker in its element +3 damage', good: true });
  }
  if (options.piercing && target.marked > 0) {
    damage += 6;
    modifiers.push({ label: 'Piercing Peal through the mark +6 damage', good: true });
  }
  hit = Math.max(5, Math.min(100, hit));
  damage = Math.max(1, damage);
  const shieldSoak = Math.min(target.shield, damage);
  return {
    hit, damage, modifiers, dist,
    expected: Math.round((hit / 100) * damage * 10) / 10,
    lethal: damage - shieldSoak >= target.hp,
    shieldSoak,
    missReason: missReasonFor(modifiers, defGround),
  };
}

function missReasonFor(modifiers, defGround) {
  const bad = modifiers.filter((m) => m.good === false);
  if (bad.some((m) => m.label.includes('cover'))) {
    return `Missed — the shot splintered on the ${defGround ? defGround.name.toLowerCase() : 'cover'}.`;
  }
  if (bad.some((m) => m.label.includes('Point blank'))) {
    return 'Missed — too close to aim; the target slipped inside the weapon.';
  }
  return 'Missed — the shot skipped off the floodwater.';
}

export function applyDamage(state, target, amount, events, label) {
  if (!target.alive || amount <= 0) return 0;
  let remaining = amount;
  if (target.shield > 0) {
    const soaked = Math.min(target.shield, remaining);
    target.shield -= soaked; remaining -= soaked;
    if (soaked > 0) events.push({ type: 'float', x: target.x, y: target.y, text: `shield −${soaked}`, color: '#9fe3d8' });
  }
  target.hp -= remaining;
  target.flash = 1;
  events.push({ type: 'float', x: target.x, y: target.y, text: remaining > 0 ? `−${remaining}` : 'blocked', color: remaining > 0 ? '#ffb08a' : '#cfe9e4' });
  if (target.hp <= 0) {
    target.hp = 0; target.alive = false; target.shield = 0;
    events.push({ type: 'log', text: `${target.name} is swept away${label ? ` (${label})` : ''}.` });
    events.push({ type: 'float', x: target.x, y: target.y, text: 'DOWN', color: '#ffd97a' });
    events.push({ type: 'sound', name: 'down' });
  }
  return remaining;
}

export function healUnit(target, amount, events) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  events.push({ type: 'float', x: target.x, y: target.y, text: `+${healed} HP`, color: '#8fe388' });
  return healed;
}

export function grantShield(target, amount, events) {
  target.shield = Math.min(14, target.shield + amount);
  events.push({ type: 'float', x: target.x, y: target.y, text: `+${amount} shield`, color: '#9fe3d8' });
}

export function resolveAttack(state, attacker, target, rng, events, options = {}) {
  const forecast = forecastAttack(state, attacker, target, options);
  const roll = rng.int(1, 100);
  events.push({ type: 'sound', name: attacker.range > 1 ? 'shot' : 'swing' });
  if (roll > forecast.hit) {
    events.push({ type: 'log', text: `${attacker.name} attacks ${target.name} (${forecast.hit}%): ${forecast.missReason}` });
    events.push({ type: 'float', x: target.x, y: target.y, text: 'MISS', color: '#ffffff' });
    events.push({ type: 'sound', name: 'miss' });
    return { hit: false, damage: 0, forecast, roll };
  }
  const dealt = applyDamage(state, target, forecast.damage, events, attacker.weapon);
  events.push({
    type: 'log',
    text: `${attacker.name} hits ${target.name} for ${dealt}${forecast.shieldSoak ? ` (${forecast.shieldSoak} soaked by shield)` : ''}${target.marked > 0 ? ' — mark pays off' : ''}.`,
  });
  events.push({ type: 'shake', amount: target.boss ? 7 : 3 });
  events.push({ type: 'sound', name: 'hit' });
  // Splash weapons punish clustered targets.
  if (attacker.kind === 'sapper' || attacker.kind === 'mother') {
    for (const near of neighbours(target.x, target.y)) {
      const bystander = unitAt(state.units, near.x, near.y);
      if (bystander && bystander.side === target.side && bystander !== target) {
        applyDamage(state, bystander, 3, events, 'splash');
        events.push({ type: 'log', text: `Splash catches ${bystander.name} for 3.` });
      }
    }
  }
  return { hit: true, damage: dealt, forecast, roll };
}

// Shove a unit in a direction. Walls, units and the board edge stop it with collision
// damage; landing in water or a current adds hazard damage — the push combo.
export function pushUnit(state, unit, dx, dy, distance, events) {
  let moved = 0; let collision = false;
  for (let step = 0; step < distance; step++) {
    const nx = unit.x + dx; const ny = unit.y + dy;
    if (isBlockedFor(state, nx, ny)) { collision = true; break; }
    unit.x = nx; unit.y = ny; moved += 1;
  }
  refreshWet(state, unit);
  let bonus = 0;
  if (collision) bonus += 3;
  const ground = terrainAt(state.grid, unit.x, unit.y);
  if (ground && ground.current) bonus += 4;
  else if (unit.wet && moved > 0) bonus += 2;
  if (bonus > 0) {
    applyDamage(state, unit, bonus, events, 'shove');
    events.push({
      type: 'log',
      text: `${unit.name} is shoved ${moved} tile${moved === 1 ? '' : 's'}${collision ? ' into an obstacle' : ''}${ground && ground.current ? ' into the sluice current' : unit.wet ? ' into the flood' : ''} (+${bonus} damage).`,
    });
  } else {
    events.push({ type: 'log', text: `${unit.name} is shoved ${moved} tiles.` });
  }
  return { moved, collision, bonus };
}

export function abilityRange(unit) {
  return { breakwater: 1, harpooner: 5, tidecaller: 3, gearwright: 3, runner: 4, bellringer: 5 }[unit.kind] || unit.range;
}

export function abilityTargets(state, unit) {
  const range = abilityRange(unit);
  return state.units.filter((other) => {
    if (!other.alive) return false;
    if (unit.kind === 'gearwright') return other.side === 'warden' && manhattan(unit, other) <= range;
    if (other.side !== 'enemy') return false;
    if (manhattan(unit, other) > range) return false;
    if (range > 1 && !hasLineOfSight(state.grid, unit, other)) return false;
    return true;
  });
}

// Every wet enemy reachable by arcing from the first victim, in chain order.
export function chainVictims(state, first) {
  const order = [first];
  const seen = new Set([first.uid]);
  let frontier = [first];
  while (frontier.length) {
    const next = [];
    for (const victim of frontier) {
      for (const other of state.units) {
        if (!other.alive || other.side !== 'enemy' || seen.has(other.uid)) continue;
        if (!other.wet) continue;
        if (Math.abs(other.x - victim.x) + Math.abs(other.y - victim.y) <= 2) {
          seen.add(other.uid); order.push(other); next.push(other);
        }
      }
    }
    frontier = next;
  }
  return order;
}

export function useAbility(state, unit, target, rng, events) {
  unit.cooldown = unit.cooldownMax;
  events.push({ type: 'sound', name: 'ability' });
  switch (unit.kind) {
    case 'breakwater': {
      const dx = Math.sign(target.x - unit.x); const dy = Math.sign(target.y - unit.y);
      events.push({ type: 'log', text: `${unit.name} uses Bulwark Shove on ${target.name}.` });
      pushUnit(state, target, dx, dy, 2, events);
      grantShield(unit, 6, events);
      return true;
    }
    case 'harpooner': {
      target.marked = 2;
      events.push({ type: 'log', text: `${unit.name} lantern-marks ${target.name}: +25 hit, +4 damage from every warden.` });
      events.push({ type: 'float', x: target.x, y: target.y, text: 'MARKED', color: '#ffd166' });
      return true;
    }
    case 'tidecaller': {
      const victims = chainVictims(state, target);
      events.push({
        type: 'log',
        text: `${unit.name} calls Chain Current: ${victims.length} victim${victims.length === 1 ? '' : 's'}${victims.length > 1 ? ' — the flood conducts!' : ''}`,
      });
      victims.forEach((victim, index) => {
        events.push({ type: 'bolt', x: victim.x, y: victim.y });
        applyDamage(state, victim, index === 0 ? 7 : 5, events, 'chain current');
      });
      events.push({ type: 'shake', amount: 4 });
      return true;
    }
    case 'gearwright': {
      const healed = healUnit(target, 10, events);
      grantShield(target, 6, events);
      events.push({ type: 'log', text: `${unit.name} mends ${target.name} (+${healed} HP, +6 shield).` });
      events.push({ type: 'sound', name: 'mend' });
      return true;
    }
    case 'runner': {
      // Dash to a free tile beside the target, then drag it one tile back toward the start.
      const start = { x: unit.x, y: unit.y };
      const spots = neighbours(target.x, target.y)
        .filter((p) => !isBlockedFor(state, p.x, p.y))
        .sort((a, b) => manhattan(a, start) - manhattan(b, start));
      if (spots.length) { unit.x = spots[0].x; unit.y = spots[0].y; refreshWet(state, unit); }
      events.push({ type: 'log', text: `${unit.name} undertow-dashes beside ${target.name} and drags it toward the flood.` });
      const dx = Math.sign(start.x - target.x); const dy = Math.sign(start.y - target.y);
      if (Math.abs(start.x - target.x) >= Math.abs(start.y - target.y) && dx !== 0) {
        pushUnit(state, target, dx, 0, 1, events);
      } else if (dy !== 0) {
        pushUnit(state, target, 0, dy, 1, events);
      }
      return true;
    }
    case 'bellringer': {
      const markedHit = target.marked > 0;
      events.push({
        type: 'log',
        text: `${unit.name} rings the Piercing Peal over ${target.name}${markedHit ? ' — through the mark, cover means nothing' : ''}.`,
      });
      const blast = [target, ...neighbours(target.x, target.y)
        .map((p) => unitAt(state.units, p.x, p.y))
        .filter((u) => u && u.side === 'enemy' && u !== target)];
      for (const victim of blast) {
        const base = victim === target ? 7 : 4;
        applyDamage(state, victim, base + (victim.marked > 0 ? 6 : 0), events, 'piercing peal');
      }
      events.push({ type: 'shake', amount: 6 });
      events.push({ type: 'sound', name: 'bell' });
      return true;
    }
    default:
      return false;
  }
}

// Enemy signature moves, chosen by the utility AI in ai.js.
export function enemyAbility(state, unit, target, events) {
  if (unit.kind === 'aegis' && target) {
    grantShield(target, 7, events);
    events.push({ type: 'log', text: `${unit.name} plates ${target.name} (+7 shield).` });
    return true;
  }
  if (unit.kind === 'revenant' && target) {
    target.marked = 2;
    events.push({ type: 'log', text: `${unit.name} tolls a drowned mark onto ${target.name}.` });
    events.push({ type: 'float', x: target.x, y: target.y, text: 'MARKED', color: '#90e0ef' });
    return true;
  }
  if (unit.kind === 'mother') {
    events.push({ type: 'log', text: 'The MOTHER OF CURRENTS heaves — a cinder skitter claws out of the flood!' });
    return 'summon';
  }
  return false;
}

export function currentShove(state, unit, events) {
  const ground = terrainAt(state.grid, unit.x, unit.y);
  if (!ground || !ground.current || !unit.alive) return false;
  events.push({ type: 'log', text: `The sluice current seizes ${unit.name}!` });
  pushUnit(state, unit, 1, 0, 2, events);
  applyDamage(state, unit, 3, events, 'current');
  return true;
}

export function inRangeTilesHint(state, unit) {
  return inBoard(unit.x, unit.y) ? abilityRange(unit) : 0;
}
