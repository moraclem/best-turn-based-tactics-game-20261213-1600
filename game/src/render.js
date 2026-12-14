// Canvas renderer: sunset sky, stepped terrace tiles with visible side
// faces, vector-drawn fighters (one silhouette per class), overlays that
// never hide the board, and all the feedback juice (floaters, lightning,
// splashes, screen shake). No image assets anywhere.

import { tileAt, isFlooded, TIER_COLORS, TIER_SIDE } from './terrain.js';

export const TILE_W = 74;
export const TILE_H = 58;
export const ORIGIN_X = 26;
export const ORIGIN_Y = 58;
const LIFT = 9; // pixels each elevation tier raises a tile

export function tileTop(tile) {
  return {
    x: ORIGIN_X + tile.x * TILE_W,
    y: ORIGIN_Y + tile.y * TILE_H - tile.elev * LIFT,
  };
}
export function tileCenter(tile) {
  const t = tileTop(tile);
  return { x: t.x + TILE_W / 2, y: t.y + TILE_H / 2 };
}

// Which tile is under a canvas pixel? Test from the front rows back so
// lifted tiles win over the ones they overlap.
export function pixelToTile(board, px, py) {
  for (let y = board.height - 1; y >= 0; y--) {
    for (let x = 0; x < board.width; x++) {
      const tile = tileAt(board, x, y);
      const t = tileTop(tile);
      if (px >= t.x && px < t.x + TILE_W && py >= t.y && py < t.y + TILE_H) return tile;
    }
  }
  return null;
}

// Stable pseudo-random from tile coords, for sprouts and sparkles.
function hash2(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974711) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawSky(ctx, w, h, night) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (night) { g.addColorStop(0, '#1b1440'); g.addColorStop(0.55, '#3a2560'); g.addColorStop(1, '#241631'); }
  else { g.addColorStop(0, '#5b2a6e'); g.addColorStop(0.4, '#c94f4f'); g.addColorStop(0.75, '#ff9a3d'); g.addColorStop(1, '#7a3b2e'); }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sun (or moon) low over the ridge.
  ctx.beginPath();
  ctx.arc(w - 130, 74, night ? 26 : 40, 0, Math.PI * 2);
  ctx.fillStyle = night ? '#f4ecd8' : '#ffd98a';
  ctx.shadowColor = night ? '#cfd8ff' : '#ffb347';
  ctx.shadowBlur = 42;
  ctx.fill();
  ctx.shadowBlur = 0;
  if (night) {
    ctx.fillStyle = '#ffffffcc';
    for (let i = 0; i < 70; i++) ctx.fillRect(hash2(i, 3) * w, hash2(i, 7) * 150, 2, 2);
  }
  // Distant ridge silhouettes behind the terraces.
  for (const [base, color] of [[86, '#00000038'], [112, '#00000055']]) {
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= w; x += 47) ctx.lineTo(x, base - 18 - hash2(x, base) * 34);
    ctx.lineTo(w, base + 30); ctx.lineTo(0, base + 30); ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function drawTile(ctx, state, tile, time) {
  const { x, y } = tileTop(tile);
  const flooded = isFlooded(state.board, tile);
  // Side face: the terrace step itself, taller on higher tiers.
  const stepH = 8 + tile.elev * LIFT;
  ctx.fillStyle = flooded ? '#1d4e6e' : TIER_SIDE[tile.elev];
  ctx.fillRect(x, y + TILE_H - 4, TILE_W, stepH);
  ctx.fillStyle = '#00000030';
  ctx.fillRect(x, y + TILE_H - 4, TILE_W, 3);
  // Top face.
  let top = TIER_COLORS[tile.elev];
  if (flooded) top = '#2e8fc7';
  else if (tile.surf === 'm') top = '#8a6a48';
  else if (tile.surf === 'r') top = '#5d8f3e';
  else if (tile.surf === '#') top = '#6e6259';
  else if (tile.surf === 's') top = '#c9b18c';
  else if (tile.surf === 'g') top = '#a87c4f';
  const grad = ctx.createLinearGradient(x, y, x, y + TILE_H);
  grad.addColorStop(0, top);
  grad.addColorStop(1, shade(top, -26));
  ctx.fillStyle = grad;
  roundRect(ctx, x + 1, y + 1, TILE_W - 2, TILE_H - 2, 7);
  ctx.fill();
  ctx.strokeStyle = '#00000038';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (flooded) {
    // Animated water sheen + sparkle.
    ctx.fillStyle = '#ffffff2e';
    const wob = Math.sin(time / 480 + tile.x * 1.3 + tile.y) * 4;
    ctx.beginPath();
    ctx.ellipse(x + TILE_W / 2 + wob, y + TILE_H / 2, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dff4ff';
    for (let i = 0; i < 3; i++) {
      const sx = x + 10 + hash2(tile.x, tile.y, i) * (TILE_W - 20);
      const sy = y + 10 + hash2(tile.y, tile.x, i) * (TILE_H - 20);
      if (Math.sin(time / 300 + i * 2 + tile.x) > 0.4) ctx.fillRect(sx, sy, 3, 2);
    }
  } else if (tile.surf === 'r') {
    // Reed clumps: tall blades that read as cover at a glance.
    ctx.strokeStyle = '#2f5d23';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 9; i++) {
      const bx = x + 8 + hash2(tile.x, tile.y, i) * (TILE_W - 16);
      const by = y + TILE_H - 8 - hash2(tile.y, tile.x, i) * 12;
      const sway = Math.sin(time / 700 + i + tile.x) * 2;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + sway, by - 16, bx + sway * 2, by - 26 - hash2(i, tile.x) * 10); ctx.stroke();
    }
  } else if (tile.surf === '#') {
    ctx.fillStyle = '#574c42';
    roundRect(ctx, x + 8, y + 6, TILE_W - 16, TILE_H - 16, 6); ctx.fill();
    ctx.fillStyle = '#857768';
    roundRect(ctx, x + 14, y + 10, TILE_W - 34, 12, 5); ctx.fill();
  } else if (tile.surf === 's') {
    ctx.fillStyle = '#00000026';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 8, y + 8 + i * 12, TILE_W - 16, 4);
  } else if (tile.surf === 'g') {
    drawGate(ctx, tile, x, y, time);
  } else {
    // Young rice sprouts: soft tufts in rows, lighter than the paddy.
    ctx.strokeStyle = tile.elev >= 2 ? '#a8b84b' : '#69a84f';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const bx = x + 14 + c * 16 + hash2(tile.x, r, c) * 4;
      const by = y + 24 + r * 13;
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx - 4, by - 6, bx - 5, by - 10);
      ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx, by - 7, bx + 1, by - 12);
      ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 4, by - 6, bx + 6, by - 9);
      ctx.stroke();
    }
  }
  // Elevation pips + number: the tier is always readable.
  ctx.fillStyle = '#1d1229cc';
  roundRect(ctx, x + 3, y + 3, 30, 15, 7); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 11px Georgia';
  ctx.textAlign = 'left';
  ctx.fillText(`▲${tile.elev}`, x + 7, y + 14.5);
}

// A floodgate: timber frame, iron wheel, and a clear OPEN/CLOSED sign.
function drawGate(ctx, tile, x, y, time) {
  ctx.fillStyle = '#5e4630';
  ctx.fillRect(x + 10, y + 8, 8, TILE_H - 14);
  ctx.fillRect(x + TILE_W - 18, y + 8, 8, TILE_H - 14);
  ctx.fillRect(x + 8, y + 6, TILE_W - 16, 8);
  const cx = x + TILE_W / 2, cy = y + TILE_H / 2 + 4;
  ctx.strokeStyle = tile.gateOpen ? '#7fd4ff' : '#d8c9a8';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.stroke();
  const spin = tile.gateOpen ? time / 900 : 0.6;
  for (let i = 0; i < 4; i++) {
    const a = spin + i * Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13); ctx.stroke();
  }
  ctx.font = 'bold 10px Georgia';
  ctx.textAlign = 'center';
  ctx.fillStyle = tile.gateOpen ? '#bfeaff' : '#ffe9c4';
  ctx.fillText(tile.gateOpen ? 'OPEN 🌊' : 'SHUT', cx, y + TILE_H - 3);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = v => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt), g = clamp(((n >> 8) & 255) + amt), b = clamp((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// One fighter, drawn from shapes: robe, head, hat/helm, and a weapon that
// names the class. Enemies get horns/spikes; the Dry King gets a crown.
function drawUnit(ctx, state, unit, time) {
  const tile = tileAt(state.board, unit.x, unit.y);
  const c = tileCenter(tile);
  const bob = Math.sin(time / 420 + unit.bobSeed) * 1.6;
  const baseY = c.y + 16 + bob;
  const big = unit.kind === 'dryking' ? 1.5 : unit.kind === 'golem' ? 1.38 : 1.16;
  const flash = performance.now() - unit.flash < 160;

  // Ground shadow + side ring.
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 19, 21 * big, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#00000055'; ctx.fill();
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 19, 23 * big, 8, 0, 0, Math.PI * 2);
  ctx.strokeStyle = unit.side === 'hero' ? '#4db8ff' : '#ff5a4e';
  ctx.lineWidth = 2.6; ctx.stroke();
  if (state.activeId === unit.id) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 19, 28 + Math.sin(time / 200) * 2.5, 10, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.4; ctx.stroke();
  }

  ctx.save();
  ctx.translate(c.x, baseY);
  ctx.scale(big, big);
  const body = flash ? '#ffffff' : unit.color;
  const dark = flash ? '#ffd9d9' : unit.dark;

  if (unit.shape === 'hound') {
    ctx.fillStyle = body;
    roundRect(ctx, -19, -18, 36, 15, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -20, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(13, -27); ctx.lineTo(17, -37); ctx.lineTo(21, -27); ctx.closePath(); ctx.fill();
    ctx.fillRect(-16, -4, 5, 8); ctx.fillRect(9, -4, 5, 8);
    ctx.strokeStyle = dark; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-19, -16); ctx.quadraticCurveTo(-28, -24, -25, -32); ctx.stroke();
  } else {
    // Robe / armour: a tapered trapezoid with a belt.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-13, 2); ctx.lineTo(-8, -26); ctx.lineTo(8, -26); ctx.lineTo(13, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-10, -13, 20, 5);
    ctx.beginPath(); ctx.moveTo(-8, -26); ctx.lineTo(0, -16); ctx.lineTo(8, -26); ctx.closePath();
    ctx.fillStyle = '#ffffff33'; ctx.fill();
    // Head.
    ctx.beginPath(); ctx.arc(0, -33, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = flash ? '#fff' : '#f2c79b'; ctx.fill();
    drawHeadgear(ctx, unit, dark);
    drawWeapon(ctx, unit, body, dark, time);
  }
  ctx.restore();

  // Name plate + HP bar + status icons above the head.
  const plateY = baseY - 52 * big;
  ctx.font = 'bold 11.5px Georgia';
  ctx.textAlign = 'center';
  const label = unit.side === 'hero' ? unit.name : unit.title;
  const w = ctx.measureText(label).width + 12;
  ctx.fillStyle = '#1d1229d9';
  roundRect(ctx, c.x - w / 2, plateY - 11, w, 15, 7); ctx.fill();
  ctx.fillStyle = unit.side === 'hero' ? '#bfe3ff' : '#ffc4b8';
  ctx.fillText(label, c.x, plateY);
  const barW = 46 * big;
  ctx.fillStyle = '#1d1229cc';
  roundRect(ctx, c.x - barW / 2, plateY + 6, barW, 8, 4); ctx.fill();
  ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? '#7ed957' : '#ff5a4e';
  if (unit.hp > 0) { roundRect(ctx, c.x - barW / 2 + 1, plateY + 7, (barW - 2) * unit.hp / unit.maxHp, 6, 3); ctx.fill(); }
  ctx.font = 'bold 10px Georgia';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, c.x, plateY + 13.5);
  const icons = `${unit.soaked ? '💧' : ''}${unit.marked ? '◎' : ''}${unit.shield > 0 ? `🛡${unit.shield}` : ''}`;
  if (icons) { ctx.font = '13px Georgia'; ctx.fillText(icons, c.x, plateY - 16); }
}

function drawHeadgear(ctx, unit, dark) {
  ctx.fillStyle = dark;
  if (unit.shape === 'crown') {
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.moveTo(-10, -38); ctx.lineTo(-10, -50); ctx.lineTo(-4, -42); ctx.lineTo(0, -54);
    ctx.lineTo(4, -42); ctx.lineTo(10, -50); ctx.lineTo(10, -38); ctx.closePath(); ctx.fill();
  } else if (unit.side === 'enemy') {
    // Horned helm for invaders.
    ctx.beginPath(); ctx.arc(0, -35, 9.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-9, -38); ctx.quadraticCurveTo(-17, -44, -15, -52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -38); ctx.quadraticCurveTo(17, -44, 15, -52); ctx.stroke();
  } else {
    // Woven sun hat for wardens.
    ctx.beginPath(); ctx.ellipse(0, -39, 14, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -39, 7.5, Math.PI, 0); ctx.fill();
  }
}

function drawWeapon(ctx, unit, body, dark, time) {
  ctx.lineCap = 'round';
  const sway = Math.sin(time / 500 + unit.bobSeed) * 0.05;
  ctx.save();
  ctx.rotate(sway);
  switch (unit.shape) {
    case 'spear': case 'trident': {
      ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(13, 2); ctx.lineTo(19, -46); ctx.stroke();
      ctx.fillStyle = '#e8eef2';
      ctx.beginPath(); ctx.moveTo(19, -58); ctx.lineTo(14.5, -44); ctx.lineTo(23.5, -44); ctx.closePath(); ctx.fill();
      if (unit.shape === 'trident') { ctx.fillRect(11, -52, 3, 10); ctx.fillRect(24, -52, 3, 10); }
      // Tower shield on the other arm.
      ctx.fillStyle = dark; roundRect(ctx, -24, -30, 15, 30, 5); ctx.fill();
      ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(-16.5, -15, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bow': {
      ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(14, -24, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#f4ecd8'; ctx.lineWidth = 1.4;
      const bx = 14 + Math.cos(1.25) * 17, by = Math.sin(1.25) * 17;
      ctx.beginPath(); ctx.moveTo(bx, -24 - by); ctx.lineTo(bx, -24 + by); ctx.stroke();
      ctx.strokeStyle = '#d8c9a8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(2, -24); ctx.lineTo(24, -24); ctx.stroke();
      break;
    }
    case 'staff': {
      ctx.strokeStyle = '#5e4630'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(17, -44); ctx.stroke();
      ctx.beginPath(); ctx.arc(17, -50, 7, 0, Math.PI * 2);
      ctx.fillStyle = unit.kind === 'storm' ? '#ffe066' : '#b39ddb';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
      break;
    }
    case 'wheel': {
      ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.arc(17, -24, 11, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = time / 1200 + i * Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(17, -24); ctx.lineTo(17 + Math.cos(a) * 11, -24 + Math.sin(a) * 11); ctx.stroke();
      }
      break;
    }
    case 'daggers': {
      ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(-22, -28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -16); ctx.lineTo(23, -30); ctx.stroke();
      break;
    }
    case 'lantern': {
      ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(10, -26); ctx.lineTo(19, -34); ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 18;
      roundRect(ctx, 13, -34, 13, 17, 4); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#8a6d1d'; ctx.lineWidth = 2;
      roundRect(ctx, 13, -34, 13, 17, 4); ctx.stroke();
      break;
    }
    case 'sling': {
      ctx.strokeStyle = '#d8c9a8'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(11, -28); ctx.quadraticCurveTo(26, -44, 20, -30); ctx.stroke();
      ctx.beginPath(); ctx.arc(24, -40, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#9e9e9e'; ctx.fill();
      break;
    }
    case 'axe': case 'hammer': case 'sword': case 'crown': {
      ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(20, -38); ctx.stroke();
      ctx.fillStyle = '#cfd8dc';
      if (unit.shape === 'axe') { ctx.beginPath(); ctx.arc(21, -40, 10, -1.4, 1.2); ctx.lineTo(20, -38); ctx.closePath(); ctx.fill(); }
      else if (unit.shape === 'hammer') { roundRect(ctx, 10, -50, 22, 13, 3); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(20, -56); ctx.lineTo(16, -38); ctx.lineTo(24, -38); ctx.closePath(); ctx.fill(); }
      break;
    }
    case 'wings': {
      ctx.fillStyle = '#ce93d8cc';
      const flap = Math.sin(time / 160) * 5;
      ctx.beginPath(); ctx.ellipse(-19, -34 - flap, 15, 6, -0.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(19, -34 - flap, 15, 6, 0.7, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'golem': {
      ctx.fillStyle = dark;
      roundRect(ctx, -22, -30, 11, 26, 5); ctx.fill();
      roundRect(ctx, 11, -30, 11, 26, 5); ctx.fill();
      ctx.fillStyle = '#cddc39';
      ctx.beginPath(); ctx.arc(0, -20, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: break;
  }
  ctx.restore();
}

// Main draw. view = {moveRange:Map|null, attackSet:Set|null, path:[], hover:tile|null}
export function drawScene(ctx, state, view, time) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.82;
    if (state.shake < 0.3) state.shake = 0;
  }
  drawSky(ctx, w, h, state.mission.id === 'night-defence');
  // Tiles first (back-to-front), then ALL overlays so no row can paint
  // over another row's move/attack tint, then units front-most last.
  for (let y = 0; y < state.board.height; y++) {
    for (let x = 0; x < state.board.width; x++) drawTile(ctx, state, tileAt(state.board, x, y), time);
  }
  for (let y = 0; y < state.board.height; y++) drawRowOverlays(ctx, state, view, y, time);
  const sorted = state.units.filter(u => u.alive).sort((a, b) => a.y - b.y || a.x - b.x);
  for (const u of sorted) drawUnit(ctx, state, u, time);
  drawEffects(ctx, state, time);
  ctx.restore();
}

function drawRowOverlays(ctx, state, view, row, time) {
  const paint = (tile, fill, stroke) => {
    const t = tileTop(tile);
    ctx.fillStyle = fill;
    roundRect(ctx, t.x + 3, t.y + 3, TILE_W - 6, TILE_H - 6, 8); ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.4; ctx.stroke(); }
  };
  if (view.moveRange) {
    for (const node of view.moveRange.values()) {
      if (node.y !== row) continue;
      paint(tileAt(state.board, node.x, node.y), '#4db8ff59', '#bfe9ff');
    }
  }
  if (view.attackSet) {
    for (const key of view.attackSet) {
      const [x, y] = key.split(',').map(Number);
      if (y !== row) continue;
      paint(tileAt(state.board, x, y), '#ff5a4e45', '#ffb3a8');
    }
  }
  if (view.path) {
    for (const step of view.path) {
      if (step.y !== row) continue;
      const c = tileCenter(tileAt(state.board, step.x, step.y));
      ctx.beginPath(); ctx.arc(c.x, c.y + 14, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = '#1d5f8a'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  if (view.hover && view.hover.y === row) {
    const t = tileTop(view.hover);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    roundRect(ctx, t.x + 2, t.y + 2, TILE_W - 4, TILE_H - 4, 8); ctx.stroke();
  }
  if (view.targetTile && view.targetTile.y === row) {
    const c = tileCenter(view.targetTile);
    const r = 24 + Math.sin(time / 180) * 3;
    ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(c.x, c.y - 8, r, 0, Math.PI * 2); ctx.stroke();
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      ctx.beginPath();
      ctx.moveTo(c.x + Math.cos(a) * (r + 2), c.y - 8 + Math.sin(a) * (r + 2));
      ctx.lineTo(c.x + Math.cos(a) * (r + 11), c.y - 8 + Math.sin(a) * (r + 11));
      ctx.stroke();
    }
  }
}

function drawEffects(ctx, state, time) {
  const now = performance.now();
  // Lightning beams: jagged polylines that fade fast.
  state.beams = state.beams.filter(b => now - b.born < 650);
  for (const b of state.beams) {
    const a = tileCenter(tileAt(state.board, b.x1, b.y1));
    const c = tileCenter(tileAt(state.board, b.x2, b.y2));
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3.6;
    ctx.shadowColor = '#ffd94d'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 26);
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      ctx.lineTo(a.x + (c.x - a.x) * t + (hash2(i, b.born % 97) - 0.5) * 22,
                 a.y - 26 + (c.y - a.y) * t + (hash2(b.born % 89, i) - 0.5) * 22);
    }
    ctx.lineTo(c.x, c.y - 26);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // Splash rings on flooded tiles.
  state.splashes = state.splashes.filter(s => now - s.born < 900);
  for (const s of state.splashes) {
    const c = tileCenter(tileAt(state.board, s.x, s.y));
    const t = (now - s.born) / 900;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 8, 8 + t * 26, 3 + t * 9, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(191,234,255,${1 - t})`;
    ctx.lineWidth = 2.6; ctx.stroke();
  }
  // Floating combat text: damage, misses with reasons, status gains.
  state.floaters = state.floaters.filter(f => now - f.born < 1900);
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const c = tileCenter(tileAt(state.board, f.x, f.y));
    const t = (now - f.born) / 1900;
    ctx.globalAlpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    ctx.font = `bold ${f.big ? 21 : 16}px Georgia`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1d1229';
    const fy = c.y - 62 - t * 34;
    ctx.strokeText(f.text, c.x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, c.x, fy);
    ctx.globalAlpha = 1;
  }
}
