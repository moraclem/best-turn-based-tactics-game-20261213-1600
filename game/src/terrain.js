// Terrace terrain: every tile carries an elevation tier (0-3), a surface
// kind, and the flood band it belongs to. Gates raise or drop the water on
// a whole band mid-battle, which is the game's central lever.
//
// Map legend (two characters per tile in missions.js):
//   digit = elevation tier, letter = surface:
//   . open paddy   ~ standing water   r reeds (cover)   m mud (cover, slow)
//   # stone wall (blocked)   s stone steps (climb any tier)   g floodgate

export const SURFACES = {
  '.': { name: 'paddy', cover: 0, moveCost: 1 },
  '~': { name: 'water', cover: 0, moveCost: 2, wet: true },
  'r': { name: 'reeds', cover: 20, moveCost: 1 },
  'm': { name: 'mud', cover: 15, moveCost: 2 },
  '#': { name: 'stone wall', cover: 0, moveCost: Infinity, blocked: true },
  's': { name: 'stone steps', cover: 0, moveCost: 1, steps: true },
  'g': { name: 'floodgate', cover: 10, moveCost: 1, gate: true },
};

// Parse a mission's rows of "3.2r1~..." pairs into a tile grid.
export function parseTerraces(rows) {
  const height = rows.length;
  const width = rows[0].length / 2;
  const tiles = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const elev = Number(rows[y][x * 2]);
      const surf = rows[y][x * 2 + 1];
      tiles.push({
        x, y, elev, surf,
        band: Math.floor(y / 3),          // flood band: three rows share a gate
        gateOpen: false,                  // only meaningful on gate tiles
        gateBand: -1,                     // band this gate controls
      });
    }
  }
  // Each gate controls the band it stands in; water level per band is
  // derived live in isFlooded() from that band's gate state.
  for (const t of tiles) if (t.surf === 'g') t.gateBand = t.band;
  return { width, height, tiles };
}

export function tileAt(board, x, y) {
  if (x < 0 || y < 0 || x >= board.width || y >= board.height) return null;
  return board.tiles[y * board.width + x];
}

// A band's gate, if the map has one.
export function gateForBand(board, band) {
  return board.tiles.find(t => t.surf === 'g' && t.gateBand === band) || null;
}

// Flooded right now? Standing water always is; when a band's gate is open,
// every low tile (tier 0-1) in that band floods, and when it closes those
// tiles drain back to mud and reeds.
export function isFlooded(board, tile) {
  if (tile.surf === '~') return true;
  const gate = gateForBand(board, tile.band);
  if (gate && gate.gateOpen && tile.elev <= 1 && tile.surf !== '#' && tile.surf !== 'g') return true;
  return false;
}

// Effective surface name for rules and forecast text, after flooding.
export function surfaceName(board, tile) {
  if (isFlooded(board, tile)) return 'flooded terrace';
  return SURFACES[tile.surf].name;
}

// Cover value (hit penalty for attackers) after flooding: reeds and mud
// hide you, open floodwater does not.
export function coverOf(board, tile) {
  if (isFlooded(board, tile)) return 0;
  return SURFACES[tile.surf].cover;
}

// Movement cost to enter a tile; flooded steps slow everyone but runners.
export function enterCost(board, tile, unit) {
  const s = SURFACES[tile.surf];
  if (s.blocked) return Infinity;
  if (isFlooded(board, tile)) return unit && unit.kind === 'runner' ? 1 : 2;
  return s.moveCost;
}

// Can a unit step from one tile to an adjacent one? Climbing more than one
// tier needs stone steps; dropping any number of tiers is allowed (and
// voluntary drops of 2+ tiers sting, handled in board.js).
export function canStep(board, from, to) {
  if (!to || SURFACES[to.surf].blocked) return false;
  const climb = to.elev - from.elev;
  if (climb > 1 && to.surf !== 's' && from.surf !== 's') return false;
  return true;
}

// Sunset palette per elevation tier: low flooded gold-green up to dry
// amber heights. Water and reeds override the tier colour.
export const TIER_COLORS = ['#5da85c', '#93b84a', '#d9a441', '#e06a35'];
export const TIER_SIDE = ['#35663a', '#5d7a2e', '#96681f', '#8f3d1c'];
