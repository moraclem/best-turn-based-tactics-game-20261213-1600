// SUNSTEP WARDENS controller: owns the battle state, the HUD, ability
// targeting, enemy pacing, overlays, and the deterministic ?shot= scenes
// used for the entry screenshots. Rules live in board/combat/ai; pixels
// live in render.js; this file is the conductor.

import { MISSIONS } from './missions.js';
import { HERO_CLASSES, ABILITIES, CLASS_ABILITIES } from './units.js';
import { tileAt, surfaceName, isFlooded } from './terrain.js';
import {
  createBattle, activeUnit, unitAt, unitById, movementRange, pathTo,
  attackTiles, manhattan, advanceActivation, checkObjective, starRating,
  pushLog, addFloater, refreshSoak,
} from './board.js';
import { forecastAttack, resolveAttack, resolveSupport, toggleGate, dealDamage } from './combat.js';
import { playEnemyActivation } from './ai.js';
import { drawScene, pixelToTile } from './render.js';
import { bindInput } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261214;
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const els = Object.fromEntries(
  ['objectiveBanner', 'initiativeStrip', 'activeCard', 'actionButtons', 'battleLog',
   'forecastCard', 'toast', 'overlay', 'overlayCard', 'endTurnBtn', 'soundBtn']
    .map(id => [id, document.getElementById(id)]));

let missionIndex = Math.min(MISSIONS.length - 1, Math.max(0, Number(params.get('mission')) || 0));
let state = null;
let hoverTile = null;
let cursorTile = null;
let enemyTimer = null;
let progress = loadProgress();

function loadProgress() {
  try { return JSON.parse(localStorage.getItem('sunstep-progress')) || { stars: {}, unlocked: 1 }; }
  catch { return { stars: {}, unlocked: 1 }; }
}
function saveProgress() {
  try { localStorage.setItem('sunstep-progress', JSON.stringify(progress)); } catch { /* private mode */ }
}

function startMission(index) {
  missionIndex = index;
  clearTimeout(enemyTimer);
  state = createBattle(MISSIONS[index], seed + index * 101);
  hoverTile = null;
  cursorTile = tileAt(state.board, activeUnit(state).x, activeUnit(state).y);
  hideOverlay();
  showToast(`${MISSIONS[index].title}\n${MISSIONS[index].objective.text}`, 1900);
  sfx.turn();
  refreshHud();
  maybePlayEnemy();
}

// ---- view model for the renderer --------------------------------------
function currentView() {
  const unit = activeUnit(state);
  const view = { moveRange: null, attackSet: null, path: null, hover: hoverTile || cursorTile, targetTile: null };
  if (!unit || state.over || unit.side !== 'hero') return view;
  const ability = ABILITIES[state.selectedAbility];
  if (!unit.moved && ability.kind !== 'dash') view.moveRange = movementRange(state, unit);
  if (ability.kind === 'dash' && !unit.acted) view.moveRange = movementRange(state, unit, 3);
  if (!unit.acted && ['attack', 'mark', 'pierce'].includes(ability.kind)) {
    const range = ability.range > 0 ? ability.range : unit.range;
    view.attackSet = new Set(attackTiles(state, unit, range).map(t => `${t.x},${t.y}`));
  }
  const focus = hoverTile || cursorTile;
  if (focus && view.moveRange && view.moveRange.has(`${focus.x},${focus.y}`)) {
    view.path = pathTo(view.moveRange, focus.x, focus.y);
  }
  if (focus && unitAt(state, focus.x, focus.y) && unitAt(state, focus.x, focus.y).side === 'enemy') {
    view.targetTile = focus;
  }
  return view;
}

// ---- HUD ---------------------------------------------------------------
function refreshHud() {
  els.objectiveBanner.textContent =
    `${state.mission.title} · Round ${state.round} · ${state.mission.objective.text}`;
  els.initiativeStrip.innerHTML = state.queue.map(id => {
    const u = unitById(state, id);
    const cls = ['initChip', u.side, id === state.activeId ? 'active' : '',
      !u.alive ? 'dead' : state.queue.indexOf(id) < state.queue.indexOf(state.activeId) ? 'done' : ''].join(' ');
    return `<div class="${cls}"><b>${u.side === 'hero' ? u.name : u.title}</b>${u.title} · HP ${u.hp}${u.soaked ? ' 💧' : ''}</div>`;
  }).join('');
  const unit = activeUnit(state);
  if (unit) {
    const tile = tileAt(state.board, unit.x, unit.y);
    els.activeCard.innerHTML =
      `<div class="who" style="color:${unit.color}">${unit.side === 'hero' ? unit.name : unit.title}</div>` +
      `<div>${unit.title} · ▲${tile.elev} ${surfaceName(state.board, tile)}${unit.soaked ? ' · 💧 soaked' : ''}${unit.marked ? ' · ◎ marked' : ''}</div>` +
      `<div class="hpBar"><div class="hpFill" style="width:${100 * unit.hp / unit.maxHp}%"></div></div>` +
      `<div>HP ${unit.hp}/${unit.maxHp}${unit.shield ? ` · 🛡${unit.shield}` : ''} · move ${unit.move + unit.bonusMove} · range ${unit.range} · dmg ${unit.dmg}</div>` +
      `<div>${unit.side === 'hero' ? (unit.moved ? 'moved ✓' : 'can move') + ' · ' + (unit.acted ? 'acted ✓' : 'can act') : 'invader is thinking…'}</div>`;
  }
  renderActionButtons(unit);
  els.battleLog.innerHTML = state.log.slice(0, 9).map(line => `<li>${line}</li>`).join('');
  updateForecast();
}

function renderActionButtons(unit) {
  if (!unit || unit.side !== 'hero' || state.over) {
    els.actionButtons.innerHTML = '<div class="actionBtn">Enemy activation…</div>';
    els.endTurnBtn.disabled = true;
    return;
  }
  els.endTurnBtn.disabled = false;
  els.actionButtons.innerHTML = CLASS_ABILITIES[unit.kind].map((id, i) => {
    const a = ABILITIES[id];
    const range = a.range > 0 ? a.range : unit.range;
    return `<button class="actionBtn ${state.selectedAbility === id ? 'selected' : ''}" data-ability="${id}" ${unit.acted ? 'disabled' : ''}>` +
      `${i + 1}. ${a.label} <small>range ${a.kind === 'rally' ? 'adjacent' : range} · ${a.text}</small></button>`;
  }).join('');
  for (const btn of els.actionButtons.querySelectorAll('button')) {
    btn.addEventListener('click', () => selectAbility(btn.dataset.ability));
  }
}

function selectAbility(id) {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero' || unit.acted) return;
  state.selectedAbility = id;
  sfx.select();
  if (id === 'rally') {
    resolveSupport(state, unit, unit, 'rally');
    unit.acted = true;
    afterHeroAction();
    return;
  }
  refreshHud();
}

// Forecast card follows the hovered enemy (or gate / ally for support).
function updateForecast() {
  const unit = activeUnit(state);
  const focus = hoverTile || cursorTile;
  const card = els.forecastCard;
  if (!unit || unit.side !== 'hero' || !focus || state.over) { card.hidden = true; return; }
  const target = unitAt(state, focus.x, focus.y);
  const abilityId = state.selectedAbility;
  const ability = ABILITIES[abilityId];
  if (ability.kind === 'gate' && focus.surf === 'g') {
    card.hidden = false;
    card.innerHTML = `<h3>🌊 ${['Upper', 'Middle', 'Lower'][focus.gateBand]} floodgate — ${focus.gateOpen ? 'OPEN' : 'SHUT'}</h3>` +
      `<div>${focus.gateOpen ? 'Close it: the band drains to mud &amp; reed cover.' : 'Open it: every ▲0–1 tile in the band floods — slow, soaking, lightning-ready.'}</div>` +
      `<div class="mod">Click to work the gate (range 2).</div>`;
    return;
  }
  if (!target) { card.hidden = true; return; }
  if (['heal', 'shield'].includes(ability.kind) && target.side === 'hero') {
    card.hidden = false;
    card.innerHTML = `<h3>${ability.label} → ${target.name}</h3><div class="big">${ability.kind === 'heal' ? `✚ +${Math.min(ability.amount, target.maxHp - target.hp)} HP` : `🛡 +${ability.amount} shield`}</div><div>Click to confirm.</div>`;
    return;
  }
  if (target.side !== 'enemy' || !['attack', 'mark', 'pierce'].includes(ability.kind)) { card.hidden = true; return; }
  if (ability.kind === 'mark') {
    card.hidden = false;
    card.innerHTML = `<h3>◎ Mark ${target.title}</h3><div class="big">+15 hit · +3 dmg</div><div>For every warden, until it falls. Click to confirm.</div>`;
    return;
  }
  const fc = forecastAttack(state, unit, target, abilityId === 'pierce' ? 'strike' : abilityId);
  card.hidden = false;
  card.innerHTML =
    `<h3>${ability.label} → ${target.title}</h3>` +
    `<div class="big">${fc.reachOk ? `${fc.hit}% hit · ${fc.dmg} dmg` : 'out of reach'}</div>` +
    `<div>Target HP ${target.hp}/${target.maxHp}${target.shield ? ` · 🛡${target.shield}` : ''} · ▲${tileAt(state.board, target.x, target.y).elev} ${surfaceName(state.board, tileAt(state.board, target.x, target.y))}${target.soaked ? ' · 💧 soaked' : ''}</div>` +
    fc.mods.map(m => `<div class="${m.good ? 'mod' : 'bad'}">${m.good ? '▲' : '▼'} ${m.label}: ${m.value}</div>`).join('') +
    (fc.fallNote ? `<div class="mod">${fc.fallNote}</div>` : '') +
    (ability.kind === 'pierce' ? '<div class="mod">Pierces every enemy in this line.</div>' : '') +
    `<div>${fc.reachOk ? 'Click to confirm.' : `Move closer (reach ${fc.reach}, distance ${fc.dist}).`}</div>`;
}

// ---- player actions ----------------------------------------------------
function tryMove(unit, tile, budget = null) {
  const range = movementRange(state, unit, budget);
  if (!range.has(`${tile.x},${tile.y}`)) return false;
  const fromElev = tileAt(state.board, unit.x, unit.y).elev;
  unit.x = tile.x; unit.y = tile.y;
  refreshSoak(state);
  const drop = fromElev - tile.elev;
  if (drop >= 2) {
    addFloater(state, unit.x, unit.y, `⬇ rough landing -${(drop - 1) * 2}`, '#ffd94d');
    dealDamage(state, unit, (drop - 1) * 2, 'the drop');
  }
  if (isFlooded(state.board, tile)) {
    addFloater(state, unit.x, unit.y, '💧 SOAKED', '#7fd4ff');
    state.splashes.push({ x: unit.x, y: unit.y, born: performance.now() });
    sfx.splash();
  } else sfx.move();
  pushLog(state, `${unit.name} moves to ▲${tile.elev} ${surfaceName(state.board, tile)}.`);
  return true;
}

function confirmTile(tile) {
  if (!tile || state.over) return;
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero') return;
  const abilityId = state.selectedAbility;
  const ability = ABILITIES[abilityId];
  const target = unitAt(state, tile.x, tile.y);

  if (!unit.acted && ability.kind === 'gate' && tile.surf === 'g' &&
      manhattan(unit.x, unit.y, tile.x, tile.y) <= ability.range + 1) {
    toggleGate(state, tile, unit);
    unit.acted = true;
    afterHeroAction();
    return;
  }
  if (!unit.acted && target && target.side === 'enemy' && ['attack', 'mark', 'pierce'].includes(ability.kind)) {
    const range = ability.range > 0 ? ability.range : unit.range;
    const fc = forecastAttack(state, unit, target, ability.kind === 'pierce' ? 'strike' : abilityId);
    if (!fc.reachOk || manhattan(unit.x, unit.y, target.x, target.y) > range + 1) {
      showToast('Out of reach — move closer or take high ground ▲', 1200);
      return;
    }
    if (ability.kind === 'mark') resolveSupport(state, unit, target, 'mark');
    else if (ability.kind === 'pierce') resolvePierce(unit, target);
    else resolveAttack(state, unit, target, abilityId);
    unit.acted = true;
    afterHeroAction();
    return;
  }
  if (!unit.acted && target && target.side === 'hero' && ['heal', 'shield'].includes(ability.kind) &&
      manhattan(unit.x, unit.y, target.x, target.y) <= ability.range) {
    resolveSupport(state, unit, target, abilityId);
    unit.acted = true;
    afterHeroAction();
    return;
  }
  if (ability.kind === 'dash' && !unit.acted && tryMove(unit, tile, 3)) {
    unit.acted = true;
    afterHeroAction();
    return;
  }
  if (!unit.moved && tryMove(unit, tile)) {
    unit.moved = true;
    afterHeroAction();
    return;
  }
  // Clicking another hero just inspects them in the log.
  if (target) pushLog(state, `${target.name || target.title}: HP ${target.hp}/${target.maxHp} on ▲${tile.elev} ${surfaceName(state.board, tile)}.`);
  refreshHud();
}

// Piercing volley: every enemy on the straight line to the target.
function resolvePierce(unit, target) {
  const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
  const straight = dx === 0 || dy === 0 || Math.abs(target.x - unit.x) === Math.abs(target.y - unit.y);
  if (!straight) { resolveAttack(state, unit, target, 'strike'); return; }
  let x = unit.x + dx, y = unit.y + dy, hits = 0;
  while (tileAt(state.board, x, y) && manhattan(unit.x, unit.y, x, y) <= 5) {
    const victim = unitAt(state, x, y);
    if (victim && victim.side === 'enemy') { resolveAttack(state, unit, victim, 'strike'); hits += 1; }
    if (x === target.x && y === target.y) break;
    x += dx; y += dy;
  }
  if (hits > 1) pushLog(state, `Piercing volley threads ${hits} enemies!`);
}

function afterHeroAction() {
  if (checkEnd()) return;
  const unit = activeUnit(state);
  refreshHud();
  if (unit && unit.moved && unit.acted) endActivation();
}

function endActivation() {
  if (state.over) return;
  advanceActivation(state);
  const unit = activeUnit(state);
  if (unit) {
    state.selectedAbility = unit.side === 'hero' ? CLASS_ABILITIES[unit.kind][0] : 'strike';
    cursorTile = tileAt(state.board, unit.x, unit.y);
    if (unit.side === 'hero') sfx.turn();
  }
  if (checkEnd()) return;
  refreshHud();
  maybePlayEnemy();
}

function maybePlayEnemy() {
  const unit = activeUnit(state);
  if (!unit || state.over || unit.side !== 'enemy') return;
  refreshHud();
  enemyTimer = setTimeout(() => {
    if (state.over) return;
    const note = playEnemyActivation(state, unit);
    showToast(note, 900);
    if (checkEnd()) return;
    endActivation();
  }, 780);
}

function checkEnd() {
  const result = checkObjective(state);
  if (!result) return false;
  state.over = result;
  clearTimeout(enemyTimer);
  if (result === 'win') {
    const stars = starRating(state);
    const id = state.mission.id;
    progress.stars[id] = Math.max(progress.stars[id] || 0, stars);
    progress.unlocked = Math.max(progress.unlocked, Math.min(MISSIONS.length, missionIndex + 2));
    saveProgress();
    sfx.victory();
    showOverlay(victoryHtml(stars));
  } else {
    sfx.defeat();
    showOverlay(`<h2>🌧 The terraces fall silent…</h2><p>${state.mission.brief}</p>` +
      `<p>Tip: take high ground before shooting, flood a band before chaining lightning, and shove invaders down the steps.</p>` +
      `<div class="missionRow"><span>Try again with the same seed, or pick another mission.</span><button onclick="document.getElementById('overlay').hidden=true">Close</button></div>` +
      missionRowsHtml());
    bindMissionButtons();
  }
  refreshHud();
  return true;
}

// ---- overlays ----------------------------------------------------------
function showOverlay(html) { els.overlayCard.innerHTML = html; els.overlay.hidden = false; }
function hideOverlay() { els.overlay.hidden = true; }

function missionRowsHtml() {
  return MISSIONS.map((m, i) => {
    const stars = progress.stars[m.id] || 0;
    const locked = i >= progress.unlocked && !params.get('shot');
    return `<div class="missionRow"><div><b>${m.title}</b> <span class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>` +
      `<br><small>${m.brief}</small><br><small>${m.objective.text} · par ${m.par} rounds</small></div>` +
      `<button data-mission="${i}" ${locked ? 'disabled' : ''}>${locked ? '🔒 Locked' : 'Play'}</button></div>`;
  }).join('');
}
function bindMissionButtons() {
  for (const btn of els.overlayCard.querySelectorAll('[data-mission]')) {
    btn.addEventListener('click', () => startMission(Number(btn.dataset.mission)));
  }
}
function victoryHtml(stars) {
  return `<h2>☀ Victory on the terraces!</h2>` +
    `<p class="stars" style="font-size:34px">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p>` +
    `<p>${state.mission.title} cleared in round ${state.round} (par ${state.mission.par})` +
    `${state.heroesLost === 0 ? ' with every warden standing' : `, ${state.heroesLost} warden(s) down`}.</p>` +
    missionRowsHtml();
}
function showMissions() {
  showOverlay(`<h2>☀ SUNSTEP WARDENS — missions</h2><p>Seven wardens, six terrace battles, one drought to end. Stars and unlocks are saved on this device.</p>` + missionRowsHtml());
  bindMissionButtons();
}
function showHelp() {
  showOverlay(`<h2>How to play</h2>
  <p><b>Goal:</b> each mission banner states its objective — rout, hold the gates, escort, drain, survive, or fell the Dry King.</p>
  <p><b>Activation:</b> fighters act in the initiative strip order (fastest first). On a warden's turn: click a blue tile to move, pick an action (keys <kbd>1</kbd>–<kbd>3</kbd>), hover an enemy for the forecast, click to confirm. <kbd>E</kbd> ends the activation; arrows/WASD + <kbd>Enter</kbd> play by keyboard.</p>
  <p><b>Terraces ▲0–3:</b> high ground gives +8 hit, +2 damage and +1 reach per tier; shooting uphill is penalised. Reeds and mud give cover. Climbing 2 tiers needs stone steps; falling deals 3 damage per tier — shove people off ledges!</p>
  <p><b>Floodgates 🌊:</b> Bimo (and gatebreakers) can open or close a gate from 2 tiles away. An open gate floods every ▲0–1 tile in its band: movement slows, everyone standing there is 💧 soaked, and Laras's lightning arcs between soaked enemies. Close the gate to drain back to mud and reed cover.</p>
  <p><b>Combos:</b> flood a band → chain lightning. Mark prey → pierce the line. Shove into floodwater → soak → zap. Mend and aegis keep the line standing.</p>
  <p><kbd>M</kbd> missions · <kbd>H</kbd> help · <kbd>N</kbd> sound · <kbd>R</kbd> restart</p>
  <div class="missionRow"><span>Original names, art and sounds — drawn and synthesised in code.</span><button onclick="document.getElementById('overlay').hidden=true">Back to battle</button></div>`);
}

let toastTimer = null;
function showToast(text, ms = 1400) {
  els.toast.textContent = text;
  els.toast.style.whiteSpace = 'pre-line';
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, ms);
}

// ---- deterministic screenshot scenes (?shot=1..4) ----------------------
// Real mid-battle states: units repositioned and wounded, gates set,
// forecast open — exactly what a player would see at that moment.
function setupShot(n) {
  const place = (kind, x, y, hp) => {
    const u = state.units.find(v => v.kind === kind);
    if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
    return u;
  };
  const setActive = kind => {
    const u = state.units.find(v => v.kind === kind);
    state.queue = [u.id, ...state.queue.filter(id => id !== u.id)];
    state.activeId = u.id; u.moved = false; u.acted = false;
    return u;
  };
  if (n === 1) {
    // Cover battle: archer on high steps forecasting a marked raider in reeds.
    startMissionSilent(0);
    place('warden', 4, 3, 24); place('archer', 3, 1, 21); place('sluice', 4, 5, 19); place('runner', 5, 4, 17);
    place('raider', 7, 2, 13); place('hound', 7, 4, 14); place('siltbow', 9, 1, 15);
    state.units.find(u => u.kind === 'raider').marked = true;
    setActive('archer');
    state.selectedAbility = 'strike';
    hoverTile = tileAt(state.board, 7, 2);
    addFloater(state, 5, 4, '💧 SOAKED', '#7fd4ff');
    pushLog(state, 'Tala marks the Husk Raider standing in mud cover.');
    pushLog(state, 'Sinta holds the ▲2 steps — high ground!');
  } else if (n === 2) {
    // Floodgate combo: gates open, soaked eels, chain lightning forecast.
    startMissionSilent(3);
    place('storm', 5, 3, 20); place('sluice', 4, 4, 22); place('warden', 4, 5, 27);
    place('archer', 3, 2, 18); place('runner', 5, 6, 20);
    place('eelcult', 7, 3, 12);
    const eels = state.units.filter(u => u.kind === 'eelcult');
    if (eels[1]) { eels[1].x = 8; eels[1].y = 4; eels[1].hp = 15; }
    place('drowned', 8, 5, 24); place('hound', 7, 5, 11);
    setActive('storm');
    state.selectedAbility = 'chain';
    hoverTile = tileAt(state.board, 7, 3);
    state.beams.push({ x1: 7, y1: 3, x2: 8, y2: 4, born: performance.now() });
    addFloater(state, 8, 4, '⚡ -5', '#ffe066', true);
    addFloater(state, 5, 4, '🌊 GATE OPEN', '#7fd4ff', true);
    pushLog(state, 'Bimo opens the middle floodgate — the band floods!');
    pushLog(state, 'Soaked eels conduct: Laras lines up chain lightning.');
  } else if (n === 3) {
    // Boss: warden about to shove the Dry King down the steps.
    startMissionSilent(5);
    place('warden', 11, 4, 26); place('storm', 6, 2, 20); place('archer', 6, 6, 19);
    place('sluice', 7, 3, 21); place('lantern', 6, 4, 22); place('runner', 8, 6, 18); place('slinger', 7, 1, 24);
    place('dryking', 10, 4, 41);
    state.units.find(u => u.kind === 'dryking').marked = true;
    place('drowned', 9, 3, 20); place('golem', 9, 5, 31); place('harrier', 8, 7, 16);
    setActive('warden');
    state.selectedAbility = 'shove';
    hoverTile = tileAt(state.board, 10, 4);
    addFloater(state, 10, 4, '◎ MARKED', '#ffd94d', true);
    pushLog(state, 'The Dry King stands at the ledge edge…');
    pushLog(state, 'Sinta: “One good shove, Your Dryness.”');
  } else {
    // Victory + mission select: stars, unlocks, all six battles.
    startMissionSilent(1);
    place('warden', 5, 4, 28); place('sluice', 5, 3, 24); place('storm', 3, 2, 20);
    progress.stars = { 'first-steps': 3, 'hold-gates': 2 };
    progress.unlocked = 3;
    state.round = 6;
    showOverlay(victoryHtml(3));
  }
  refreshSoak(state);
  els.toast.hidden = true;
  refreshHud();
  if (n === 4) showOverlay(victoryHtml(3));
}
function startMissionSilent(index) {
  missionIndex = index;
  clearTimeout(enemyTimer);
  state = createBattle(MISSIONS[index], seed + index * 101);
  hoverTile = null;
  hideOverlay();
}

// ---- wiring ------------------------------------------------------------
bindInput(canvas, {
  onTileHover(px, py) {
    hoverTile = px < 0 ? null : pixelToTile(state.board, px, py);
    if (hoverTile) cursorTile = hoverTile;
    updateForecast();
  },
  onTileClick(px, py) {
    const tile = pixelToTile(state.board, px, py);
    if (tile) { cursorTile = tile; hoverTile = tile; confirmTile(tile); }
  },
  onAction(action) {
    const unit = activeUnit(state);
    if (action.startsWith('cursor') && cursorTile) {
      const d = { 'cursor-up': [0, -1], 'cursor-down': [0, 1], 'cursor-left': [-1, 0], 'cursor-right': [1, 0] }[action];
      const next = tileAt(state.board, cursorTile.x + d[0], cursorTile.y + d[1]);
      if (next) { cursorTile = next; hoverTile = next; updateForecast(); }
    } else if (action === 'confirm') confirmTile(cursorTile);
    else if (action === 'end-turn' && unit && unit.side === 'hero') endActivation();
    else if (action.startsWith('ability-') && unit && unit.side === 'hero') {
      const id = CLASS_ABILITIES[unit.kind][Number(action.slice(-1))];
      if (id) selectAbility(id);
    } else if (action === 'missions') showMissions();
    else if (action === 'help') showHelp();
    else if (action === 'restart') startMission(missionIndex);
    else if (action === 'sound') toggleSound();
    else if (action === 'cancel') hideOverlay();
  },
});

function toggleSound() {
  setMuted(!isMuted());
  els.soundBtn.textContent = isMuted() ? 'Sound off' : 'Sound on';
}
document.getElementById('missionsBtn').addEventListener('click', showMissions);
document.getElementById('helpBtn').addEventListener('click', showHelp);
document.getElementById('restartBtn').addEventListener('click', () => startMission(missionIndex));
els.soundBtn.addEventListener('click', toggleSound);
els.endTurnBtn.addEventListener('click', () => {
  const unit = activeUnit(state);
  if (unit && unit.side === 'hero') endActivation();
});

// Render loop: always animating (water, bobbing, floaters), cheap enough
// for a 12×9 board — no per-frame allocation beyond the view model.
function frame(time) {
  drawScene(ctx, state, currentView(), time);
  requestAnimationFrame(frame);
}

const shot = Number(params.get('shot'));
if (shot >= 1 && shot <= 4) setupShot(shot);
else startMission(missionIndex);
requestAnimationFrame(frame);
