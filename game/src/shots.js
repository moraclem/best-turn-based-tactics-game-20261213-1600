// shots.js — deterministic mid-battle scenes for screenshots (?shot=1..4).
// Each scene is a real, reachable game state: units moved, marked, wounded and
// queued in initiative order exactly as play would leave them. Nothing is faked
// for the camera that the rules could not produce.
import { refreshWet } from './combat.js';

export function shotMissionIndex(shotId) {
  return { 1: 0, 2: 2, 3: 4, 4: 1 }[shotId] ?? 0;
}

function find(state, kind, occurrence = 0) {
  return state.units.filter((u) => u.kind === kind)[occurrence] || null;
}

function place(state, unit, x, y, hp) {
  if (!unit) return unit;
  unit.x = x; unit.y = y;
  if (hp !== undefined) unit.hp = hp;
  refreshWet(state, unit);
  return unit;
}

function setActive(state, buildOrder, unit, round) {
  state.round = round;
  state.order = buildOrder(state.units);
  const index = state.order.indexOf(unit);
  state.turnIndex = Math.max(0, index);
  state.order.forEach((u, i) => {
    u.hasActed = i < state.turnIndex;
    u.hasMoved = false;
  });
  unit.hasActed = false;
  unit.hasMoved = false;
}

function logLines(state, lines) {
  state.log = [...lines, ...state.log].slice(0, 14);
}

function sceneCover(state, buildOrder) {
  // Mission 1, round 3: the mark is on the Brute and the Harpooner is about to cash it.
  const harpooner = place(state, find(state, 'harpooner'), 5, 4, 19);
  place(state, find(state, 'breakwater'), 6, 4, 27);
  place(state, find(state, 'runner'), 7, 5, 21);
  place(state, find(state, 'tidecaller'), 4, 6, 20);
  place(state, find(state, 'gearwright'), 3, 7, 22);
  place(state, find(state, 'bellringer'), 2, 4, 19);
  const brute = place(state, find(state, 'brute'), 8, 4, 18);
  brute.marked = 2;
  place(state, find(state, 'skitter', 0), 9, 2, 9);
  place(state, find(state, 'skitter', 1), 10, 6, 14);
  place(state, find(state, 'spitter', 0), 11, 3, 17);
  place(state, find(state, 'spitter', 1), 12, 6, 12);
  place(state, find(state, 'lurker'), 7, 6, 15);
  place(state, find(state, 'harrier'), 10, 7, 18);
  find(state, 'breakwater').shield = 6;
  setActive(state, buildOrder, harpooner, 3);
  logLines(state, [
    'Ivo lantern-marks the Bilge Brute: +25 hit, +4 damage from every warden.',
    'Mara shoves the Canal Lurker into the flood (+2 damage) and gains 6 shield.',
    '— Round 3 —',
  ]);
  return {
    selected: harpooner, hover: { x: brute.x, y: brute.y }, mode: 'move',
    toast: 'Ivo to act — the mark is on. Strike the Brute!',
    floats: [{ x: brute.x, y: brute.y, text: 'MARKED', color: '#ffd166' }],
  };
}

function sceneChain(state, buildOrder) {
  // Mission 3, round 2: wet enemies clustered in the reeds, Chain Current armed.
  const tidecaller = place(state, find(state, 'tidecaller'), 4, 5, 20);
  place(state, find(state, 'breakwater'), 2, 4, 31);
  place(state, find(state, 'harpooner'), 1, 2, 22);
  place(state, find(state, 'gearwright'), 2, 7, 24);
  place(state, find(state, 'runner'), 5, 4, 18);
  place(state, find(state, 'bellringer'), 0, 5, 19);
  place(state, find(state, 'engineer', 0), 6, 4, 16);
  place(state, find(state, 'engineer', 1), 6, 5, 13);
  const lurker = place(state, find(state, 'lurker', 0), 5, 3, 14);
  place(state, find(state, 'lurker', 1), 8, 4, 20);
  place(state, find(state, 'skitter', 0), 7, 3, 11);
  place(state, find(state, 'skitter', 1), 11, 8, 14);
  place(state, find(state, 'spitter'), 10, 3, 17);
  place(state, find(state, 'revenant'), 9, 6, 24);
  place(state, find(state, 'harrier'), 8, 1, 18);
  place(state, find(state, 'sapper'), 12, 5, 16);
  for (const unit of state.units) refreshWet(state, unit);
  setActive(state, buildOrder, tidecaller, 2);
  logLines(state, [
    'Nia drags the Cinder Skitter into the reed bed — now it conducts.',
    'Engineer Wren hurries toward the sluice.',
    '— Round 2 —',
  ]);
  return {
    selected: tidecaller, hover: { x: lurker.x, y: lurker.y }, mode: 'ability',
    toast: 'Sef to act — Chain Current will arc through the wet!',
    bolts: [{ x: lurker.x, y: lurker.y }],
    floats: [{ x: lurker.x, y: lurker.y, text: 'WET ×3', color: '#7dd7ff' }],
  };
}

function sceneBoss(state, buildOrder) {
  // Mission 5, round 4: the Mother is marked and the Bellringer is about to pierce her.
  const bellringer = place(state, find(state, 'bellringer'), 5, 3, 16);
  place(state, find(state, 'breakwater'), 6, 4, 24);
  place(state, find(state, 'harpooner'), 3, 2, 19);
  place(state, find(state, 'tidecaller'), 3, 7, 20);
  place(state, find(state, 'gearwright'), 4, 6, 21);
  place(state, find(state, 'runner'), 6, 6, 15);
  const mother = place(state, find(state, 'mother'), 9, 4, 41);
  mother.marked = 2;
  place(state, find(state, 'aegis'), 8, 3, 20);
  place(state, find(state, 'revenant'), 11, 6, 18);
  place(state, find(state, 'lurker'), 7, 6, 12);
  place(state, find(state, 'spitter'), 12, 2, 17);
  place(state, find(state, 'sapper'), 12, 7, 16);
  place(state, find(state, 'skitter'), 10, 8, 8);
  place(state, find(state, 'harrier'), 11, 1, 18);
  find(state, 'aegis').shield = 7;
  find(state, 'breakwater').shield = 6;
  setActive(state, buildOrder, bellringer, 4);
  logLines(state, [
    'The MOTHER OF CURRENTS heaves — a cinder skitter claws out of the flood!',
    'Ivo lantern-marks the MOTHER OF CURRENTS.',
    '— Round 4 —',
  ]);
  return {
    selected: bellringer, hover: { x: mother.x, y: mother.y }, mode: 'ability',
    toast: 'Old Toll to act — pierce the marked Mother!',
    floats: [{ x: mother.x, y: mother.y, text: 'MARKED', color: '#ffd166' }],
  };
}

function sceneVictory(state, buildOrder) {
  // Mission 2 held: the wheel has turned, wardens stand around the sluice.
  place(state, find(state, 'breakwater'), 6, 4, 22);
  place(state, find(state, 'harpooner'), 4, 3, 19);
  place(state, find(state, 'tidecaller'), 8, 6, 17);
  place(state, find(state, 'gearwright'), 6, 6, 24);
  place(state, find(state, 'runner'), 7, 4, 14);
  place(state, find(state, 'bellringer'), 3, 4, 19);
  const survivors = ['skitter', 'brute'];
  for (const unit of state.units) {
    if (unit.side === 'enemy' && !survivors.includes(unit.kind)) {
      unit.alive = false; unit.hp = 0;
    }
  }
  place(state, find(state, 'brute'), 11, 4, 9);
  const skitter = place(state, find(state, 'skitter', 0), 12, 8, 5);
  find(state, 'skitter', 1).alive = false;
  find(state, 'skitter', 1).hp = 0;
  state.holdCount = 4;
  state.round = 5;
  state.over = true;
  state.won = true;
  state.endReason = 'The great wheel completes its turn and the lower city stays dry.';
  state.order = buildOrder(state.units);
  state.turnIndex = 0;
  logLines(state, [
    'The great wheel turns: held 4/4 rounds.',
    'Mara shoves the Bilge Brute into the sluice current (+4 damage).',
  ]);
  return {
    selected: find(state, 'breakwater'), hover: { x: skitter.x, y: skitter.y },
    mode: 'move', overlay: 'victory',
  };
}

export function applyShot(state, shotId, helpers) {
  const scenes = { 1: sceneCover, 2: sceneChain, 3: sceneBoss, 4: sceneVictory };
  const scene = scenes[shotId] || sceneCover;
  return scene(state, helpers.buildOrder);
}
