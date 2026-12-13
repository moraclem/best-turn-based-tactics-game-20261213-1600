// Canvas renderer: terrain, overlays, unit silhouettes and effects.
// Overlays are translucent fills with bright rims and corner ticks, so the
// board underneath always stays readable (a range wash must never hide it).

import { COLS, ROWS } from './data.js';
import { terrainAt, key } from './rules.js';

export const TILE = 72;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

// Small deterministic hash so tile decoration is stable between frames.
function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

const TILE_FILL = {
  '.': ['#3d4a4a', '#43524e'], ',': ['#42514a', '#48564d'],
  'T': ['#2e4a3a', '#33523f'], '^': ['#5a5a52', '#626257'],
  '~': ['#274b5c', '#2b5266'], '#': ['#4a4442', '#524b48'],
  '*': ['#4a3430', '#523a34'], 'S': ['#4d4a3a', '#55513f'],
  'x': ['#3a3330', '#403834'],
};

function drawTerrainTile(ctx, game, x, y, time) {
  const ch = game.grid[y][x];
  const px = x * TILE, py = y * TILE;
  const fills = TILE_FILL[ch] || TILE_FILL['.'];
  ctx.fillStyle = fills[(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);

  // Stone seams + speckles.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 3; i++) {
    const sx = px + 8 + hash(x, y, i) * (TILE - 16);
    const sy = py + 8 + hash(x, y, i + 9) * (TILE - 16);
    ctx.fillRect(sx, sy, 3, 2);
  }

  if (ch === 'T') drawGrove(ctx, px, py, x, y, time);
  else if (ch === '^') drawLedge(ctx, px, py, x, y);
  else if (ch === '~') drawShallows(ctx, px, py, x, y, time);
  else if (ch === '#') drawRuin(ctx, px, py, x, y);
  else if (ch === '*') drawVent(ctx, px, py, x, y, time);
  else if (ch === 'S') drawShrine(ctx, px, py, time);
  else if (ch === 'x') drawScorched(ctx, px, py, x, y);
}

function drawGrove(ctx, px, py, x, y, time) {
  // Three lantern pines; the hanging lantern says "cover" at a glance.
  const trees = [[20, 44, 17], [50, 38, 20], [36, 56, 14]];
  for (const [ox, oy, r] of trees) {
    const sway = Math.sin(time / 1400 + hash(x, y, ox) * 6) * 1.2;
    ctx.fillStyle = '#24382c';
    ctx.beginPath(); ctx.ellipse(px + ox, py + oy + r * 0.55, r * 0.95, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f5d43';
    ctx.beginPath(); ctx.arc(px + ox + sway, py + oy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a7250';
    ctx.beginPath(); ctx.arc(px + ox - r * 0.3 + sway, py + oy - r * 0.35, r * 0.62, 0, Math.PI * 2); ctx.fill();
  }
  const glow = 0.75 + Math.sin(time / 500 + x) * 0.25;
  ctx.fillStyle = `rgba(255,190,90,${0.9 * glow})`;
  ctx.beginPath(); ctx.arc(px + 36, py + 30, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(255,170,60,${0.22 * glow})`;
  ctx.beginPath(); ctx.arc(px + 36, py + 30, 11, 0, Math.PI * 2); ctx.fill();
}

function drawLedge(ctx, px, py, x, y) {
  ctx.fillStyle = '#6d6c60';
  ctx.beginPath();
  ctx.moveTo(px + 4, py + TILE - 6); ctx.lineTo(px + 14, py + 16);
  ctx.lineTo(px + TILE - 14, py + 16); ctx.lineTo(px + TILE - 4, py + TILE - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7d7c6e';
  ctx.fillRect(px + 14, py + 12, TILE - 28, 8);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 3; i++) {
    const ly = py + 30 + i * 12 + hash(x, y, i) * 4;
    ctx.beginPath(); ctx.moveTo(px + 12, ly); ctx.lineTo(px + TILE - 12, ly - 3); ctx.stroke();
  }
  // Up-chevrons: this tile is high ground.
  ctx.strokeStyle = 'rgba(255,225,160,0.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(px + 28, py + 26); ctx.lineTo(px + 36, py + 19); ctx.lineTo(px + 44, py + 26);
  ctx.stroke();
}

function drawShallows(ctx, px, py, x, y, time) {
  ctx.strokeStyle = 'rgba(150,210,235,0.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = py + 18 + i * 18 + Math.sin(time / 700 + x * 2 + i) * 2;
    ctx.beginPath();
    for (let sx = 0; sx <= TILE; sx += 8) {
      const yy = wy + Math.sin((sx + time / 9) / 11 + i * 2) * 2.4;
      if (sx === 0) ctx.moveTo(px + sx, yy); else ctx.lineTo(px + sx, yy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,240,250,0.35)';
  ctx.beginPath(); ctx.ellipse(px + 20 + hash(x, y, 3) * 30, py + 52, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
}

function drawRuin(ctx, px, py, x, y) {
  ctx.fillStyle = '#5d554f';
  ctx.fillRect(px + 8, py + 14, TILE - 16, TILE - 20);
  ctx.fillStyle = '#6e645c';
  ctx.fillRect(px + 8, py + 14, TILE - 16, 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
  for (let r = 0; r < 3; r++) {
    const ry = py + 26 + r * 14;
    ctx.beginPath(); ctx.moveTo(px + 8, ry); ctx.lineTo(px + TILE - 8, ry); ctx.stroke();
    const off = (r % 2) * 14 + hash(x, y, r) * 6;
    ctx.beginPath(); ctx.moveTo(px + 22 + off, ry); ctx.lineTo(px + 22 + off, ry + 14); ctx.stroke();
  }
  ctx.fillStyle = '#7a6f66';
  ctx.fillRect(px + 14, py + 4, 16, 12);
  ctx.fillRect(px + TILE - 32, py + 6, 13, 10);
  // Moss creeping over the break.
  ctx.fillStyle = 'rgba(90,140,90,0.55)';
  ctx.beginPath(); ctx.ellipse(px + 18, py + 16, 12, 5, 0.4, 0, Math.PI * 2); ctx.fill();
}

function drawVent(ctx, px, py, x, y, time) {
  ctx.fillStyle = '#2c1e1a';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 40, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
  const pulse = 0.7 + Math.sin(time / 260 + x * 3 + y) * 0.3;
  ctx.fillStyle = `rgba(255,110,40,${0.85 * pulse})`;
  ctx.beginPath(); ctx.ellipse(px + 36, py + 40, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(255,200,90,${0.9 * pulse})`;
  ctx.beginPath(); ctx.ellipse(px + 36, py + 40, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,90,30,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = hash(x, y, i + 20) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(px + 36 + Math.cos(a) * 14, py + 40 + Math.sin(a) * 8);
    ctx.lineTo(px + 36 + Math.cos(a) * 27, py + 40 + Math.sin(a) * 16);
    ctx.stroke();
  }
  // Rising embers.
  ctx.fillStyle = 'rgba(255,170,80,0.9)';
  for (let i = 0; i < 4; i++) {
    const t = ((time / 900) + hash(x, y, i + 30)) % 1;
    ctx.fillRect(px + 26 + hash(x, y, i + 40) * 20, py + 38 - t * 30, 2.5, 2.5);
  }
}

function drawShrine(ctx, px, py, time) {
  ctx.strokeStyle = 'rgba(255,220,150,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px + 36, py + 38, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#6b6350';
  ctx.fillRect(px + 28, py + 34, 16, 22);
  ctx.fillStyle = '#7d7460';
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 34); ctx.lineTo(px + 36, py + 20); ctx.lineTo(px + 48, py + 34);
  ctx.closePath(); ctx.fill();
  const glow = 0.8 + Math.sin(time / 600) * 0.2;
  ctx.fillStyle = `rgba(255,215,130,${glow})`;
  ctx.beginPath(); ctx.arc(px + 36, py + 44, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(255,200,100,${0.25 * glow})`;
  ctx.beginPath(); ctx.arc(px + 36, py + 44, 15, 0, Math.PI * 2); ctx.fill();
}

function drawScorched(ctx, px, py, x, y) {
  ctx.fillStyle = 'rgba(20,16,14,0.5)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 38, 26, 18, hash(x, y, 5), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,50,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(px + 16, py + 50); ctx.lineTo(px + 36, py + 36); ctx.lineTo(px + 56, py + 48); ctx.stroke();
}

// --- overlays -------------------------------------------------------------
function overlayTile(ctx, x, y, fill, rim) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = fill;
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = rim; ctx.lineWidth = 2;
  ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
}

function cornerTicks(ctx, x, y, color) {
  const px = x * TILE, py = y * TILE, L = 13;
  ctx.strokeStyle = color; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (const [cx, cy, dx, dy] of [[4, 4, 1, 1], [TILE - 4, 4, -1, 1], [4, TILE - 4, 1, -1], [TILE - 4, TILE - 4, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(px + cx + dx * L, py + cy);
    ctx.lineTo(px + cx, py + cy);
    ctx.lineTo(px + cx, py + cy + dy * L);
    ctx.stroke();
  }
}

function drawOverlays(ctx, game, view, time) {
  const pulse = 0.5 + Math.sin(time / 320) * 0.14;
  if (view.moveTiles) {
    for (const node of view.moveTiles.values()) {
      if (node.cost === 0) continue;
      overlayTile(ctx, node.x, node.y, `rgba(90,170,255,${0.13 + pulse * 0.05})`, 'rgba(140,205,255,0.55)');
      ctx.fillStyle = 'rgba(210,238,255,0.8)';
      ctx.beginPath(); ctx.arc(node.x * TILE + 36, node.y * TILE + 36, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (view.abilityTiles) {
    for (const t of view.abilityTiles) {
      overlayTile(ctx, t.x, t.y, 'rgba(255,190,80,0.20)', 'rgba(255,205,110,0.85)');
    }
  }
  if (view.blastTiles) {
    for (const t of view.blastTiles) {
      overlayTile(ctx, t.x, t.y, `rgba(255,90,50,${0.30 + pulse * 0.12})`, 'rgba(255,150,90,0.95)');
    }
  }
  if (view.pathPreview && view.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,190,0.95)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.setLineDash([1, 11]);
    ctx.beginPath();
    view.pathPreview.forEach((p, i) => {
      const cx = p.x * TILE + 36, cy = p.y * TILE + 36;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const end = view.pathPreview[view.pathPreview.length - 1];
    cornerTicks(ctx, end.x, end.y, '#ffe9b0');
  }
  if (view.attackTargets) {
    for (const t of view.attackTargets) cornerTicks(ctx, t.x, t.y, `rgba(255,92,72,${0.75 + pulse * 0.25})`);
  }
  if (view.hover && view.hoverInBoard) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(view.hover.x * TILE + 1.5, view.hover.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  if (view.cursor) cornerTicks(ctx, view.cursor.x, view.cursor.y, 'rgba(255,255,255,0.65)');
}

// --- units ----------------------------------------------------------------
const SIDE_STYLE = {
  warden: { cloak: '#1f6f6a', cloakDark: '#17524e', trim: '#ffcf7a', skin: '#e8b98d', ring: '#ffd98a' },
  wraith: { cloak: '#4a3550', cloakDark: '#38273e', trim: '#ff7a52', skin: '#c9b8a6', ring: '#ff8a66' },
};

function drawUnit(ctx, game, unit, view, time) {
  const cx = unit.px * TILE + 36 + unit.lungeX;
  const bob = Math.sin(time / 480 + unit.bobSeed) * 1.6;
  const cy = unit.py * TILE + 40 + bob + unit.lungeY;
  const st = SIDE_STYLE[unit.side];
  const big = unit.cls === 'brute';
  const scale = big ? 1.28 : unit.cls === 'skitter' ? 0.88 : 1;

  // Ground shadow + team ring (the active unit's ring pulses gold).
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, unit.py * TILE + 62, 20 * scale, 7, 0, 0, Math.PI * 2); ctx.fill();
  const isActive = view.activeId === unit.id;
  ctx.strokeStyle = isActive ? '#ffe27a' : st.ring;
  ctx.lineWidth = isActive ? 4 : 2.5;
  ctx.globalAlpha = isActive ? 0.75 + Math.sin(time / 240) * 0.25 : 0.85;
  ctx.beginPath(); ctx.ellipse(cx, unit.py * TILE + 62, 22 * scale, 8.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  if (isActive) {
    ctx.fillStyle = '#ffe27a';
    const ay = unit.py * TILE + 4 + Math.sin(time / 240) * 3;
    ctx.beginPath();
    ctx.moveTo(cx - 8, ay); ctx.lineTo(cx + 8, ay); ctx.lineTo(cx, ay + 10);
    ctx.closePath(); ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  if (unit.flash > 0) ctx.globalAlpha = 0.55 + unit.flash * 0.45;
  drawSilhouette(ctx, unit, st, time);
  ctx.restore();
  ctx.globalAlpha = 1;

  if (unit.flash > 0.35) {
    ctx.fillStyle = `rgba(255,80,60,${(unit.flash - 0.35) * 0.5})`;
    ctx.beginPath(); ctx.arc(cx, cy - 8, 24 * scale, 0, Math.PI * 2); ctx.fill();
  }
  drawUnitHud(ctx, unit, cx, unit.py * TILE, time);
}

// Each class has a silhouette you can name from across the room.
function drawSilhouette(ctx, unit, st, time) {
  const cloak = unit.flash > 0.6 ? '#e8e0d8' : st.cloak;
  const dark = st.cloakDark;
  // Cloak body: a tapered bell shape.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-13, 20); ctx.quadraticCurveTo(-15, -6, -7, -18);
  ctx.lineTo(7, -18); ctx.quadraticCurveTo(15, -6, 13, 20);
  ctx.quadraticCurveTo(0, 25, -13, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-13, 20); ctx.quadraticCurveTo(0, 25, 13, 20); ctx.lineTo(11, 12);
  ctx.quadraticCurveTo(0, 16, -11, 12); ctx.closePath(); ctx.fill();
  // Hood + face.
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(0, -20, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = st.skin;
  ctx.beginPath(); ctx.arc(0, -19, 6.8, 0, Math.PI * 2); ctx.fill();
  if (unit.side === 'wraith') {
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath(); ctx.arc(-2.6, -20, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2.6, -20, 1.7, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#2c2620';
    ctx.beginPath(); ctx.arc(-2.4, -20, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2.4, -20, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  // Trim sash in team colour.
  ctx.strokeStyle = st.trim; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(9, 10); ctx.stroke();

  ctx.strokeStyle = '#d8c9a8'; ctx.fillStyle = st.trim; ctx.lineWidth = 3; ctx.lineCap = 'round';
  switch (unit.glyph) {
    case 'pike': { // Tall lantern pike, glowing head.
      ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(14, 20); ctx.lineTo(17, -34); ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.moveTo(17, -44); ctx.lineTo(13, -32); ctx.lineTo(21, -32); ctx.closePath(); ctx.fill();
      const glow = 0.8 + Math.sin(time / 420) * 0.2;
      ctx.fillStyle = `rgba(255,196,92,${glow})`;
      ctx.beginPath(); ctx.arc(15.5, -26, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,180,80,${0.3 * glow})`;
      ctx.beginPath(); ctx.arc(15.5, -26, 11, 0, Math.PI * 2); ctx.fill();
      // Tower shield on the other arm.
      ctx.fillStyle = '#2a7a72';
      ctx.beginPath();
      ctx.moveTo(-22, -12); ctx.lineTo(-11, -12); ctx.lineTo(-11, 8);
      ctx.quadraticCurveTo(-16.5, 16, -22, 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = st.trim; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case 'bow': { // Big glass bow, arrow nocked.
      ctx.strokeStyle = '#bfe6ef'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(13, -8, 19, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,250,255,0.85)'; ctx.lineWidth = 1.4;
      const top = [13 + 19 * Math.cos(-1.25), -8 + 19 * Math.sin(-1.25)];
      const bot = [13 + 19 * Math.cos(1.25), -8 + 19 * Math.sin(1.25)];
      ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(9, -8); ctx.lineTo(bot[0], bot[1]); ctx.stroke();
      ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(30, -8); ctx.stroke();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.moveTo(34, -8); ctx.lineTo(27, -11.5); ctx.lineTo(27, -4.5); ctx.closePath(); ctx.fill();
      break;
    }
    case 'staff': { // Mist staff with a floating orb + satchel.
      ctx.strokeStyle = '#7a5c42'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-15, 20); ctx.lineTo(-18, -30); ctx.stroke();
      const orbY = -38 + Math.sin(time / 520) * 2.5;
      ctx.fillStyle = '#a8e6d8';
      ctx.beginPath(); ctx.arc(-18, orbY, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(140,230,210,0.3)';
      ctx.beginPath(); ctx.arc(-18, orbY, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6a48';
      ctx.fillRect(9, 4, 11, 10);
      ctx.fillStyle = '#fff';
      ctx.fillRect(12.5, 6, 4, 6); ctx.fillRect(10.5, 8, 8, 2.4);
      break;
    }
    case 'bell': { // Brass bell on a yoke + bomb satchel.
      ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-16, -26); ctx.lineTo(16, -26); ctx.stroke();
      ctx.fillStyle = '#d9a84e';
      ctx.beginPath();
      ctx.moveTo(-8, -26); ctx.quadraticCurveTo(-10, -12, -13, -8);
      ctx.lineTo(13, -8); ctx.quadraticCurveTo(10, -12, 8, -26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b8893a'; ctx.fillRect(-13, -10, 26, 3.5);
      ctx.fillStyle = '#5a4632';
      ctx.beginPath(); ctx.arc(0, -4, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3c3c44';
      ctx.beginPath(); ctx.arc(15, 12, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffb35c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(15, 5); ctx.quadraticCurveTo(19, 0, 22, 2); ctx.stroke();
      break;
    }
    case 'husk': { // Hunched ash coat, ember cracks, claw arm.
      ctx.strokeStyle = 'rgba(255,120,60,0.8)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-2, 2); ctx.lineTo(-7, 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, -4); ctx.lineTo(3, 6); ctx.lineTo(8, 15); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(10, -4); ctx.quadraticCurveTo(20, 4, 19, 14); ctx.stroke();
      ctx.strokeStyle = '#c9b8a6'; ctx.lineWidth = 2;
      for (const a of [-0.5, 0, 0.5]) {
        ctx.beginPath(); ctx.moveTo(19, 14);
        ctx.lineTo(19 + Math.sin(a) * 8, 14 + Math.cos(a) * 8); ctx.stroke();
      }
      break;
    }
    case 'spitter': { // Swollen glowing throat sac.
      const pulse = 1 + Math.sin(time / 380) * 0.12;
      ctx.fillStyle = '#ff8a4a';
      ctx.beginPath(); ctx.arc(0, -9, 8 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffc46b';
      ctx.beginPath(); ctx.arc(0, -9, 4.2 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark;
      for (const sx of [-12, 12]) {
        ctx.beginPath();
        ctx.moveTo(sx, -14); ctx.lineTo(sx + Math.sign(sx) * 7, -26); ctx.lineTo(sx + Math.sign(sx) * 3, -10);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'brute': { // Kiln chest with a fire door, huge fists, horned helm.
      ctx.fillStyle = '#33262e';
      ctx.fillRect(-11, -10, 22, 24);
      const fire = 0.75 + Math.sin(time / 300) * 0.25;
      ctx.fillStyle = `rgba(255,110,40,${fire})`;
      ctx.fillRect(-6, -4, 12, 12);
      ctx.fillStyle = `rgba(255,205,100,${fire})`;
      ctx.fillRect(-3, -1, 6, 6);
      ctx.strokeStyle = '#1e161c'; ctx.lineWidth = 2; ctx.strokeRect(-6, -4, 12, 12);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(-19, 12, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(19, 12, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9b8a6'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-9, -27); ctx.quadraticCurveTo(-19, -34, -17, -42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, -27); ctx.quadraticCurveTo(19, -34, 17, -42); ctx.stroke();
      break;
    }
    case 'skitter': { // Low crouch, twin shade knives, long scarf.
      ctx.strokeStyle = '#6a4a72'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-4, -14);
      ctx.quadraticCurveTo(-20, -10 + Math.sin(time / 300) * 3, -26, 2); ctx.stroke();
      ctx.strokeStyle = '#d8d2e8'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(24, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-11, 6); ctx.lineTo(-22, 12); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(-6, -28); ctx.lineTo(-10, -40); ctx.lineTo(-1, -30); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(6, -28); ctx.lineTo(10, -40); ctx.lineTo(1, -30); ctx.closePath(); ctx.fill();
      break;
    }
  }
}

function drawUnitHud(ctx, unit, cx, topY, time) {
  // Name plate + HP bar above the head; status pips beside it.
  const w = 64, x = cx - w / 2, y = topY + 1;
  ctx.fillStyle = 'rgba(12,16,20,0.74)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 17, 4); ctx.fill();
  ctx.fillStyle = '#f3ead8';
  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(unit.name, x + 4, y + 5.5);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x + 3, y + 11.5, w - 6, 3.6);
  ctx.fillStyle = unit.side === 'warden' ? '#57d98d' : '#ff7a5c';
  if (frac < 0.35) ctx.fillStyle = '#ff4a3c';
  ctx.fillRect(x + 3, y + 11.5, (w - 6) * frac, 3.6);
  if (unit.shield > 0) {
    ctx.fillStyle = '#8ad8ff';
    ctx.fillRect(x + 3, y + 11.5, Math.min(w - 6, unit.shield * 3), 3.6);
  }
  ctx.fillStyle = '#fff';
  ctx.font = '700 8.5px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${unit.hp}`, x + w - 2, y + 5.5);
  ctx.textAlign = 'left';

  let pipX = cx + 24;
  const pipY = topY + 30;
  const pip = (draw) => { draw(pipX, pipY); pipX += 15; };
  if (unit.marked > 0) pip((px, py) => {
    ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 9, py); ctx.lineTo(px - 3, py);
    ctx.moveTo(px + 3, py); ctx.lineTo(px + 9, py);
    ctx.moveTo(px, py - 9); ctx.lineTo(px, py - 3);
    ctx.moveTo(px, py + 3); ctx.lineTo(px, py + 9);
    ctx.stroke();
  });
  if (unit.shield > 0) pip((px, py) => {
    ctx.fillStyle = '#8ad8ff';
    ctx.beginPath();
    ctx.moveTo(px, py - 7); ctx.lineTo(px + 6, py - 4); ctx.lineTo(px + 6, py + 2);
    ctx.quadraticCurveTo(px, py + 8, px - 6, py + 2); ctx.lineTo(px - 6, py - 4);
    ctx.closePath(); ctx.fill();
  });
  if (unit.burning > 0) pip((px, py) => {
    const flick = Math.sin(time / 120 + px) * 1.5;
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath();
    ctx.moveTo(px, py - 9 + flick);
    ctx.quadraticCurveTo(px + 6, py - 1, px + 4, py + 5);
    ctx.quadraticCurveTo(px, py + 9, px - 4, py + 5);
    ctx.quadraticCurveTo(px - 6, py - 1, px, py - 9 + flick);
    ctx.fill();
  });
}

// --- effects ---------------------------------------------------------------
function drawEffects(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const pr of game.projectiles) {
    const x = pr.x, y = pr.y - Math.sin(pr.t * Math.PI) * 26;
    ctx.strokeStyle = pr.color; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - pr.vx * 0.05, y - pr.vy * 0.05 + Math.sin(pr.t * Math.PI) * 4);
    ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = '#fff2cf';
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
    ctx.font = `800 ${f.size}px system-ui, sans-serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,10,14,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

export function burst(game, x, y, color, count = 14, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.9 + Math.random() * 0.5, size: 2 + Math.random() * 3.2, color,
    });
  }
}

export function floater(game, x, y, text, color = '#fff', size = 21) {
  game.floaters.push({ x, y, text, color, size, life: 1.25 });
}

export function tileCenter(x, y) { return { x: x * TILE + 36, y: y * TILE + 36 }; }

// Terrain is cached on an offscreen canvas and repainted a few times a
// second (enough for water, vents and lantern glow); units, overlays and
// effects draw fresh every frame. A bomb scorching a grove changes the
// grid signature and forces an immediate repaint.
let terrainCache = null;
let terrainSignature = '';
let terrainPaintedAt = 0;

function paintTerrain(game, time) {
  if (!terrainCache) {
    terrainCache = document.createElement('canvas');
    terrainCache.width = BOARD_W;
    terrainCache.height = BOARD_H;
  }
  const tctx = terrainCache.getContext('2d');
  tctx.fillStyle = '#26333a';
  tctx.fillRect(0, 0, BOARD_W, BOARD_H);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(tctx, game, x, y, time);
  }
  terrainPaintedAt = time;
}

// One full frame. `view` carries overlay sets computed by main.js.
export function drawBoard(ctx, game, view, time) {
  ctx.save();
  if (game.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  const signature = game.grid.map((row) => row.join('')).join('/');
  if (signature !== terrainSignature || time - terrainPaintedAt > 240) {
    terrainSignature = signature;
    paintTerrain(game, time);
  }
  ctx.drawImage(terrainCache, 0, 0);
  drawOverlays(ctx, game, view, time);
  const sorted = game.units.filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, game, unit, view, time);
  drawEffects(ctx, game);
  ctx.restore();
}

export { key as tileKey, terrainAt };
