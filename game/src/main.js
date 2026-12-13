// Cinderlight Wardens — main loop and turn flow.
// Units activate one at a time in initiative order. A warden may move once
// and act once, in either order; wraiths are driven by ai.js, visibly.

import { ABILITIES } from './data.js';
import {
  createGame, currentUnit, unitAt, living, addLog, checkEnd, starsFor, startRound,
} from './state.js';
import {
  reachableTiles, canAttack, forecast, resolveAttack, dealDamage,
  abilityTargets, blastTiles, shoveUnit, activationUpkeep, activationEnd,
  terrainAt, key,
} from './rules.js';
import { planWraithTurn } from './ai.js';
import { drawBoard, burst, floater, tileCenter, TILE } from './render.js';
import {
  renderTopBar, renderUnitCard, renderActions, renderForecast,
  renderAbilityForecast, renderLog, showBanner, hideBanner, showEnd, hideEnd,
} from './ui.js';
import { attachInput } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { stagedShot } from './shots.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

let game = null;
let mode = 'move';           // 'move' | 'attack' | ability id | 'enemy' | 'end'
let hover = { x: -1, y: -1, inBoard: false };
let cursor = { x: 0, y: 0 };
let busy = false;            // an animation or enemy turn is resolving
let bannerTimer = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (text, kind) => { addLog(game, text, kind); renderLog(game); };
const active = () => currentUnit(game);
const isPlayerTurn = () => {
  const u = active();
  return game.phase === 'playing' && u && u.side === 'warden' && !busy;
};

// --- view / overlays -------------------------------------------------------
function computeView() {
  const unit = active();
  const view = {
    activeId: unit ? unit.id : -1,
    hover, hoverInBoard: hover.inBoard, cursor,
    moveTiles: null, attackTargets: null, abilityTiles: null,
    blastTiles: null, pathPreview: null,
  };
  if (!unit || game.phase !== 'playing') return view;
  if (unit.side === 'warden' && (mode === 'move' || shotName)) {
    if (!unit.hasMoved) {
      view.moveTiles = reachableTiles(game, unit);
      if (hover.inBoard) {
        const node = view.moveTiles.get(key(hover.x, hover.y));
        if (node && node.cost > 0) view.pathPreview = node.path;
      }
    }
  }
  if (unit.side === 'warden' && !unit.hasActed) {
    if (mode === 'attack' || mode === 'move') {
      view.attackTargets = living(game, 'wraith')
        .filter((w) => canAttack(game, unit, w))
        .map((w) => ({ x: w.x, y: w.y }));
    }
    if (ABILITIES[mode]) {
      view.abilityTiles = abilityTargets(game, unit, mode);
      if (mode === 'bomb' && hover.inBoard
        && view.abilityTiles.some((t) => t.x === hover.x && t.y === hover.y)) {
        view.blastTiles = blastTiles(game, hover.x, hover.y);
      }
    }
  }
  return view;
}

function refreshHud() {
  const unit = active();
  renderTopBar(game, unit ? unit.id : -1);
  const hovered = hover.inBoard ? unitAt(game, hover.x, hover.y) : null;
  renderUnitCard(game, hovered || unit);
  renderActions(game, unit, mode, pickAction);
  renderLog(game);
  document.getElementById('btn-end-turn').disabled = !isPlayerTurn();
  updateForecast(hovered);
}

function updateForecast(hovered) {
  const unit = active();
  if (!unit || game.phase !== 'playing') { renderForecast(game, null); return; }
  if (ABILITIES[mode] && hover.inBoard) {
    const ab = ABILITIES[mode];
    const targets = abilityTargets(game, unit, mode);
    const aimed = targets.find((t) => t.x === hover.x && t.y === hover.y);
    if (aimed) {
      if (mode === 'bomb') {
        const blast = blastTiles(game, hover.x, hover.y);
        const victims = living(game, 'wraith')
          .filter((w) => blast.some((t) => t.x === w.x && t.y === w.y));
        renderAbilityForecast('Forecast · Ember Bomb', [
          `Blast covers <strong>${blast.length} tiles</strong> — `
          + (victims.length
            ? `catches <strong>${victims.map((v) => v.name).join(', ')}</strong> for 5 damage each (armor applies).`
            : 'catches no wraith. Aim at a cluster.'),
          'Groves inside the blast burn to scorched earth: their cover is gone for everyone.',
          'Cooldown 2 rounds. Wardens are never hurt by their own sapper.',
        ]);
        return;
      }
      if (aimed.unit) {
        const t = aimed.unit;
        const lines = {
          mark: [`Mark <strong>${t.name}</strong>: allies get +15 to hit, +2 damage and 25% crit against it until it fades.`],
          mend: [`Mend <strong>${t.name}</strong> for up to 9 HP (now ${t.hp}/${t.maxHp}).`],
          ward: [`Ward <strong>${t.name}</strong>: +7 shield that soaks damage before HP.`],
          shove: [`Shove <strong>${t.name}</strong>: 2 damage and pushed 1 tile away. `
            + 'Push it onto an ember vent for 4 more, or out of grove cover.'],
        }[mode];
        if (lines) { renderAbilityForecast(`Forecast · ${ab.name}`, lines); return; }
      }
    }
  }
  if (hovered && unit.side === 'warden' && canAttack(game, unit, hovered)) {
    renderForecast(game, forecast(game, unit, hovered), unit, hovered);
  } else if (hovered && unit.side === 'wraith' && hovered.side === 'warden'
    && canAttack(game, unit, hovered)) {
    renderForecast(game, forecast(game, unit, hovered), unit, hovered);
  } else {
    renderForecast(game, null);
  }
}

// --- animation helpers -----------------------------------------------------
async function animateMove(unit, path) {
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps)
        - Math.sin((s / steps) * Math.PI) * 0.14;
      await sleep(16);
    }
    unit.px = to.x; unit.py = to.y;
  }
}

async function animateAttackVisual(attacker, target, report) {
  const a = tileCenter(attacker.x, attacker.y);
  const b = tileCenter(target.x, target.y);
  const ranged = Math.abs(attacker.x - target.x) + Math.abs(attacker.y - target.y) > 1;
  if (ranged) {
    sfx.shoot();
    const pr = {
      x: a.x, y: a.y - 14, vx: (b.x - a.x) * 2.4, vy: (b.y - 14 - (a.y - 14)) * 2.4, t: 0,
      color: attacker.side === 'warden' ? '#ffd98a' : '#ff9a5c',
    };
    game.projectiles.push(pr);
    await sleep(300);
    game.projectiles = game.projectiles.filter((p) => p !== pr);
  } else {
    attacker.lungeX = Math.sign(target.x - attacker.x) * 20;
    attacker.lungeY = Math.sign(target.y - attacker.y) * 14;
    await sleep(150);
    attacker.lungeX = 0; attacker.lungeY = 0;
  }
  const c = tileCenter(target.x, target.y);
  if (report.hitLanded) {
    if (report.crit) { sfx.crit(); game.shake = Math.max(game.shake, 7); }
    else sfx.hit();
    burst(game, c.x, c.y - 12, report.crit ? '#ffd94a' : '#ff9a5c', report.crit ? 26 : 15);
    floater(game, c.x, c.y - 46,
      `${report.crit ? 'CRIT ' : ''}-${report.damage}`,
      report.crit ? '#ffd94a' : target.side === 'warden' ? '#ff9a7a' : '#ffe1ae',
      report.crit ? 27 : 22);
    if (report.soaked) floater(game, c.x, c.y - 70, `⛨ soaked ${report.soaked}`, '#8ad8ff', 15);
    if (report.died) {
      sfx.death();
      burst(game, c.x, c.y - 10, target.side === 'wraith' ? '#b8a8c8' : '#ffd98a', 34, 170);
      floater(game, c.x, c.y - 78, target.side === 'wraith' ? 'ASH!' : 'FALLEN', '#fff', 24);
    }
  } else {
    sfx.miss();
    floater(game, c.x, c.y - 46, 'MISS', '#b9c8d8', 21);
  }
  await sleep(340);
}

function describeAttack(report, isCounter = false) {
  const { attacker, target } = report;
  if (report.hitLanded) {
    log(`${isCounter ? '↩ Counter: ' : ''}${attacker.name} ${attacker.range[1] > 1 ? 'shoots' : 'strikes'} `
      + `${target.name} — ${report.crit ? 'CRIT ' : ''}hit for ${report.damage}`
      + `${report.soaked ? ` (ward soaked ${report.soaked})` : ''}`
      + `${report.died ? `, and ${target.name} ${target.side === 'wraith' ? 'crumbles to ash' : 'falls'}` : ` (${target.hp} HP left)`}.`,
      target.side === 'warden' ? 'hurt' : 'hit');
  } else {
    log(`${isCounter ? '↩ Counter: ' : ''}${attacker.name} attacks ${target.name} and misses — `
      + `${report.missReason} (rolled ${report.roll} vs ${report.forecast.hit}).`, 'miss');
  }
}

async function performAttack(attacker, target) {
  const report = resolveAttack(game, attacker, target);
  await animateAttackVisual(attacker, target, report);
  describeAttack(report);
  refreshHud();
  if (report.counter) {
    await sleep(220);
    await animateAttackVisual(target, attacker, report.counter);
    describeAttack(report.counter, true);
    refreshHud();
  }
  return report;
}

// --- player actions --------------------------------------------------------
function pickAction(id) {
  if (!isPlayerTurn()) return;
  const unit = active();
  sfx.select();
  if (id === 'wait') {
    log(`${unit.name} waits, lantern held high.`, 'info');
    endActivation();
    return;
  }
  mode = id;
  refreshHud();
}

async function playerMove(node) {
  const unit = active();
  busy = true; refreshHud();
  unit.movedTiles = node.path.length - 1;
  await animateMove(unit, node.path);
  unit.x = node.x; unit.y = node.y; unit.px = node.x; unit.py = node.y;
  unit.hasMoved = true;
  const tile = terrainAt(game, node.x, node.y);
  log(`${unit.name} moves to ${tile.name.toLowerCase()}${tile.cover ? ' (cover −20 to be hit)' : ''}${tile.high ? ' (high ground +10 aim)' : ''}.`, 'info');
  busy = false;
  mode = unit.hasActed ? 'move' : 'attack';
  refreshHud();
  maybeAutoEnd();
}

async function playerAttack(target) {
  const unit = active();
  busy = true; refreshHud();
  unit.hasActed = true;
  await performAttack(unit, target);
  busy = false;
  refreshHud();
  maybeAutoEnd();
}

async function playerAbility(id, tile) {
  const unit = active();
  const ab = ABILITIES[id];
  busy = true; refreshHud();
  unit.hasActed = true;
  if (ab.cooldown) unit.cooldowns[id] = ab.cooldown + 1;
  const target = tile.unit;
  const c = tileCenter(tile.x, tile.y);

  if (id === 'mark' && target) {
    target.marked = 2; sfx.mark();
    burst(game, c.x, c.y - 18, '#ffd94a', 16, 90);
    floater(game, c.x, c.y - 52, '◎ MARKED', '#ffd94a', 20);
    log(`${unit.name} marks ${target.name} — allies hit it at +15, +2 damage, 25% crit.`, 'status');
    await sleep(420);
  } else if (id === 'mend' && target) {
    const healed = Math.min(9, target.maxHp - target.hp);
    target.hp += healed; sfx.heal();
    burst(game, c.x, c.y - 14, '#8affc8', 18, 80);
    floater(game, c.x, c.y - 52, `+${healed} HP`, '#8affc8', 21);
    log(`${unit.name} mends ${target.name} for ${healed} (${target.hp}/${target.maxHp}).`, 'status');
    await sleep(420);
  } else if (id === 'ward' && target) {
    target.shield = Math.min(12, target.shield + 7); sfx.ward();
    burst(game, c.x, c.y - 14, '#8ad8ff', 18, 80);
    floater(game, c.x, c.y - 52, '⛨ WARD +7', '#8ad8ff', 20);
    log(`${unit.name} wards ${target.name} — shield ${target.shield} soaks damage first.`, 'status');
    await sleep(420);
  } else if (id === 'shove' && target) {
    unit.lungeX = Math.sign(target.x - unit.x) * 18;
    unit.lungeY = Math.sign(target.y - unit.y) * 12;
    sfx.shove();
    await sleep(160);
    unit.lungeX = 0; unit.lungeY = 0;
    const dealt = dealDamage(game, target, 2, 'shove');
    const pushed = dealt.died ? { pushed: false, ventDamage: 0 }
      : shoveUnit(game, target, unit.x, unit.y);
    target.px = target.x; target.py = target.y;
    floater(game, c.x, c.y - 50, '-2', '#ffe1ae', 20);
    if (pushed.ventDamage) {
      burst(game, tileCenter(target.x, target.y).x, tileCenter(target.x, target.y).y - 10, '#ff8a3c', 24, 140);
      floater(game, tileCenter(target.x, target.y).x, tileCenter(target.x, target.y).y - 52,
        `VENT -${pushed.ventDamage}`, '#ffab5c', 20);
    }
    log(`${unit.name} shoves ${target.name} for 2`
      + `${pushed.pushed ? `, pushing it to ${terrainAt(game, target.x, target.y).name.toLowerCase()}` : ` — it slams into the ruin behind it for ${pushed.wallDamage || 0} more`}`
      + `${pushed.ventDamage ? `; the vent burns it for ${pushed.ventDamage}` : ''}`
      + `${target.alive ? ` (${target.hp} HP left).` : ' — ash on the wind.'}`, 'hit');
    if (!target.alive) { sfx.death(); game.stats.kills += 1; }
    await sleep(420);
  } else if (id === 'bomb') {
    const blast = blastTiles(game, tile.x, tile.y);
    sfx.bomb();
    game.shake = 10;
    for (const t of blast) {
      const bc = tileCenter(t.x, t.y);
      burst(game, bc.x, bc.y - 8, '#ff8a3c', 16, 150);
      burst(game, bc.x, bc.y - 8, '#ffd94a', 8, 100);
      if (game.grid[t.y][t.x] === 'T') game.grid[t.y][t.x] = 'x';
    }
    const victims = living(game, 'wraith')
      .filter((w) => blast.some((t) => t.x === w.x && t.y === w.y));
    for (const v of victims) {
      const dmg = Math.max(1, 5 - v.armor);
      const dealt = dealDamage(game, v, dmg, 'bomb');
      game.stats.dealt += dmg;
      const vc = tileCenter(v.x, v.y);
      floater(game, vc.x, vc.y - 50, `-${dmg}`, '#ffb35c', 21);
      if (dealt.died) { game.stats.kills += 1; floater(game, vc.x, vc.y - 76, 'ASH!', '#fff', 22); }
    }
    log(victims.length
      ? `${unit.name}'s ember bomb bursts — ${victims.map((v) => `${v.name} ${v.alive ? `at ${v.hp} HP` : 'destroyed'}`).join(', ')}. Grove cover in the blast is scorched away.`
      : `${unit.name}'s ember bomb scorches empty ground.`, 'hit');
    await sleep(560);
  }
  busy = false;
  mode = unit.hasMoved ? 'attack' : 'move';
  refreshHud();
  maybeAutoEnd();
}

function maybeAutoEnd() {
  const unit = active();
  if (game.phase === 'playing' && unit && unit.side === 'warden'
    && unit.hasMoved && unit.hasActed) {
    setTimeout(() => { if (active() === unit && !busy) endActivation(); }, 420);
  }
}

// --- wraith turns ----------------------------------------------------------
async function wraithTurn(unit) {
  busy = true; mode = 'enemy'; refreshHud();
  await sleep(520);
  const plan = planWraithTurn(game, unit);
  if (plan && plan.path.length > 1) {
    unit.movedTiles = plan.path.length - 1;
    await animateMove(unit, plan.path);
    unit.x = plan.destination.x; unit.y = plan.destination.y;
    unit.px = unit.x; unit.py = unit.y;
    unit.hasMoved = true;
    refreshHud();
    await sleep(200);
  }
  if (unit.alive && plan) {
    const act = plan.act;
    if (act.kind === 'attack' && act.target.alive) {
      unit.hasActed = true;
      await performAttack(unit, act.target);
    } else if (act.kind === 'ability' && act.id === 'spit' && act.target.alive) {
      unit.hasActed = true;
      log(`${unit.name} spits burning slag at ${act.target.name}…`, 'hurt');
      await performAttack(unit, act.target);
      if (act.target.alive && act.target.burning) {
        log(`${act.target.name} is burning — 2 damage at the start of their turn.`, 'status');
      }
    } else if (act.kind === 'ability' && act.id === 'slam') {
      unit.hasActed = true;
      unit.cooldowns.slam = ABILITIES.slam.cooldown + 1;
      sfx.bomb(); game.shake = 9;
      const victims = living(game, 'warden')
        .filter((w) => Math.abs(w.x - unit.x) + Math.abs(w.y - unit.y) === 1);
      for (const v of victims) {
        const dmg = Math.max(1, 6 - v.armor);
        dealDamage(game, v, dmg, 'slam');
        game.stats.taken += dmg;
        const pushed = v.alive ? shoveUnit(game, v, unit.x, unit.y) : { pushed: false };
        v.px = v.x; v.py = v.y;
        const vc = tileCenter(v.x, v.y);
        burst(game, vc.x, vc.y - 10, '#ff8a5c', 16, 130);
        floater(game, vc.x, vc.y - 50, `-${dmg}`, '#ff9a7a', 21);
        log(`The ${unit.name} slams ${v.name} for ${dmg}${pushed.pushed ? ' and shoves them back' : ''} (${v.hp} HP left).`, 'hurt');
      }
      await sleep(560);
    } else {
      log(`${unit.name} ${unit.hasMoved ? 'prowls closer and waits' : 'waits in the ash'}.`, 'info');
      await sleep(320);
    }
  }
  busy = false;
  endActivation();
}

// --- activation flow -------------------------------------------------------
function banner(text, kind = 'player', hold = 1050) {
  showBanner(text, kind);
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(hideBanner, hold);
}

function beginActivation() {
  if (checkEnd(game) !== 'playing') { finishMission(); return; }
  const unit = active();
  if (!unit) { // round over
    game.round += 1;
    startRound(game);
    log(`— Round ${game.round} —`, 'phase');
    banner(`ROUND ${game.round}`);
    sfx.turn();
    refreshHud();
    setTimeout(beginActivation, 500);
    return;
  }
  unit.hasMoved = false; unit.hasActed = false; unit.movedTiles = 0;
  cursor = { x: unit.x, y: unit.y };
  activationUpkeep(game, unit, log);
  if (!unit.alive) {
    log(`${unit.name} never gets to act.`, 'status');
    refreshHud();
    setTimeout(() => endActivation(true), 600);
    return;
  }
  if (unit.side === 'warden') {
    mode = 'move';
    banner(`${unit.name.toUpperCase()} — YOUR MOVE`);
    sfx.turn();
    refreshHud();
  } else {
    mode = 'enemy';
    banner('ENEMY TURN', 'enemy', 850);
    sfx.enemyTurn();
    refreshHud();
    wraithTurn(unit);
  }
}

function endActivation(skipEndEffects = false) {
  const unit = active();
  if (unit && unit.alive && !skipEndEffects) activationEnd(game, unit, log);
  game.turnIndex += 1;
  if (checkEnd(game) !== 'playing') { finishMission(); return; }
  refreshHud();
  setTimeout(beginActivation, 260);
}

function finishMission() {
  mode = 'end'; busy = false;
  const won = game.phase === 'won';
  if (won) sfx.victory(); else sfx.defeat();
  log(won ? 'All wraiths destroyed. The lanterns hold.' : 'The wardens have fallen.', 'phase');
  refreshHud();
  setTimeout(() => showEnd(game, starsFor(game)), 650);
}

function startMission(index, seed = 7) {
  game = createGame(index, seed + index * 13);
  busy = false; mode = 'move';
  hover = { x: -1, y: -1, inBoard: false };
  hideEnd();
  log(`${game.mission.name} — ${game.mission.intro}`, 'phase');
  log(game.mission.objective, 'info');
  banner(`MISSION ${index + 1}`);
  refreshHud();
  setTimeout(beginActivation, 700);
}

// --- input -----------------------------------------------------------------
function handleClick(tile) {
  if (!tile.inBoard || !isPlayerTurn()) return;
  cursor = { x: tile.x, y: tile.y };
  const unit = active();
  const occupant = unitAt(game, tile.x, tile.y);

  if (ABILITIES[mode] && !unit.hasActed) {
    const aimed = abilityTargets(game, unit, mode)
      .find((t) => t.x === tile.x && t.y === tile.y);
    if (aimed) { playerAbility(mode, aimed); return; }
  }
  if (occupant && occupant.side === 'wraith' && !unit.hasActed
    && canAttack(game, unit, occupant)) {
    playerAttack(occupant);
    return;
  }
  if (!unit.hasMoved) {
    const node = reachableTiles(game, unit).get(key(tile.x, tile.y));
    if (node && node.cost > 0) { playerMove(node); return; }
  }
  if (occupant) { sfx.select(); refreshHud(); }
}

function handleAction(action) {
  if (action === 'help') {
    document.getElementById('help-overlay').classList.toggle('hidden');
    return;
  }
  if (action === 'mute') { toggleSound(); return; }
  if (action === 'restart') { startMission(game.missionIndex); return; }
  if (!isPlayerTurn()) return;
  const unit = active();
  const moves = {
    'cursor-up': [0, -1], 'cursor-down': [0, 1],
    'cursor-left': [-1, 0], 'cursor-right': [1, 0],
  };
  if (moves[action]) {
    cursor.x = Math.max(0, Math.min(11, cursor.x + moves[action][0]));
    cursor.y = Math.max(0, Math.min(8, cursor.y + moves[action][1]));
    hover = { ...cursor, inBoard: true };
    refreshHud();
  } else if (action === 'confirm') {
    handleClick({ ...cursor, inBoard: true });
  } else if (action === 'end-turn') {
    log(`${unit.name} ends their turn.`, 'info');
    endActivation();
  } else if (action === 'cancel') {
    mode = unit.hasMoved ? 'attack' : 'move';
    refreshHud();
  } else if (action === 'cycle-mode') {
    const modes = ['move', 'attack', ...unit.abilities]
      .filter((m) => (m === 'move' ? !unit.hasMoved : !unit.hasActed));
    const next = modes[(modes.indexOf(mode) + 1) % modes.length];
    if (next) { mode = next; sfx.select(); refreshHud(); }
  } else if (action.startsWith('action-')) {
    const ids = ['move', 'attack', ...unit.abilities, 'wait'];
    const id = ids[Number(action.slice(-1))];
    if (id) pickAction(id);
  } else if (action === 'inspect-next') {
    const all = game.units.filter((u) => u.alive);
    const cur = hover.inBoard ? unitAt(game, hover.x, hover.y) : null;
    const next = all[(all.indexOf(cur) + 1) % all.length];
    hover = { x: next.x, y: next.y, inBoard: true };
    cursor = { x: next.x, y: next.y };
    refreshHud();
  }
}

function toggleSound() {
  setMuted(!isMuted());
  document.getElementById('btn-sound').textContent = isMuted() ? '♪ Sound off' : '♪ Sound on';
}

attachInput(canvas, {
  hover(tile) {
    // Only repaint the HUD when the hovered tile actually changes.
    if (tile.x === hover.x && tile.y === hover.y && tile.inBoard === hover.inBoard) return;
    hover = tile;
    if (tile.inBoard) cursor = { x: tile.x, y: tile.y };
    refreshHud();
  },
  click: handleClick,
  action: handleAction,
});
document.getElementById('btn-end-turn').addEventListener('click', () => handleAction('end-turn'));
document.getElementById('btn-help').addEventListener('click', () => handleAction('help'));
document.getElementById('btn-close-help').addEventListener('click', () => handleAction('help'));
document.getElementById('btn-sound').addEventListener('click', toggleSound);
document.getElementById('btn-restart').addEventListener('click', () => startMission(game.missionIndex));
document.getElementById('btn-next').addEventListener('click', () => {
  if (game.phase === 'won') startMission((game.missionIndex + 1) % 3);
  else startMission(game.missionIndex);
});

// --- frame loop --------------------------------------------------------------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt * 1.1;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floaters) { f.y -= 34 * dt; f.life -= dt * 0.8; }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  for (const pr of game.projectiles) {
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.t += dt / 0.3;
  }
  for (const u of game.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.4);
  game.shake = Math.max(0, game.shake - dt * 26);
  drawBoard(ctx, game, computeView(), now);
  requestAnimationFrame(frame);
}

// --- boot --------------------------------------------------------------------
if (shotName) {
  const staged = stagedShot(shotName);
  if (staged) {
    game = staged.game;
    mode = staged.mode;
    hover = { ...staged.hover, inBoard: true };
    cursor = { ...staged.hover };
    if (staged.banner) showBanner(staged.banner, staged.bannerKind || 'player');
    if (game.phase !== 'playing') showEnd(game, starsFor(game));
    refreshHud();
  }
}
if (!game) startMission(0);
requestAnimationFrame(frame);
