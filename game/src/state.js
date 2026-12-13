// Game state: builds a mission into units, a turn queue and a battle log.
// No DOM here — main.js owns interaction, render.js only reads state.

import { COLS, ROWS, MISSIONS, WARDENS, WRAITHS } from './data.js';

let nextId = 1;

export function makeUnit(side, cls, x, y, name) {
  const base = side === 'warden' ? WARDENS[cls] : WRAITHS[cls];
  return {
    id: nextId++, side, cls, name, title: base.title, glyph: base.glyph,
    x, y, hp: base.hp, maxHp: base.hp, move: base.move, range: [...base.range],
    dmg: base.dmg, hit: base.hit, speed: base.speed, armor: base.armor,
    blurb: base.blurb, abilities: [...base.abilities],
    shield: 0, marked: 0, burning: 0, cooldowns: {},
    movedTiles: 0, hasMoved: false, hasActed: false, alive: true,
    // Render-only fields (animation offsets, flash timers).
    px: x, py: y, flash: 0, lungeX: 0, lungeY: 0, bobSeed: Math.random() * 9,
  };
}

// Deterministic RNG so staged screenshots and replays behave the same.
export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createGame(missionIndex, seed = 7) {
  const mission = MISSIONS[missionIndex];
  const grid = mission.map.map((row) => row.padEnd(COLS, '.').slice(0, COLS).split(''));
  const units = [
    ...mission.wardens.map(([cls, x, y, name]) => makeUnit('warden', cls, x, y, name)),
    ...mission.wraiths.map(([cls, x, y, name]) => makeUnit('wraith', cls, x, y, name)),
  ];
  const game = {
    missionIndex, mission, grid, units,
    round: 1, queue: [], turnIndex: 0,
    phase: 'playing', // 'playing' | 'won' | 'lost'
    log: [], floaters: [], particles: [], projectiles: [],
    rng: seededRandom(seed), seed,
    stats: { dealt: 0, taken: 0, kills: 0, misses: 0 },
    shake: 0, banner: null, bannerUntil: 0,
  };
  startRound(game);
  return game;
}

// Initiative: fastest first, wardens win ties so the player opens most rounds.
export function buildQueue(game) {
  return game.units
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'warden' ? -1 : 1))
    .map((u) => u.id);
}

export function startRound(game) {
  game.queue = buildQueue(game);
  game.turnIndex = 0;
  for (const u of game.units) {
    u.hasMoved = false; u.hasActed = false; u.movedTiles = 0;
    for (const k of Object.keys(u.cooldowns)) {
      if (u.cooldowns[k] > 0) u.cooldowns[k] -= 1;
    }
  }
}

export function currentUnit(game) {
  while (game.turnIndex < game.queue.length) {
    const u = game.units.find((v) => v.id === game.queue[game.turnIndex]);
    if (u && u.alive) return u;
    game.turnIndex += 1;
  }
  return null;
}

export function unitAt(game, x, y) {
  return game.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function living(game, side) {
  return game.units.filter((u) => u.alive && u.side === side);
}

export function addLog(game, text, kind = 'info') {
  game.log.push({ text, kind, round: game.round });
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
}

export function checkEnd(game) {
  if (game.phase !== 'playing') return game.phase;
  if (living(game, 'wraith').length === 0) game.phase = 'won';
  else if (living(game, 'warden').length === 0) game.phase = 'lost';
  return game.phase;
}

export function starsFor(game) {
  if (game.phase !== 'won') return 0;
  const standing = living(game, 'warden').length;
  const healthy = living(game, 'warden').filter((u) => u.hp > u.maxHp / 2).length;
  if (standing === 4 && game.round <= 8 && healthy >= 3) return 3;
  if (standing >= 3) return 2;
  return 1;
}

export { COLS, ROWS };
