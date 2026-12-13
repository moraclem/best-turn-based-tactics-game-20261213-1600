// DOM HUD: turn-order strip, unit card, action buttons, forecast, battle log.
// Pure presentation — main.js passes state in and receives clicks via callbacks.

import { ABILITIES } from './data.js';
import { living } from './state.js';
import { terrainAt } from './rules.js';

const $ = (id) => document.getElementById(id);
const GLYPH_ICON = {
  pike: '⚔', bow: '🏹', staff: '✚', bell: '🔔',
  husk: '♟', spitter: '♨', brute: '♜', skitter: '♞',
};

export function renderTopBar(game, activeId) {
  $('mission-line').textContent =
    `Mission ${game.missionIndex + 1} · ${game.mission.name}`;
  $('round-num').textContent = game.round;
  $('objective-text').textContent = '🎯 ' + game.mission.objective;
  const wardens = living(game, 'warden').length;
  const wraiths = living(game, 'wraith').length;
  $('forces-text').textContent = `Wardens ${wardens} · Wraiths ${wraiths}`;

  const strip = $('turn-strip');
  strip.innerHTML = '';
  const order = game.queue
    .map((id) => game.units.find((u) => u.id === id))
    .filter(Boolean);
  const activePos = order.findIndex((u) => u.id === activeId);
  order.forEach((unit, i) => {
    const chip = document.createElement('div');
    chip.className = 'turn-chip ' + unit.side
      + (unit.id === activeId ? ' active' : '')
      + (!unit.alive ? ' dead' : '')
      + (activePos >= 0 && i < activePos && unit.alive ? ' done' : '');
    chip.title = `${unit.name} — ${unit.title} · HP ${unit.hp}/${unit.maxHp} · speed ${unit.speed}`
      + (unit.marked > 0 ? ' · marked' : '') + (unit.burning > 0 ? ' · burning' : '');
    chip.innerHTML = `<span class="chip-icon">${GLYPH_ICON[unit.glyph] || '•'}</span>`
      + `<span class="chip-name">${unit.name}</span>`
      + `<span class="chip-hp"><i style="width:${Math.max(0, unit.hp / unit.maxHp * 100)}%"></i></span>`;
    strip.appendChild(chip);
    if (i < order.length - 1) {
      const arrow = document.createElement('span');
      arrow.className = 'turn-arrow'; arrow.textContent = '›';
      strip.appendChild(arrow);
    }
  });
}

function statLine(label, value) {
  return `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`;
}

export function renderUnitCard(game, unit) {
  const card = $('unit-card');
  if (!unit) {
    card.innerHTML = '<p class="muted">Hover a unit to inspect it.</p>';
    return;
  }
  const tile = terrainAt(game, unit.x, unit.y);
  const status = [
    unit.marked > 0 ? '<span class="tag mark">◎ Marked</span>' : '',
    unit.shield > 0 ? `<span class="tag ward">⛨ Ward ${unit.shield}</span>` : '',
    unit.burning > 0 ? '<span class="tag burn">♨ Burning</span>' : '',
  ].join('');
  card.innerHTML = `
    <div class="unit-head ${unit.side}">
      <span class="unit-icon">${GLYPH_ICON[unit.glyph] || '•'}</span>
      <div>
        <h2>${unit.name}</h2>
        <p>${unit.title} · ${unit.side === 'warden' ? 'Warden' : 'Ash wraith'}</p>
      </div>
      <div class="unit-hp">${unit.hp}<small>/${unit.maxHp} HP</small></div>
    </div>
    <div class="hp-track"><i class="${unit.side}" style="width:${unit.hp / unit.maxHp * 100}%"></i></div>
    <p class="blurb">${unit.blurb}</p>
    <div class="stat-grid">
      ${statLine('Move', unit.move)}
      ${statLine('Range', unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}–${unit.range[1]}`)}
      ${statLine('Damage', unit.dmg)}
      ${statLine('Aim', unit.hit + '%')}
      ${statLine('Armor', unit.armor)}
      ${statLine('Speed', unit.speed)}
    </div>
    <p class="tile-line">Standing on <strong>${tile.name}</strong>${tile.cover ? ` · cover −${tile.cover} to be hit` : ''}${tile.high ? ' · high ground' : ''}${tile.hazard ? ` · burns for ${tile.hazard}` : ''}</p>
    ${status ? `<div class="tags">${status}</div>` : ''}`;
}

// Action buttons for the active warden. `mode` is 'move' | 'attack' | ability id.
export function renderActions(game, unit, mode, onPick) {
  const panel = $('action-panel');
  panel.innerHTML = '<h3>Actions</h3>';
  if (!unit || unit.side !== 'warden' || game.phase !== 'playing') {
    panel.innerHTML += `<p class="muted">${game.phase !== 'playing' ? 'The mission is decided.' : 'The wraiths are moving…'}</p>`;
    return;
  }
  const mk = (id, icon, name, sub, disabled, active) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action-btn' + (active ? ' active' : '');
    btn.disabled = disabled;
    btn.innerHTML = `<span class="action-icon">${icon}</span><span class="action-text"><strong>${name}</strong><small>${sub}</small></span>`;
    btn.addEventListener('click', () => onPick(id));
    panel.appendChild(btn);
  };
  mk('move', '➜', unit.hasMoved ? 'Moved' : 'Move',
    unit.hasMoved ? 'Already moved this turn' : `Up to ${unit.move} tiles (blue)`,
    unit.hasMoved, mode === 'move');
  mk('attack', '⚔', unit.hasActed ? 'Acted' : 'Attack',
    unit.hasActed ? 'Action spent' : `Range ${unit.range[0]}–${unit.range[1]} · ${unit.dmg} dmg · red rings`,
    unit.hasActed, mode === 'attack');
  unit.abilities.forEach((id, i) => {
    const ab = ABILITIES[id];
    const cd = unit.cooldowns[id] || 0;
    mk(id, ab.icon, ab.name + (cd ? ` (${cd})` : ''),
      unit.hasActed ? 'Action spent' : cd ? `Ready in ${cd} round${cd > 1 ? 's' : ''}` : ab.text,
      unit.hasActed || cd > 0, mode === id);
  });
  mk('wait', '☾', 'Wait', 'End this unit\'s turn here', false, false);
}

export function renderForecast(game, fc, attacker, target, abilityName = null) {
  const panel = $('forecast-panel');
  if (!fc || !attacker || !target) {
    panel.innerHTML = `<h3>Forecast</h3><p class="muted">Hover an enemy in range to preview the shot — hit chance, damage, and every reason behind both.</p>`;
    return;
  }
  const rows = fc.reasons.map((r) => {
    const val = r.base ? `${r.delta}%` : (r.delta > 0 ? `+${r.delta}` : `${r.delta}`);
    const cls = r.base ? 'base' : r.delta > 0 ? 'good' : 'bad';
    return `<div class="fc-row"><span>${r.label}</span><strong class="${cls}">${val}</strong></div>`;
  }).join('');
  const counter = fc.counter
    ? `<div class="fc-counter">⚠ ${target.name} counters: <strong>${fc.counter.hit}%</strong> for <strong>${fc.counter.dmgMin}–${fc.counter.dmgMax}</strong></div>`
    : '<div class="fc-safe">No counterattack from here.</div>';
  panel.innerHTML = `
    <h3>Forecast${abilityName ? ' · ' + abilityName : ''}</h3>
    <div class="fc-versus"><strong>${attacker.name}</strong> → <strong>${target.name}</strong>
      <span class="fc-hp">HP ${target.hp}${target.shield ? ` +⛨${target.shield}` : ''}</span></div>
    <div class="fc-big"><span class="fc-hit">${fc.hit}%</span>
      <span class="fc-dmg">${fc.dmgMin}–${fc.dmgMax} dmg</span>
      <span class="fc-crit">${fc.crit}% crit</span>
      ${fc.lethal ? '<span class="fc-lethal">LETHAL</span>' : ''}</div>
    <div class="fc-bar"><i style="width:${fc.hit}%"></i></div>
    <div class="fc-rows">${rows}</div>
    ${counter}`;
}

export function renderAbilityForecast(title, lines) {
  const panel = $('forecast-panel');
  panel.innerHTML = `<h3>${title}</h3>` + lines.map((l) => `<p class="fc-note">${l}</p>`).join('');
}

export function renderLog(game) {
  const log = $('log');
  log.innerHTML = game.log.slice(-14)
    .map((e) => `<div class="log-line ${e.kind}"><span class="log-round">R${e.round}</span>${e.text}</div>`)
    .join('');
  log.scrollTop = log.scrollHeight;
}

export function showBanner(text, kind = 'player') {
  const banner = $('phase-banner');
  $('phase-banner-text').textContent = text;
  banner.className = 'show ' + kind;
}

export function hideBanner() {
  $('phase-banner').className = 'hidden';
}

export function showEnd(game, stars) {
  const overlay = $('end-overlay');
  const won = game.phase === 'won';
  $('end-stars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '✦';
  $('end-title').textContent = won
    ? (game.missionIndex >= 2 ? 'The kiln heart goes dark.' : 'The lanterns hold.')
    : 'The light goes out…';
  $('end-body').textContent = won
    ? (game.missionIndex >= 2
      ? 'Every wraith is ash on the wind. The causeway, the grove and the stair will keep their lanterns lit tonight.'
      : `${game.mission.name} is clear. The wardens catch their breath and move on.`)
    : 'The wardens fall, and the ash takes the road. Re-light the lanterns and try a different plan — cover, marks and vents are your friends.';
  const standing = living(game, 'warden').length;
  $('end-stats').innerHTML =
    `<span>Rounds <strong>${game.round}</strong></span>`
    + `<span>Wardens standing <strong>${standing}/4</strong></span>`
    + `<span>Damage dealt <strong>${game.stats.dealt}</strong></span>`
    + `<span>Wraiths felled <strong>${game.stats.kills}</strong></span>`;
  $('btn-next').textContent = won
    ? (game.missionIndex >= 2 ? 'Play the campaign again ↺' : 'Next mission →')
    : 'Retry mission ↺';
  overlay.classList.remove('hidden');
}

export function hideEnd() { $('end-overlay').classList.add('hidden'); }
