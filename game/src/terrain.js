// terrain.js — the canal city's ground rules: every tile type and what it does to a plan.
export const TILE = {
  PLAZA: '.', WATER: '~', BRIDGE: '=', HIGH: '^', WALL: '#',
  COVER: 'c', CURRENT: '!', SLUICE: 'S', GEAR: 'g', REED: 'r',
};

export const TERRAIN = {
  '.': { name: 'Canal plaza', moveCost: 1, passable: true, blurb: 'Open flagstones. No bonus, no penalty.' },
  '~': { name: 'Floodwater', moveCost: 2, passable: true, wet: true, blurb: 'Costs 2 to enter and soaks the unit: wet units conduct chain lightning and take +2 from pushes.' },
  '=': { name: 'Brass bridge', moveCost: 1, passable: true, blurb: 'A dry crossing over the canal. Units on a bridge are exposed: attackers gain +10 hit.' },
  '^': { name: 'Lock-keeper roof', moveCost: 2, passable: true, high: true, blurb: 'High ground: +1 attack range, +15 hit, and shots down at lower tiles ignore cover.' },
  '#': { name: 'Flooded warehouse', moveCost: 99, passable: false, blocksSight: true, blurb: 'Solid building. Blocks movement and line of sight.' },
  'c': { name: 'Cargo crates', moveCost: 1, passable: true, cover: true, blurb: 'Cover: shots against a unit here lose 25 hit and 2 damage.' },
  '!': { name: 'Sluice current', moveCost: 1, passable: true, wet: true, current: true, blurb: 'Hazard current: at the start of its activation a unit here is shoved 2 tiles east and takes 3 damage. Push enemies in!' },
  'S': { name: 'Grand sluice', moveCost: 1, passable: true, blurb: 'The objective wheel. Hold it, escort engineers to it, keep enemies off it.' },
  'g': { name: 'Gear housing', moveCost: 99, passable: false, blocksSight: true, blurb: 'Clockwork machinery. Blocks movement and line of sight.' },
  'r': { name: 'Reed bed', moveCost: 2, passable: true, wet: true, cover: true, blurb: 'Shallow reeds: cover like crates, but wet — chain lightning loves it here.' },
};

export function terrainAt(grid, x, y) {
  if (y < 0 || y >= grid.length || x < 0 || x >= grid[0].length) return null;
  return TERRAIN[grid[y][x]] || TERRAIN['.'];
}

export function tileCharAt(grid, x, y) {
  if (y < 0 || y >= grid.length || x < 0 || x >= grid[0].length) return '#';
  return grid[y][x];
}

export function isWetTile(grid, x, y) {
  const t = terrainAt(grid, x, y);
  return Boolean(t && t.wet);
}

export function legendRows() {
  return Object.values(TERRAIN).map((t) => ({ name: t.name, blurb: t.blurb }));
}

export function terrainSummary(grid) {
  const counts = {};
  for (const row of grid) {
    for (const ch of row) counts[TERRAIN[ch].name] = (counts[TERRAIN[ch].name] || 0) + 1;
  }
  return counts;
}
