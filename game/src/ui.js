// ui.js — DOM panels around the canvas: turn-order strip, unit card, damage forecast
// with every modifier named, battle log, and the mission / help / victory overlays.
import { terrainAt } from './terrain.js';
import { wardenClassList } from './units.js';

const $ = (id) => document.getElementById(id);

export function renderMissionBanner(state) {
  $('mission-name').textContent = state.mission.name;
  let objective = state.mission.objective;
  if (state.mission.objectiveType === 'hold') {
    objective += `  ·  Held ${Math.min(state.holdCount, state.mission.holdRounds)}/${state.mission.holdRounds} rounds`;
  }
  if (state.mission.objectiveType === 'rescue') {
    const safe = state.units.filter((u) => u.kind === 'engineer' && u.safe).length;
    objective += `  ·  Engineers safe ${safe}/2`;
  }
  $('objective-line').textContent = objective;
  $('round-label').textContent = `Round ${state.round}`;
}

export function renderTurnStrip(state, active) {
  const strip = $('turn-strip');
  strip.innerHTML = '';
  const order = state.order.filter((u) => u.alive || u === active);
  const activeIndex = order.indexOf(active);
  const start = activeIndex <= 5 ? 0
    : Math.max(0, Math.min(activeIndex - 2, Math.max(0, order.length - 11)));
  const windowed = order.slice(start, start + 11);
  for (const unit of windowed) {
    const li = document.createElement('li');
    li.className = [
      unit.side === 'enemy' ? 'enemy' : '',
      unit === active ? 'active' : '',
      unit.hasActed && unit !== active ? 'done' : '',
    ].join(' ').trim();
    const pip = document.createElement('span');
    pip.className = 'pip';
    pip.style.background = unit.color;
    pip.textContent = unit.glyph;
    li.append(pip, document.createTextNode(shortName(unit)));
    li.title = `${unit.name} · speed ${unit.speed} · HP ${unit.hp}/${unit.maxHp}`;
    strip.append(li);
  }
  const phase = $('phase-label');
  if (state.over) phase.textContent = state.won ? 'Victory!' : 'Defeat';
  else if (!active) phase.textContent = '…';
  else if (active.side === 'warden') phase.textContent = `${shortName(active)} to act`;
  else if (active.kind === 'engineer') phase.textContent = 'Engineer moves';
  else phase.textContent = 'Enemy turn';
}

export function shortName(unit) {
  if (unit.boss) return 'MOTHER';
  const words = unit.name.split(' ');
  return unit.side === 'warden' && words.length > 1 ? words[0] : unit.name.replace('Cinder ', '').replace('Bilge ', '').replace('Rivet ', '').replace('Canal ', '').replace('Gutter ', '').replace('Powder ', '').replace('Tide ', '').replace('Aegis ', '');
}

export function renderUnitPanel(state, unit, mode) {
  const title = $('unit-title');
  const body = $('unit-body');
  if (!unit) {
    title.textContent = 'No unit selected';
    body.textContent = 'Select a warden when its turn comes.';
    return;
  }
  const ground = terrainAt(state.grid, unit.x, unit.y);
  title.textContent = unit.name;
  const tags = [];
  if (unit.marked > 0) tags.push('<span class="tag bad">Lantern-marked</span>');
  if (unit.wet) tags.push('<span class="tag">Wet — conducts chain</span>');
  if (unit.shield > 0) tags.push(`<span class="tag gold">Shield ${unit.shield}</span>`);
  if (unit.cooldown > 0) tags.push(`<span class="tag bad">${unit.ability} ready in ${unit.cooldown}</span>`);
  else if (unit.ability) tags.push(`<span class="tag gold">${unit.ability} ready</span>`);
  const frac = Math.max(0, Math.round((unit.hp / unit.maxHp) * 100));
  body.innerHTML = `
    <div><b>${unit.role}</b> · ${unit.weapon} · standing on ${ground ? ground.name.toLowerCase() : 'the board'}</div>
    <div class="hp-bar"><div class="hp-fill ${unit.side === 'enemy' ? 'enemy' : ''}" style="width:${frac}%"></div></div>
    <div class="stat-line">
      <span>HP ${unit.hp}/${unit.maxHp}</span><span>Move ${unit.move}</span>
      <span>Range ${unit.range || '—'}</span><span>Damage ${unit.damage || '—'}</span>
      <span>Speed ${unit.speed}</span>
    </div>
    <div>${unit.blurb}</div>
    <div>${tags.join('')}</div>`;
  $('btn-attack').classList.toggle('armed', mode === 'attack');
  $('btn-ability').classList.toggle('armed', mode === 'ability');
  $('btn-ability').textContent = unit.ability ? `Ability: ${unit.ability}` : 'Ability';
}

export function renderForecast(state, attacker, target, forecast, abilityNote) {
  const body = $('forecast-body');
  if (!attacker || !target || !forecast) {
    // abilityNote is built by our own code (abilityForecastNote), never user text.
    body.innerHTML = abilityNote
      || 'Hover or target an enemy to preview hit chance, damage and every modifier before you commit.';
    return;
  }
  const mods = forecast.modifiers.map((m) => {
    const cls = m.good === true ? 'mod-good' : m.good === false ? 'mod-bad' : '';
    return `<li class="${cls}">${m.label}</li>`;
  }).join('');
  body.innerHTML = `
    <div class="forecast-head">${shortName(attacker)} → ${target.name}</div>
    <div class="forecast-big">
      <div><b>${forecast.hit}%</b><span>hit chance</span></div>
      <div><b>${forecast.damage}</b><span>damage</span></div>
      <div><b>${forecast.expected}</b><span>expected</span></div>
    </div>
    <ul class="mod-list">${mods}</ul>
    <div>${forecast.lethal ? '<b class="mod-good">Lethal if it lands.</b>' : `Target HP ${target.hp}/${target.maxHp}${target.shield ? ` + ${target.shield} shield` : ''}.`}
    ${abilityNote ? `<br>${abilityNote}` : ''}</div>`;
}

export function renderTerrainPanel(state, x, y) {
  const ground = terrainAt(state.grid, x, y);
  if (!ground) return;
  $('terrain-body').innerHTML = `<b>${ground.name}</b> — ${ground.blurb}`;
}

export function renderLog(state) {
  const list = $('battle-log');
  list.innerHTML = '';
  for (const line of state.log.slice(0, 4)) {
    const li = document.createElement('li');
    li.textContent = line;
    list.append(li);
  }
}

export function showToast(text, sticky) {
  const toast = $('board-toast');
  toast.textContent = text;
  toast.hidden = false;
  if (!sticky) {
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { toast.hidden = true; }, 2200);
  }
}
export function hideToast() { $('board-toast').hidden = true; }

export function showOverlay(html) {
  const overlay = $('overlay');
  overlay.innerHTML = `<div class="overlay-card">${html}</div>`;
  overlay.hidden = false;
  return overlay;
}
export function hideOverlay() { $('overlay').hidden = true; $('overlay').innerHTML = ''; }
export function overlayVisible() { return !$('overlay').hidden; }

export function missionSelectHtml(missions, progress) {
  const cards = missions.map((mission, index) => {
    const unlocked = index <= progress.unlocked;
    const stars = progress.stars[mission.id] || 0;
    return `<div class="mission-card">
      <b>${mission.name}</b> ${stars ? `<span style="color:#ffd97a">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>` : ''}
      <span>${mission.objective}</span>
      <button type="button" data-mission="${index}" ${unlocked ? '' : 'disabled'}>${unlocked ? 'Play mission' : 'Locked — win the previous mission'}</button>
    </div>`;
  }).join('');
  const roster = wardenClassList().map((cls) => `
    <div class="roster-card" style="border-top:6px solid ${cls.color}">
      <b>${cls.glyph} · ${cls.name}</b>${cls.role}<br>${cls.ability}
    </div>`).join('');
  return `<h2>CHOOSE YOUR FLOOD</h2>
    <p>Six tide-wardens against the rust-born. Mark, then pierce. Shove, then drown. Chain through the wet.</p>
    <div class="mission-grid">${cards}</div>
    <h3>Your wardens</h3><div class="roster-grid">${roster}</div>
    <div class="row"><button type="button" data-action="close">Back to battle</button></div>`;
}

export function helpHtml() {
  return `<h2>HOW TO HOLD THE CANALS</h2>
  <div class="help-table">
    <p><b>Turn order</b> runs by Speed, fastest first — the strip above the board is the whole round. On a warden's turn: move along the blue tiles, then attack or use an ability. Acting ends the turn; moving first is optional.</p>
    <p><b>Combos win fights.</b> Harpooner marks (+25 hit, +4 damage for everyone) → Bellringer pierces the mark. Breakwater and Runner shove enemies into currents and floodwater for bonus damage. Tidecaller chains lightning through wet enemies. Gearwright mends and shields in one motion.</p>
    <p><b>Terrain is a weapon.</b> High ground: +1 range, +15 hit, sees over cover. Crates and reeds: −25 hit against you. Bridges expose you. Currents shove east and hurt. Floodwater soaks — and conducts.</p>
    <p><b>Forecast first.</b> Hover any enemy in range: hit chance, damage and every modifier are named before you commit. A miss always tells you why.</p>
    <p><b>Controls:</b> mouse to select / move / target · arrows or WASD move the cursor · Enter confirms · A ability · Space wait · H help · M mute · R restart.</p>
  </div>
  <div class="row"><button type="button" data-action="close">Back to battle</button></div>`;
}

export function endHtml(state, stars, hasNext) {
  if (!state.won) {
    return `<h2>THE WATER TAKES THE CITY</h2>
      <p>${state.endReason}</p>
      <p>Reposition, use the forecast, and make the terrain fight for you.</p>
      <div class="row">
        <button type="button" data-action="restart">Retry mission</button>
        <button type="button" data-action="missions">Mission select</button>
      </div>`;
  }
  const survivors = state.units.filter((u) => u.side === 'warden' && u.alive);
  const roster = survivors.map((u) => `
    <div class="roster-card" style="border-top:6px solid ${u.color}">
      <b>${u.glyph} · ${shortName(u)}</b>${u.role}<br>HP ${u.hp}/${u.maxHp}
    </div>`).join('');
  return `<h2>SLUICE HELD!</h2>
    <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <p>${state.endReason} Cleared in ${state.round} rounds with ${survivors.length} wardens standing.</p>
    <h3>Wardens standing</h3><div class="roster-grid">${roster}</div>
    <div class="row">
      ${hasNext ? '<button type="button" data-action="next">Next mission</button>' : '<button type="button" data-action="missions">Mission select</button>'}
      <button type="button" data-action="restart">Replay for 3 stars</button>
      <button type="button" data-action="close">Admire the board</button>
    </div>`;
}

export function setSaveNote(text) { $('save-note').textContent = text; }
export function setSoundLabel(muted) { $('btn-sound').textContent = muted ? 'Sound: off' : 'Sound: on'; }
export function setActionButtonsEnabled(enabled, abilityReady) {
  $('btn-attack').disabled = !enabled;
  $('btn-wait').disabled = !enabled;
  $('btn-ability').disabled = !enabled || !abilityReady;
}
