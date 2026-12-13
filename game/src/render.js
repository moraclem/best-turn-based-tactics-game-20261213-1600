// render.js — canvas drawing: canal terrain, translucent range overlays that never hide
// the board, one unmistakable silhouette per unit class, and floating combat feedback.
import { BOARD_W, BOARD_H, TILE_PX } from './board.js';
import { hashText } from './rng.js';

const TILE_COLORS = {
  '.': ['#2e5f63', '#2a585d'], '~': ['#14586e', '#11506a'], '=': ['#8a6a3b', '#7d6034'],
  '^': ['#6d5a8f', '#635284'], '#': ['#3d3a4a', '#363344'], 'c': ['#7a5c33', '#70542e'],
  '!': ['#0e6e7e', '#0c6373'], 'S': ['#8a6a1f', '#7d601c'], 'g': ['#4a4a55', '#42424d'],
  'r': ['#2c6e5a', '#276452'],
};

function tileHash(x, y, salt) { return hashText(`${x}:${y}:${salt}`) % 1000 / 1000; }

export function drawTerrainTile(ctx, ch, x, y, time) {
  const px = x * TILE_PX; const py = y * TILE_PX;
  const colors = TILE_COLORS[ch] || TILE_COLORS['.'];
  ctx.fillStyle = colors[(x + y) % 2];
  ctx.fillRect(px, py, TILE_PX, TILE_PX);
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py, TILE_PX, TILE_PX); ctx.clip();
  if (ch === '.') {
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, TILE_PX - 6, TILE_PX - 6);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    const cx = px + 10 + tileHash(x, y, 'a') * 40; const cy = py + 10 + tileHash(x, y, 'b') * 40;
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  } else if (ch === '~' || ch === '!') {
    ctx.strokeStyle = ch === '!' ? 'rgba(160,255,240,0.75)' : 'rgba(150,225,255,0.5)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let row = 0; row < 3; row++) {
      const wy = py + 14 + row * 18;
      const drift = Math.sin(time / 700 + x + row) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + drift, wy);
      ctx.quadraticCurveTo(px + 22 + drift, wy - 7, px + 34 + drift, wy);
      ctx.quadraticCurveTo(px + 46 + drift, wy + 7, px + 56 + drift, wy);
      ctx.stroke();
    }
    if (ch === '!') {
      ctx.fillStyle = '#ffe74c';
      for (const off of [16, 40]) {
        ctx.beginPath();
        ctx.moveTo(px + off, py + 22); ctx.lineTo(px + off + 14, py + 32); ctx.lineTo(px + off, py + 42);
        ctx.lineTo(px + off + 5, py + 32); ctx.closePath(); ctx.fill();
      }
      ctx.font = '800 11px Trebuchet MS, sans-serif'; ctx.fillStyle = '#eafffb';
      ctx.fillText('CURRENT', px + 4, py + 12);
    }
  } else if (ch === '=') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 1; i < 4; i++) ctx.fillRect(px, py + i * 16 - 2, TILE_PX, 4);
    ctx.fillStyle = '#e8b64c';
    ctx.fillRect(px, py + 2, TILE_PX, 5); ctx.fillRect(px, py + TILE_PX - 7, TILE_PX, 5);
    ctx.fillStyle = '#5c431a';
    for (const bx of [8, 30, 52]) { ctx.beginPath(); ctx.arc(px + bx, py + 32, 3, 0, Math.PI * 2); ctx.fill(); }
  } else if (ch === '^') {
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 50); ctx.lineTo(px + 32, py + 12); ctx.lineTo(px + 58, py + 50);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d9c7ff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#efe7ff'; ctx.font = '800 12px Trebuchet MS, sans-serif';
    ctx.fillText('HIGH +1', px + 12, py + 13);
  } else if (ch === '#' || ch === 'g') {
    ctx.fillStyle = ch === '#' ? '#4b4660' : '#5a5a68';
    ctx.fillRect(px + 5, py + 8, TILE_PX - 10, TILE_PX - 13);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 8, TILE_PX - 10, TILE_PX - 13);
    if (ch === '#') {
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(px + 14, py + 20, 10, 12); ctx.fillRect(px + 40, py + 20, 10, 12);
      ctx.fillStyle = '#2e2a3d'; ctx.fillRect(px + 26, py + 38, 12, 22);
    } else {
      drawGear(ctx, px + 32, py + 32, 19, '#c9973f', time / 2400 + x);
      drawGear(ctx, px + 48, py + 16, 10, '#8d99ae', -time / 1800 + y);
    }
  } else if (ch === 'c') {
    for (const [ox, oy, s] of [[8, 26, 30], [34, 14, 26], [22, 40, 24]]) {
      ctx.fillStyle = '#9a743f'; ctx.fillRect(px + ox, py + oy, s, s - 4);
      ctx.strokeStyle = '#5c431a'; ctx.lineWidth = 2.5; ctx.strokeRect(px + ox, py + oy, s, s - 4);
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy); ctx.lineTo(px + ox + s, py + oy + s - 4);
      ctx.moveTo(px + ox + s, py + oy); ctx.lineTo(px + ox, py + oy + s - 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe9ad'; ctx.font = '800 11px Trebuchet MS, sans-serif';
    ctx.fillText('COVER', px + 15, py + 12);
  } else if (ch === 'S') {
    ctx.fillStyle = '#14606e'; ctx.fillRect(px, py, TILE_PX, TILE_PX);
    drawGear(ctx, px + 32, py + 27, 21, '#e8b64c', time / 3000);
    ctx.fillStyle = '#0a2530';
    ctx.beginPath(); ctx.arc(px + 32, py + 27, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(6,24,32,0.88)'; ctx.fillRect(px + 7, py + 47, 50, 14);
    ctx.fillStyle = '#ffe74c'; ctx.font = '900 12px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('SLUICE', px + 32, py + 58); ctx.textAlign = 'left';
  } else if (ch === 'r') {
    ctx.strokeStyle = '#57b86b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const rx = px + 8 + i * 8 + tileHash(x, y, `r${i}`) * 4;
      ctx.beginPath(); ctx.moveTo(rx, py + 58);
      ctx.quadraticCurveTo(rx + 3, py + 34, rx + (i % 2 ? 7 : -5), py + 12 + tileHash(x, y, `s${i}`) * 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#d8ffd8'; ctx.font = '800 10.5px Trebuchet MS, sans-serif';
    ctx.fillText('REEDS', px + 14, py + 11);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(4,24,32,0.55)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE_PX - 1, TILE_PX - 1);
}

export function drawGear(ctx, cx, cy, radius, color, angle) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillRect(-radius * 0.18, -radius * 1.18, radius * 0.36, radius * 0.42);
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function bodyPath(ctx, shape, cx, cy, r) {
  ctx.beginPath();
  switch (shape) {
    case 'shield': // broad door-shield
      ctx.moveTo(cx - r, cy - r * 0.9); ctx.lineTo(cx + r, cy - r * 0.9);
      ctx.lineTo(cx + r * 0.82, cy + r * 0.45); ctx.lineTo(cx, cy + r * 1.1);
      ctx.lineTo(cx - r * 0.82, cy + r * 0.45); ctx.closePath(); break;
    case 'harpoon': // tall diamond
      ctx.moveTo(cx, cy - r * 1.2); ctx.lineTo(cx + r * 0.72, cy);
      ctx.lineTo(cx, cy + r * 1.2); ctx.lineTo(cx - r * 0.72, cy); ctx.closePath(); break;
    case 'wave': // teardrop
      ctx.moveTo(cx, cy - r * 1.25);
      ctx.quadraticCurveTo(cx + r * 1.05, cy + r * 0.25, cx + r * 0.55, cy + r * 0.95);
      ctx.quadraticCurveTo(cx, cy + r * 1.25, cx - r * 0.55, cy + r * 0.95);
      ctx.quadraticCurveTo(cx - r * 1.05, cy + r * 0.25, cx, cy - r * 1.25); break;
    case 'gear': // octagon
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = cx + Math.cos(a) * r; const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); break;
    case 'spear': // slim kite
      ctx.moveTo(cx + r * 0.35, cy - r * 1.3); ctx.lineTo(cx + r * 0.85, cy + r * 0.7);
      ctx.lineTo(cx - r * 0.2, cy + r * 1.05); ctx.lineTo(cx - r * 0.8, cy - r * 0.35);
      ctx.closePath(); break;
    case 'bell': // bell dome
      ctx.moveTo(cx - r * 0.95, cy + r * 0.85);
      ctx.quadraticCurveTo(cx - r * 0.9, cy - r * 0.75, cx, cy - r * 1.05);
      ctx.quadraticCurveTo(cx + r * 0.9, cy - r * 0.75, cx + r * 0.95, cy + r * 0.85);
      ctx.closePath(); break;
    case 'spider': // wide crab
      ctx.ellipse(cx, cy, r * 1.15, r * 0.78, 0, 0, Math.PI * 2); break;
    case 'brute': // massive square
      ctx.rect(cx - r * 1.05, cy - r * 1.05, r * 2.1, r * 2.1); break;
    case 'spitter': // round tank
      ctx.arc(cx, cy, r * 0.95, 0, Math.PI * 2); break;
    case 'fin': // shark fin triangle
      ctx.moveTo(cx - r, cy + r * 0.95);
      ctx.quadraticCurveTo(cx - r * 0.1, cy - r * 1.3, cx + r * 0.95, cy + r * 0.95);
      ctx.closePath(); break;
    case 'aegis': // tower
      ctx.rect(cx - r * 0.8, cy - r * 1.2, r * 1.6, r * 2.3); break;
    case 'keg': // barrel
      ctx.ellipse(cx, cy, r * 0.82, r * 1.05, 0, 0, Math.PI * 2); break;
    case 'wings': // winged V
      ctx.moveTo(cx, cy - r * 0.55); ctx.lineTo(cx + r * 1.3, cy - r * 1.05);
      ctx.lineTo(cx + r * 0.55, cy + r * 0.35); ctx.lineTo(cx + r * 0.3, cy + r * 1.15);
      ctx.lineTo(cx - r * 0.3, cy + r * 1.15); ctx.lineTo(cx - r * 0.55, cy + r * 0.35);
      ctx.lineTo(cx - r * 1.3, cy - r * 1.05); ctx.closePath(); break;
    case 'ghost': // wavy shroud
      ctx.moveTo(cx - r * 0.85, cy + r * 1.05);
      ctx.quadraticCurveTo(cx - r * 0.95, cy - r * 1.1, cx, cy - r * 1.15);
      ctx.quadraticCurveTo(cx + r * 0.95, cy - r * 1.1, cx + r * 0.85, cy + r * 1.05);
      ctx.lineTo(cx + r * 0.42, cy + r * 0.72); ctx.lineTo(cx, cy + r * 1.05);
      ctx.lineTo(cx - r * 0.42, cy + r * 0.72); ctx.closePath(); break;
    case 'boss': // crowned engine disc handled by caller gear, body is a spiked ring
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rr = i % 2 ? r * 0.92 : r * 1.22;
        const px = cx + Math.cos(a) * rr; const py = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); break;
    default: // engineer: rounded worker
      ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  }
}

export function drawUnit(ctx, unit, time, isActive, isSelected) {
  const cx = unit.x * TILE_PX + TILE_PX / 2;
  const cy = unit.y * TILE_PX + TILE_PX / 2 - 2;
  const r = unit.boss ? 27 : 19;
  const bob = Math.sin(time / 480 + unit.x * 1.7 + unit.y) * 1.6;
  // ground shadow + side ring: teal/gold wardens, rust-red enemies, cream engineers
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r + 6, r * 0.95, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = isActive ? 5 : 3.5;
  ctx.strokeStyle = unit.side === 'warden' ? '#ffd97a' : unit.kind === 'engineer' ? '#fff3d6' : '#ff5964';
  ctx.beginPath(); ctx.ellipse(cx, cy + r + 6, r + 3, 10, 0, 0, Math.PI * 2); ctx.stroke();
  if (isSelected) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]); ctx.lineDashOffset = -time / 60;
    ctx.beginPath(); ctx.arc(cx, cy + bob, r + 10, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (unit.shape === 'boss') drawGear(ctx, cx, cy + bob, 30, '#7c2d3e', time / 2600);
  bodyPath(ctx, unit.shape, cx, cy + bob, r);
  ctx.fillStyle = unit.flash > 0 ? '#ffffff' : unit.color;
  ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = unit.trim; ctx.stroke();
  // face / glyph medallion
  ctx.fillStyle = 'rgba(6,24,32,0.88)';
  ctx.beginPath(); ctx.arc(cx, cy + bob - 2, unit.boss ? 13 : 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${unit.boss ? 16 : 13}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(unit.glyph, cx, cy + bob - 1);
  ctx.textBaseline = 'alphabetic';
  // weapon tick marks so ranged vs melee reads instantly
  if (unit.range > 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.55, cy + bob - r * 0.75);
    ctx.lineTo(cx + r * 1.15, cy + bob - r * 1.15);
    ctx.stroke();
    ctx.fillStyle = '#ffe74c';
    ctx.beginPath(); ctx.arc(cx + r * 1.18, cy + bob - r * 1.18, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  // status badges: lantern mark, wet droplet, shield pips
  if (unit.marked > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(cx - r - 2, cy - r - 4, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a5510'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#5c3d05'; ctx.font = '900 11px Trebuchet MS, sans-serif';
    ctx.fillText('!', cx - r - 2, cy - r);
  }
  if (unit.wet) {
    ctx.fillStyle = '#7dd7ff';
    ctx.beginPath();
    ctx.moveTo(cx + r + 3, cy - r - 12);
    ctx.quadraticCurveTo(cx + r + 11, cy - r, cx + r + 3, cy - r + 3);
    ctx.quadraticCurveTo(cx + r - 5, cy - r, cx + r + 3, cy - r - 12);
    ctx.fill();
  }
  ctx.textAlign = 'left';
  // HP bar with numbers
  const barW = unit.boss ? 58 : 46;
  const barX = cx - barW / 2; const barY = unit.y * TILE_PX + TILE_PX - 13;
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 11);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'warden' ? '#57d977' : '#ff5964';
  ctx.fillRect(barX, barY, barW * frac, 9);
  if (unit.shield > 0) {
    ctx.fillStyle = '#9fe3d8';
    ctx.fillRect(barX, barY - 5, Math.min(barW, unit.shield * 3.4), 4);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = '800 10px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, cx, barY + 9);
  ctx.textAlign = 'left';
  if (unit.boss) {
    // Crown ticks over the engine disc; the name lives in the panel and turn strip.
    ctx.strokeStyle = '#ffe74c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - r - 12); ctx.lineTo(cx - 10, cy - r - 22);
    ctx.moveTo(cx, cy - r - 14); ctx.lineTo(cx, cy - r - 26);
    ctx.moveTo(cx + 16, cy - r - 12); ctx.lineTo(cx + 10, cy - r - 22);
    ctx.stroke();
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let terrainCache = null;
  let terrainCacheKey = '';

  function terrainLayer(state, time) {
    // Animated water makes a full cache stale; cache only the still frame bucket.
    const bucket = Math.floor(time / 900);
    const key = `${state.mission.id}:${bucket}`;
    if (terrainCache && terrainCacheKey === key) return terrainCache;
    const layer = document.createElement('canvas');
    layer.width = BOARD_W * TILE_PX; layer.height = BOARD_H * TILE_PX;
    const lctx = layer.getContext('2d');
    for (let y = 0; y < BOARD_H; y++) {
      for (let x = 0; x < BOARD_W; x++) drawTerrainTile(lctx, state.grid[y][x], x, y, bucket * 900);
    }
    terrainCache = layer; terrainCacheKey = key;
    return layer;
  }

  function draw(state, view) {
    const time = view.time;
    ctx.save();
    if (view.shake > 0) {
      const mag = view.shake;
      ctx.translate(Math.sin(time / 31) * mag, Math.cos(time / 27) * mag * 0.7);
    }
    ctx.drawImage(terrainLayer(state, time), 0, 0);
    // movement overlay: translucent blue, board stays readable underneath
    for (const tile of view.moveTiles || []) {
      ctx.fillStyle = 'rgba(64, 170, 255, 0.27)';
      ctx.fillRect(tile.x * TILE_PX + 2, tile.y * TILE_PX + 2, TILE_PX - 4, TILE_PX - 4);
      ctx.strokeStyle = 'rgba(170, 225, 255, 0.75)'; ctx.lineWidth = 1.8;
      ctx.strokeRect(tile.x * TILE_PX + 3, tile.y * TILE_PX + 3, TILE_PX - 6, TILE_PX - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(tile.x * TILE_PX + 32, tile.y * TILE_PX + 32, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    // attack range: red corner brackets, never a filled wash over units
    for (const tile of view.attackTiles || []) {
      const px = tile.x * TILE_PX; const py = tile.y * TILE_PX;
      ctx.strokeStyle = 'rgba(255, 89, 100, 0.82)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      const c = 11;
      ctx.beginPath();
      ctx.moveTo(px + 4, py + 4 + c); ctx.lineTo(px + 4, py + 4); ctx.lineTo(px + 4 + c, py + 4);
      ctx.moveTo(px + TILE_PX - 4 - c, py + 4); ctx.lineTo(px + TILE_PX - 4, py + 4); ctx.lineTo(px + TILE_PX - 4, py + 4 + c);
      ctx.moveTo(px + TILE_PX - 4, py + TILE_PX - 4 - c); ctx.lineTo(px + TILE_PX - 4, py + TILE_PX - 4); ctx.lineTo(px + TILE_PX - 4 - c, py + TILE_PX - 4);
      ctx.moveTo(px + 4 + c, py + TILE_PX - 4); ctx.lineTo(px + 4, py + TILE_PX - 4); ctx.lineTo(px + 4, py + TILE_PX - 4 - c);
      ctx.stroke();
    }
    // ability targets: gold rings on the units themselves
    for (const target of view.abilityTargets || []) {
      ctx.strokeStyle = '#ffe74c'; ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]); ctx.lineDashOffset = time / 70;
      ctx.beginPath();
      ctx.arc(target.x * TILE_PX + 32, target.y * TILE_PX + 30, 27, 0, Math.PI * 2);
      ctx.stroke(); ctx.setLineDash([]);
    }
    if (view.pathTiles && view.pathTiles.length) {
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.setLineDash([2, 9]);
      ctx.beginPath();
      const from = view.pathFrom;
      ctx.moveTo(from.x * TILE_PX + 32, from.y * TILE_PX + 32);
      for (const p of view.pathTiles) ctx.lineTo(p.x * TILE_PX + 32, p.y * TILE_PX + 32);
      ctx.stroke(); ctx.setLineDash([]);
    }
    if (view.hover) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.strokeRect(view.hover.x * TILE_PX + 2, view.hover.y * TILE_PX + 2, TILE_PX - 4, TILE_PX - 4);
    }
    if (view.cursor) {
      ctx.strokeStyle = '#ffe74c'; ctx.lineWidth = 3;
      const px = view.cursor.x * TILE_PX; const py = view.cursor.y * TILE_PX;
      ctx.beginPath();
      ctx.moveTo(px + 32, py + 6); ctx.lineTo(px + 40, py + 18); ctx.lineTo(px + 24, py + 18);
      ctx.closePath(); ctx.stroke();
    }
    const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
    for (const unit of sorted) {
      drawUnit(ctx, unit, time, view.active === unit, view.selected === unit);
    }
    // chain-lightning bolts
    for (const bolt of view.bolts || []) {
      const cx = bolt.x * TILE_PX + 32; const cy = bolt.y * TILE_PX + 30;
      ctx.strokeStyle = '#b8fff1'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy - 34); ctx.lineTo(cx - 6, cy - 8); ctx.lineTo(cx + 5, cy - 6);
      ctx.lineTo(cx - 9, cy + 26); ctx.stroke();
      ctx.strokeStyle = 'rgba(123,241,211,0.55)'; ctx.lineWidth = 9; ctx.stroke();
    }
    // floating combat text
    ctx.textAlign = 'center';
    for (const floater of view.floats || []) {
      const age = (time - floater.born) / 1400;
      if (age < 0 || age > 1) continue;
      ctx.globalAlpha = 1 - age * age;
      ctx.font = '900 21px Trebuchet MS, sans-serif';
      const fx = floater.x * TILE_PX + 32;
      const fy = floater.y * TILE_PX + 8 - age * 34;
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(4,24,32,0.9)';
      ctx.strokeText(floater.text, fx, fy);
      ctx.fillStyle = floater.color;
      ctx.fillText(floater.text, fx, fy);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.restore();
  }

  return { draw, invalidateTerrain() { terrainCache = null; } };
}
