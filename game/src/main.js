// main.js — Sluicewardens game controller: initiative turn order, move-then-act
// activations, mission objectives, enemy playback, overlays and saved progress.
// The board is playable on first load: mission 1, fastest warden selected, ranges shown.
import { MISSIONS, missionByIndex, validateMissions } from './missions.js';
import { makeUnit, resetUnitSerial } from './units.js';
import { reachableTiles, attackTilesFrom, canAttack, unitAt, sluiceTiles, pathTo, manhattan } from './board.js';
import {
  forecastAttack, resolveAttack, useAbility, abilityTargets, abilityRange,
  refreshWet, currentShove, chainVictims,
} from './combat.js';
import { runEnemyTurn, runEngineerTurn } from './ai.js';
import { createRenderer } from './render.js';
import { attachInput, moveCursor } from './input.js';
import { makeRng, seedFromUrl } from './rng.js';
import { playSound, setMuted, isMuted, unlockAudio } from './audio.js';
import * as ui from './ui.js';
import { shotMissionIndex, applyShot } from './shots.js';

const canvas = document.getElementById('board');
const renderer = createRenderer(canvas);
const params = new URLSearchParams(location.search);
const shotId = params.get('shot');
const shotMode = shotId !== null;

let progress = loadProgress();
let state = null;
let rng = makeRng(seedFromUrl(20261214));
let selected = null;
let inspected = null;
let mode = 'move';
let hover = null;
let cursor = { x: 2, y: 4 };
let floats = [];
let bolts = [];
let shake = 0;
let busy = false;
let reachCache = null;

function loadProgress() {
  try {
    const raw = localStorage.getItem('sluicewardens-progress');
    if (raw) return { unlocked: 0, stars: {}, ...JSON.parse(raw) };
  } catch { /* private mode: progress simply does not persist */ }
  return { unlocked: 0, stars: {} };
}

function saveProgress() {
  if (shotMode) return;
  try {
    localStorage.setItem('sluicewardens-progress', JSON.stringify(progress));
    ui.setSaveNote('Progress saved on this device.');
  } catch { ui.setSaveNote('Progress cannot be saved in this browser.'); }
}

function buildOrder(units) {
  return units.filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed
      || (a.side === b.side ? a.uid.localeCompare(b.uid) : a.side === 'warden' ? -1 : 1));
}

export function startMission(index, seed) {
  const mission = missionByIndex(index);
  resetUnitSerial();
  rng = makeRng(seed === undefined ? seedFromUrl(20261214 + index * 977) : seed);
  const units = [];
  for (const [kind, x, y, name] of mission.wardens) units.push(makeUnit(kind, 'warden', x, y, name));
  for (const [kind, x, y, name] of mission.engineers) units.push(makeUnit(kind, 'warden', x, y, name));
  for (const [kind, x, y, name] of mission.enemies) units.push(makeUnit(kind, 'enemy', x, y, name));
  state = {
    mission, missionIndex: index, grid: mission.map, units,
    order: [], turnIndex: 0, round: 1, log: [], over: false, won: false,
    endReason: '', holdCount: 0, sluice: sluiceTiles(mission.map),
  };
  for (const unit of units) refreshWet(state, unit);
  state.order = buildOrder(units);
  state.log = [mission.intro, 'Turn order runs by Speed — the strip above the board is the whole round.'];
  selected = null; inspected = null; mode = 'move'; hover = null;
  floats = []; bolts = []; shake = 0; busy = false; reachCache = null;
  renderer.invalidateTerrain();
  ui.hideOverlay();
  refreshPanels();
  beginActivation();
}

function activeUnit() {
  return state.order[state.turnIndex] || null;
}

function pushLog(text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 14);
}

function processEvents(events) {
  const now = performance.now();
  for (const event of events) {
    if (event.type === 'log') pushLog(event.text);
    else if (event.type === 'float') floats.push({ ...event, born: now });
    else if (event.type === 'bolt') bolts.push({ ...event, born: now });
    else if (event.type === 'shake') shake = Math.max(shake, event.amount);
    else if (event.type === 'sound' && !shotMode) playSound(event.name);
  }
  refreshPanels();
}

function refreshPanels() {
  if (!state) return;
  ui.renderMissionBanner(state);
  ui.renderTurnStrip(state, activeUnit());
  ui.renderLog(state);
  const shown = inspected || selected || activeUnit();
  ui.renderUnitPanel(state, shown, mode);
  const active = activeUnit();
  const playerTurn = !state.over && !busy && active && active.side === 'warden' && active.kind !== 'engineer';
  ui.setActionButtonsEnabled(playerTurn, Boolean(active && active.ability && active.cooldown === 0));
  updateForecast();
}

function currentReach() {
  const active = activeUnit();
  if (!active || active.side !== 'warden' || active.hasMoved || state.over) return null;
  const key = `${active.uid}:${active.x},${active.y}:${state.units.filter((u) => u.alive).length}`;
  if (reachCache && reachCache.key === key) return reachCache.reach;
  const reach = reachableTiles(state, active);
  reachCache = { key, reach };
  return reach;
}

function updateForecast() {
  if (state.over) {
    ui.renderForecast(state, null, null, null, state.won
      ? '<b>Mission complete.</b> Pick the next mission, or replay for three stars.'
      : '<b>Mission failed.</b> Retry with the forecast open and the terrain on your side.');
    return;
  }
  const active = activeUnit();
  const attacker = active && active.side === 'warden' && active.kind !== 'engineer' ? active : selected;
  const target = hover ? unitAt(state.units, hover.x, hover.y) : null;
  if (mode === 'ability' && attacker && attacker.ability) {
    if (target && abilityTargets(state, attacker).includes(target)) {
      const note = abilityForecastNote(attacker, target);
      if (target.side === 'enemy' && attacker.kind === 'bellringer') {
        ui.renderForecast(state, attacker, target, forecastAttack(state, attacker, target, { piercing: true }), note);
      } else {
        ui.renderForecast(state, null, null, null, note);
      }
      return;
    }
    ui.renderForecast(state, null, null, null,
      `<b>${attacker.ability}</b> (range ${abilityRange(attacker)}): ${attacker.abilityText} Click a gold-ringed target.`);
    return;
  }
  if (attacker && target && target.side === 'enemy') {
    if (canAttack(state, attacker, target)) {
      ui.renderForecast(state, attacker, target, forecastAttack(state, attacker, target));
    } else {
      const dist = manhattan(attacker, target);
      ui.renderForecast(state, null, null, null,
        `${target.name} is ${dist} tiles away; ${ui.shortName(attacker)} reaches ${attacker.range}. Move into the red brackets first — blue tiles are this turn's move.`);
    }
    return;
  }
  if (attacker && target && target.side === 'warden' && attacker.kind === 'gearwright') {
    ui.renderForecast(state, null, null, null,
      `<b>Mend &amp; Plate:</b> heal ${target.name} for 10 and grant 6 shield. Press Ability, then click them.`);
    return;
  }
  ui.renderForecast(state, null, null, null, null);
}

function abilityForecastNote(attacker, target) {
  if (attacker.kind === 'tidecaller') {
    const victims = chainVictims(state, target);
    return `<b>Chain Current</b> will arc through ${victims.length} enem${victims.length === 1 ? 'y' : 'ies'}: ${victims.map((v) => v.name).join(' → ')}. Wet enemies conduct the bolt.`;
  }
  if (attacker.kind === 'harpooner') {
    return `<b>Lantern Mark:</b> every warden gains +25 hit and +4 damage against ${target.name} for 2 rounds. Then pierce it.`;
  }
  if (attacker.kind === 'breakwater') {
    return `<b>Bulwark Shove:</b> push ${target.name} 2 tiles. Currents, floodwater and walls add bonus damage. You gain 6 shield.`;
  }
  if (attacker.kind === 'runner') {
    return `<b>Undertow Dash:</b> dash beside ${target.name} and drag it 1 tile toward the flood.`;
  }
  if (attacker.kind === 'gearwright') {
    return `<b>Mend &amp; Plate:</b> ${target.name} heals 10 and gains 6 shield.`;
  }
  if (attacker.kind === 'bellringer') {
    return target.marked > 0
      ? `<b>Piercing Peal:</b> ${target.name} is marked — +6 damage, cover ignored, splash to neighbours.`
      : `<b>Piercing Peal:</b> splash damage around ${target.name}. Mark it first for +6.`;
  }
  return attacker.abilityText;
}

function beginActivation() {
  if (!state || state.over) return;
  let unit = activeUnit();
  let guard = 0;
  while (unit && !unit.alive && guard < 40) {
    state.turnIndex += 1;
    if (state.turnIndex >= state.order.length) { if (!newRound()) return; }
    unit = activeUnit();
    guard += 1;
  }
  if (!unit) return;
  selected = unit.side === 'warden' ? unit : null;
  inspected = null;
  mode = 'move';
  reachCache = null;
  cursor = { x: unit.x, y: unit.y };
  const events = [];
  currentShove(state, unit, events);
  if (events.length) processEvents(events);
  if (checkEnd()) return;
  if (!unit.alive) { endActivation(); return; }
  refreshPanels();
  if (shotMode) return;
  if (unit.kind === 'engineer') {
    busy = true;
    setTimeout(() => {
      const ev = [];
      runEngineerTurn(state, unit, ev, state.sluice);
      processEvents(ev);
      markEngineersSafe();
      busy = false;
      if (!checkEnd()) endActivation();
    }, 620);
  } else if (unit.side === 'enemy') {
    busy = true;
    ui.showToast(`${unit.name} acts…`);
    setTimeout(() => {
      const ev = [];
      runEnemyTurn(state, unit, rng, ev);
      processEvents(ev);
      busy = false;
      if (!checkEnd()) endActivation();
    }, 680);
  } else {
    playSound('turn');
    ui.showToast(`${ui.shortName(unit)} to act — move, then strike`);
  }
}

function endActivation() {
  const unit = activeUnit();
  if (unit) unit.hasActed = true;
  if (checkEnd()) return;
  state.turnIndex += 1;
  if (state.turnIndex >= state.order.length) {
    if (!newRound()) return;
  }
  beginActivation();
}

function newRound() {
  // Hold objective is judged at the round boundary.
  if (state.mission.objectiveType === 'hold' && !state.over) {
    const enemyOnSluice = state.units.some((u) => u.alive && u.side === 'enemy'
      && state.sluice.some((s) => s.x === u.x && s.y === u.y));
    if (enemyOnSluice) {
      pushLog('A rust-born stands on the wheel — the hold does not advance this round. Shove it off!');
      ui.showToast('Enemy on the sluice — hold stalled!');
    } else {
      state.holdCount += 1;
      pushLog(`The great wheel turns: held ${state.holdCount}/${state.mission.holdRounds} rounds.`);
    }
    if (checkEnd()) return false;
  }
  state.round += 1;
  for (const unit of state.units) {
    unit.hasMoved = false;
    unit.hasActed = false;
    unit.summonedThisRound = false;
    if (unit.cooldown > 0) unit.cooldown -= 1;
    if (unit.marked > 0) unit.marked -= 1;
    refreshWet(state, unit);
  }
  state.order = buildOrder(state.units);
  state.turnIndex = 0;
  pushLog(`— Round ${state.round} —`);
  refreshPanels();
  return true;
}

function markEngineersSafe() {
  for (const unit of state.units) {
    if (unit.kind === 'engineer' && unit.alive
      && state.sluice.some((s) => s.x === unit.x && s.y === unit.y)) {
      unit.safe = true;
      unit.alive = false;
      pushLog(`${unit.name} is safe at the sluice!`);
      floats.push({ x: unit.x, y: unit.y, text: 'SAFE', color: '#8fe388', born: performance.now() });
      playSound('mend');
    }
  }
}

function checkEnd() {
  if (!state || state.over) return state ? state.over : false;
  const wardensAlive = state.units.some((u) => u.alive && u.side === 'warden' && u.kind !== 'engineer');
  const enemiesAlive = state.units.some((u) => u.alive && u.side === 'enemy');
  const boss = state.units.find((u) => u.boss);
  const engineers = state.units.filter((u) => u.kind === 'engineer');
  let won = null;
  let reason = '';
  if (state.mission.objectiveType === 'boss' && boss && !boss.alive) {
    won = true; reason = 'The Mother of Currents cracks, sighs, and sinks beneath her own flood.';
  } else if (state.mission.objectiveType === 'rescue' && engineers.length && engineers.every((u) => u.safe)) {
    won = true; reason = 'Both engineers crank the east lock shut. The canal settles.';
  } else if (state.mission.objectiveType === 'hold' && state.holdCount >= state.mission.holdRounds) {
    won = true; reason = 'The great wheel completes its turn and the lower city stays dry.';
  } else if (!enemiesAlive) {
    won = true; reason = 'Every rust-born invader is swept back into the flood.';
  } else if (state.mission.objectiveType === 'rescue' && engineers.some((u) => !u.alive && !u.safe)) {
    won = false; reason = 'An engineer was lost to the rust-born. The east lock stays open.';
  } else if (!wardensAlive) {
    won = false; reason = 'The last tide-warden falls. The canals belong to the rust-born tonight.';
  }
  if (won === null) return false;
  state.over = true;
  state.won = won;
  state.endReason = reason;
  busy = false;
  playSound(won ? 'win' : 'lose');
  const stars = computeStars();
  if (won && !shotMode) {
    progress.unlocked = Math.max(progress.unlocked, Math.min(MISSIONS.length - 1, state.missionIndex + 1));
    progress.stars[state.mission.id] = Math.max(progress.stars[state.mission.id] || 0, stars);
    saveProgress();
  }
  pushLog(reason);
  refreshPanels();
  ui.showOverlay(ui.endHtml(state, stars, state.missionIndex < MISSIONS.length - 1));
  bindOverlayButtons();
  return true;
}

function computeStars() {
  if (!state.won) return 0;
  const fallen = state.units.filter((u) => u.side === 'warden' && u.kind !== 'engineer' && !u.alive).length;
  if (fallen === 0 && state.round <= 7) return 3;
  if (fallen <= 1) return 2;
  return 1;
}

function playerCanAct() {
  const active = activeUnit();
  return !state.over && !busy && active && active.side === 'warden' && active.kind !== 'engineer' && active.alive;
}

function doMove(unit, tile) {
  unit.x = tile.x; unit.y = tile.y;
  unit.hasMoved = true;
  refreshWet(state, unit);
  reachCache = null;
  playSound('move');
  pushLog(`${ui.shortName(unit)} moves${unit.wet ? ' into the flood — wet, and conducting' : ''}. Now strike, use an ability, or wait.`);
  refreshPanels();
}

function doAttack(unit, target) {
  const events = [];
  resolveAttack(state, unit, target, rng, events);
  processEvents(events);
  endActivation();
}

function doAbility(unit, target) {
  const events = [];
  if (useAbility(state, unit, target, rng, events)) {
    processEvents(events);
    mode = 'move';
    endActivation();
  }
}

function onTile(tile) {
  cursor = tile;
  ui.renderTerrainPanel(state, tile.x, tile.y);
  if (ui.overlayVisible() || busy || state.over) {
    inspected = unitAt(state.units, tile.x, tile.y);
    refreshPanels();
    return;
  }
  const active = activeUnit();
  const clicked = unitAt(state.units, tile.x, tile.y);
  if (!playerCanAct()) {
    inspected = clicked;
    refreshPanels();
    return;
  }
  if (clicked && clicked !== active) {
    if (mode === 'ability' && abilityTargets(state, active).includes(clicked)) {
      doAbility(active, clicked);
      return;
    }
    if (clicked.side === 'enemy' && canAttack(state, active, clicked)) {
      doAttack(active, clicked);
      return;
    }
    inspected = clicked;
    hover = tile;
    playSound('select');
    refreshPanels();
    return;
  }
  if (clicked === active) {
    inspected = null;
    mode = 'move';
    refreshPanels();
    return;
  }
  const reach = currentReach();
  if (reach && !active.hasMoved) {
    const dest = reach.tiles.find((t) => t.x === tile.x && t.y === tile.y);
    if (dest && (dest.x !== active.x || dest.y !== active.y)) {
      doMove(active, dest);
      return;
    }
  }
  inspected = null;
  refreshPanels();
}

function onHover(tile) {
  hover = tile;
  if (tile) ui.renderTerrainPanel(state, tile.x, tile.y);
  updateForecast();
}

function onAction(action) {
  if (action === 'help') { openHelp(); return; }
  if (action === 'mute') { toggleMute(); return; }
  if (action === 'restart') { startMission(state.missionIndex); return; }
  if (action.startsWith('cursor-')) {
    cursor = moveCursor(cursor, action);
    hover = cursor;
    ui.renderTerrainPanel(state, cursor.x, cursor.y);
    updateForecast();
    return;
  }
  if (action === 'confirm') { onTile(cursor); return; }
  if (action === 'cancel') {
    if (ui.overlayVisible()) ui.hideOverlay();
    mode = 'move'; inspected = null;
    refreshPanels();
    return;
  }
  if (!playerCanAct()) return;
  const active = activeUnit();
  if (action === 'ability') {
    if (active.ability && active.cooldown === 0) {
      mode = mode === 'ability' ? 'move' : 'ability';
      playSound('select');
      refreshPanels();
    } else if (active.ability) {
      ui.showToast(`${active.ability} ready in ${active.cooldown} round${active.cooldown === 1 ? '' : 's'}`);
    }
  }
  if (action === 'wait') {
    pushLog(`${ui.shortName(active)} waits, watching the water.`);
    endActivation();
  }
  if (action === 'inspect-next') {
    const enemies = state.units.filter((u) => u.alive && u.side === 'enemy');
    if (enemies.length) {
      const idx = enemies.indexOf(inspected);
      inspected = enemies[(idx + 1) % enemies.length];
      hover = { x: inspected.x, y: inspected.y };
      cursor = hover;
      refreshPanels();
    }
  }
}

function toggleMute() {
  setMuted(!isMuted());
  ui.setSoundLabel(isMuted());
  if (!isMuted()) playSound('select');
}

function openHelp() {
  ui.showOverlay(ui.helpHtml());
  bindOverlayButtons();
}

function openMissions() {
  ui.showOverlay(ui.missionSelectHtml(MISSIONS, progress));
  bindOverlayButtons();
}

function bindOverlayButtons() {
  document.querySelectorAll('#overlay [data-mission]').forEach((button) => {
    button.addEventListener('click', () => startMission(Number(button.dataset.mission)));
  });
  document.querySelectorAll('#overlay [data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.action;
      if (action === 'close') ui.hideOverlay();
      if (action === 'restart') startMission(state.missionIndex);
      if (action === 'next') startMission(Math.min(MISSIONS.length - 1, state.missionIndex + 1));
      if (action === 'missions') openMissions();
    });
  });
}

function viewState(now) {
  const active = activeUnit();
  const playerTurn = playerCanAct();
  const reach = playerTurn ? currentReach() : null;
  let pathTiles = [];
  if (reach && hover && !active.hasMoved) {
    const dest = reach.tiles.find((t) => t.x === hover.x && t.y === hover.y);
    if (dest) pathTiles = pathTo(reach, active, hover.x, hover.y);
  }
  floats = floats.filter((f) => now - f.born < 1500);
  bolts = bolts.filter((b) => now - b.born < 650);
  for (const unit of state.units) if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - 0.06);
  shake = Math.max(0, shake - 0.55);
  return {
    time: shotMode ? 4200 : now,
    active,
    selected: inspected || selected || active,
    moveTiles: reach && !active.hasMoved ? reach.tiles.filter((t) => !(t.x === active.x && t.y === active.y)) : [],
    attackTiles: playerTurn && mode !== 'ability' ? attackTilesFrom(state, active, active.x, active.y) : [],
    abilityTargets: playerTurn && mode === 'ability' ? abilityTargets(state, active) : [],
    hover, cursor, floats, bolts, shake: shotMode ? 0 : shake,
    pathTiles, pathFrom: active,
  };
}

function frame(now) {
  if (state) renderer.draw(state, viewState(now));
  requestAnimationFrame(frame);
}

// --- boot -------------------------------------------------------------------
const problems = validateMissions();
if (problems.length) console.warn('mission data problems', problems);

document.getElementById('btn-missions').addEventListener('click', openMissions);
document.getElementById('btn-help').addEventListener('click', openHelp);
document.getElementById('btn-sound').addEventListener('click', toggleMute);
document.getElementById('btn-restart').addEventListener('click', () => startMission(state.missionIndex));
document.getElementById('btn-wait').addEventListener('click', () => onAction('wait'));
document.getElementById('btn-ability').addEventListener('click', () => onAction('ability'));
document.getElementById('btn-attack').addEventListener('click', () => {
  mode = 'move';
  ui.showToast('Click a red-bracketed enemy to strike');
  refreshPanels();
});
attachInput(canvas, { onTile, onHover, onAction });
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });
ui.setSoundLabel(false);
if (progress.unlocked > 0) ui.setSaveNote(`Progress saved · ${progress.unlocked + 1} missions unlocked.`);

if (shotMode) {
  startMission(shotMissionIndex(shotId), 424242);
  const shot = applyShot(state, shotId, { buildOrder });
  selected = shot.selected || selected;
  inspected = shot.inspected || null;
  mode = shot.mode || 'move';
  hover = shot.hover || null;
  cursor = hover || cursor;
  floats = (shot.floats || []).map((f, i) => ({ ...f, born: 4200 - 260 - i * 90 }));
  bolts = (shot.bolts || []).map((b) => ({ ...b, born: 4200 - 180 }));
  if (shot.toast) ui.showToast(shot.toast, true);
  if (shot.overlay === 'victory') {
    ui.showOverlay(ui.endHtml(state, 3, true));
    bindOverlayButtons();
  }
  refreshPanels();
  if (shot.toast) ui.showToast(shot.toast, true);
} else {
  const requested = Number(params.get('mission'));
  startMission(Number.isFinite(requested) && requested >= 0 && requested < MISSIONS.length ? requested : 0);
}
requestAnimationFrame(frame);
