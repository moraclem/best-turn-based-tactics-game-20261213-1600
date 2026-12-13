// Staged, deterministic board states for screenshots (?shot=cover etc).
// These set up real game state through the same structures play uses —
// the renderer and HUD then draw them exactly as in a live game.

import { createGame, addLog } from './state.js';

function place(game, name, x, y, hp = null) {
  const unit = game.units.find((u) => u.name === name && u.alive)
    || game.units.find((u) => u.title === name && u.alive);
  if (!unit) return null;
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== null) unit.hp = hp;
  return unit;
}

function makeCurrent(game, unit) {
  const i = game.queue.indexOf(unit.id);
  if (i >= 0) game.turnIndex = i;
}

// Cover: round 2 on the causeway, archer mid-activation with move tiles lit,
// a marked brute in her sights, ward + grove cover + vent all visible.
function coverShot() {
  const game = createGame(0, 11);
  game.round = 2;
  place(game, 'Brann', 4, 4, 19);
  const sella = place(game, 'Sella', 4, 2, 17);
  const odile = place(game, 'Odile', 2, 5, 18);
  place(game, 'Fenwick', 4, 6, 20);
  const brute = place(game, 'Gloom Brute', 8, 3, 26);
  const husks = game.units.filter((u) => u.title === 'Ash Husk');
  Object.assign(husks[0], { x: 7, y: 5, px: 7, py: 5, hp: 11 });
  Object.assign(husks[1], { x: 9, y: 6, px: 9, py: 6, hp: 15 });
  place(game, 'Spitter', 10, 2, 13);
  place(game, 'Skitter', 8, 7, 9);
  brute.marked = 2;
  game.units.find((u) => u.name === 'Brann').shield = 7;
  odile.shield = 0;
  addLog(game, 'Sella marks the Gloom Brute — every ally hits it harder.', 'status');
  addLog(game, 'The Ash Husk lunges at Brann and misses — grove cover turned the shot (rolled 81 vs 64).', 'miss');
  addLog(game, 'Fenwick\'s ember bomb cracks the grove open: 5 damage to the Husk.', 'hit');
  addLog(game, 'Round 2 — Sella to move. The brute is marked and in range.', 'phase');
  makeCurrent(game, sella);
  return { game, mode: 'move', hover: { x: brute.x, y: brute.y }, banner: 'YOUR MOVE' };
}

// Forecast: mission 2, sapper aiming an ember bomb into the grove cluster.
function forecastShot() {
  const game = createGame(1, 23);
  game.round = 3;
  place(game, 'Brann', 5, 6, 21);
  place(game, 'Sella', 3, 6, 14);
  place(game, 'Odile', 7, 7, 18);
  const fenwick = place(game, 'Fenwick', 6, 7, 17);
  const husks = game.units.filter((u) => u.title === 'Ash Husk');
  husks[0].x = 6; husks[0].y = 4; husks[0].px = 6; husks[0].py = 4; husks[0].hp = 12;
  husks[1].x = 6; husks[1].y = 5; husks[1].px = 6; husks[1].py = 5; husks[1].hp = 15;
  const brute = place(game, 'Gloom Brute', 7, 4, 30);
  brute.marked = 1;
  place(game, 'Skitter', 2, 3, 12);
  game.units.filter((u) => u.title === 'Shade Skitter')[1]
    && Object.assign(game.units.filter((u) => u.title === 'Shade Skitter')[1],
      { x: 9, y: 3, px: 9, py: 3 });
  addLog(game, 'Odile wards Brann for 7 — the shield soaks damage first.', 'status');
  addLog(game, 'Sella shoots the Skitter from the ledge: hit for 8. High ground paid off.', 'hit');
  addLog(game, 'Fenwick lines up an ember bomb on the grove cluster…', 'phase');
  makeCurrent(game, fenwick);
  fenwick.hasMoved = true;
  return { game, mode: 'bomb', hover: { x: 6, y: 4 }, banner: null };
}

// Enemy turn: mission 3, the brute is mid-slam, burning spitter visible.
function enemyShot() {
  const game = createGame(2, 37);
  game.round = 4;
  place(game, 'Brann', 5, 4, 13);
  place(game, 'Sella', 2, 6, 17);
  place(game, 'Odile', 7, 6, 11);
  place(game, 'Fenwick', 8, 5, 15);
  const brutes = game.units.filter((u) => u.title === 'Gloom Brute');
  Object.assign(brutes[0], { x: 4, y: 3, px: 4, py: 3, hp: 22 });
  Object.assign(brutes[1], { x: 7, y: 3, px: 7, py: 3, hp: 31, marked: 2 });
  place(game, 'Spitter', 3, 2, 8);
  game.units.filter((u) => u.title === 'Cinder Spitter')[1]
    && Object.assign(game.units.filter((u) => u.title === 'Cinder Spitter')[1],
      { x: 9, y: 2, px: 9, py: 2, burning: 1 });
  place(game, 'Skitter', 4, 6, 12);
  game.units.filter((u) => u.title === 'Shade Skitter')[1]
    && Object.assign(game.units.filter((u) => u.title === 'Shade Skitter')[1],
      { x: 10, y: 5, px: 10, py: 5 });
  game.units.filter((u) => u.title === 'Ash Husk')
    .forEach((h, i) => Object.assign(h, { x: 5 + i, y: 5, px: 5 + i, py: 5, hp: 9 + i * 3 }));
  game.units.find((u) => u.name === 'Brann').shield = 4;
  game.units.find((u) => u.name === 'Odile').burning = 1;
  addLog(game, 'The Cinder Spitter spits burning slag at Odile — hit for 5, and she is burning.', 'hurt');
  addLog(game, 'Sella misses the marked brute — grove cover turned the shot (rolled 79 vs 74).', 'miss');
  addLog(game, 'Enemy turn — the Gloom Brute lumbers toward Brann…', 'phase');
  makeCurrent(game, brutes[0]);
  return { game, mode: 'enemy', hover: { x: 4, y: 3 }, banner: 'ENEMY TURN', bannerKind: 'enemy' };
}

// Victory: mission 3 cleared, end card over the stair.
function victoryShot() {
  const game = createGame(2, 41);
  game.round = 6;
  place(game, 'Brann', 5, 3, 16);
  place(game, 'Sella', 3, 4, 17);
  place(game, 'Odile', 7, 4, 14);
  place(game, 'Fenwick', 6, 5, 20);
  for (const u of game.units) if (u.side === 'wraith') { u.alive = false; u.hp = 0; }
  game.phase = 'won';
  game.stats = { dealt: 118, taken: 41, kills: 8, misses: 3 };
  addLog(game, 'Brann shoves the last brute onto the ember vent — gone in a flare.', 'hit');
  addLog(game, 'The kiln heart goes dark. The lanterns hold.', 'phase');
  return { game, mode: 'end', hover: { x: 5, y: 3 }, banner: null };
}

export function stagedShot(name) {
  switch (name) {
    case 'cover': return coverShot();
    case 'forecast': return forecastShot();
    case 'enemy': return enemyShot();
    case 'victory': return victoryShot();
    default: return null;
  }
}
