// Unit catalogue: seven warden classes, ten invader kinds, and the ability
// each of them carries. Silhouette + weapon + colour are data here so the
// renderer can draw every fighter distinctly without any image assets.

export const HERO_CLASSES = {
  warden:   { title: 'Terrace Warden',  name: 'Sinta',  hp: 36, move: 4, speed: 6, range: 1, dmg: 10, hit: 90, color: '#ffb347', dark: '#8a4d16', shape: 'spear',  blurb: 'Spear and tower shield. Shoves foes off ledges.' },
  sluice:   { title: 'Sluice Keeper',   name: 'Bimo',   hp: 29, move: 4, speed: 7, range: 2, dmg: 7,  hit: 87, color: '#4db8ff', dark: '#1d5f8a', shape: 'wheel',  blurb: 'Works the floodgates from two tiles away.' },
  storm:    { title: 'Stormcaller',     name: 'Laras',  hp: 25, move: 3, speed: 8, range: 3, dmg: 9,  hit: 85, color: '#c792ff', dark: '#5e2e8a', shape: 'staff',  blurb: 'Lightning that leaps between soaked enemies.' },
  archer:   { title: 'Reed Archer',     name: 'Tala',   hp: 26, move: 4, speed: 9, range: 4, dmg: 8,  hit: 87, color: '#7ed957', dark: '#33691e', shape: 'bow',    blurb: 'Marks prey, then pierces whole ranks.' },
  runner:   { title: 'Mud Runner',      name: 'Jaka',   hp: 28, move: 6, speed: 10, range: 1, dmg: 8, hit: 92, color: '#ff8a5c', dark: '#8a3a1d', shape: 'daggers', blurb: 'Twin knives; wades flooded steps for free.' },
  lantern:  { title: 'Lantern Medic',   name: 'Wulan',  hp: 27, move: 4, speed: 7, range: 2, dmg: 6,  hit: 88, color: '#ffe066', dark: '#8a6d1d', shape: 'lantern', blurb: 'Mends wounds and wraps allies in light.' },
  slinger:  { title: 'Stone Slinger',   name: 'Raka',   hp: 29, move: 4, speed: 6, range: 3, dmg: 9,  hit: 86, color: '#ff6b9d', dark: '#8a2e4d', shape: 'sling',  blurb: 'Hurls terrace stones that stagger and push.' },
};

export const ENEMY_KINDS = {
  raider:   { title: 'Husk Raider',    hp: 18, move: 4, speed: 6, range: 1, dmg: 7,  hit: 82, color: '#b08968', dark: '#5e4630', shape: 'axe' },
  hound:    { title: 'Mire Hound',     hp: 14, move: 6, speed: 10, range: 1, dmg: 6, hit: 86, color: '#8d6e63', dark: '#4e342e', shape: 'hound' },
  siltbow:  { title: 'Silt Archer',    hp: 15, move: 3, speed: 7, range: 4, dmg: 6,  hit: 80, color: '#a1887f', dark: '#4e3b33', shape: 'bow' },
  hexer:    { title: 'Brine Hexer',    hp: 16, move: 3, speed: 7, range: 3, dmg: 7,  hit: 81, color: '#7986cb', dark: '#283593', shape: 'staff' },
  breaker:  { title: 'Gatebreaker',    hp: 30, move: 3, speed: 5, range: 1, dmg: 10, hit: 80, color: '#e57373', dark: '#7f1d1d', shape: 'hammer' },
  golem:    { title: 'Thresh Golem',   hp: 38, move: 2, speed: 4, range: 1, dmg: 11, hit: 78, color: '#9e9d24', dark: '#4e4d12', shape: 'golem' },
  eelcult:  { title: 'Eel Cultist',    hp: 17, move: 4, speed: 8, range: 2, dmg: 7,  hit: 84, color: '#26a69a', dark: '#004d40', shape: 'trident' },
  drowned:  { title: 'Drowned Knight', hp: 28, move: 3, speed: 5, range: 1, dmg: 9,  hit: 83, color: '#5c7c8a', dark: '#263d47', shape: 'sword' },
  harrier:  { title: 'Sky Harrier',    hp: 16, move: 5, speed: 9, range: 2, dmg: 6,  hit: 85, color: '#ba68c8', dark: '#5e2366', shape: 'wings' },
  dryking:  { title: 'THE DRY KING',   hp: 64, move: 3, speed: 6, range: 2, dmg: 12, hit: 84, color: '#ffd54f', dark: '#6d4c00', shape: 'crown' },
};

// Ability definitions. kind drives targeting in input.js and resolution in
// combat.js; every hero owns a basic strike plus the two tricks listed here.
export const ABILITIES = {
  strike:  { label: 'Strike',        kind: 'attack',  range: 0, text: 'Weapon attack. High ground adds hit, damage and reach.' },
  shove:   { label: 'Ledge Shove',   kind: 'attack',  range: 1, push: 2, dmgMul: 0.5, text: 'Push 2 tiles. Falling a terrace tier deals +3 per tier.' },
  gate:    { label: 'Work Floodgate', kind: 'gate',   range: 2, text: 'Open or close a gate: floods or drains its whole band.' },
  surge:   { label: 'Sluice Surge',  kind: 'attack',  range: 2, soak: true, text: 'Soaks the target and drags it one tile downhill.' },
  chain:   { label: 'Chain Lightning', kind: 'attack', range: 3, chain: true, text: 'Arcs to every soaked enemy within 2 tiles of the target.' },
  tempest: { label: 'Terrace Tempest', kind: 'attack', range: 3, push: 1, dmgMul: 0.8, text: 'Gust shoves the target one tile away from you.' },
  mark:    { label: 'Mark Prey',     kind: 'mark',    range: 4, text: 'Marked prey: +15 hit and +3 damage from everyone.' },
  pierce:  { label: 'Piercing Volley', kind: 'pierce', range: 4, text: 'Arrow flies through every enemy in a straight line.' },
  dash:    { label: 'Mud Dash',      kind: 'dash',    range: 3, text: 'Move again up to 3 tiles, ignoring flood slow.' },
  flurry:  { label: 'Knife Flurry',  kind: 'attack',  range: 1, hits: 2, dmgMul: 0.65, text: 'Two quick cuts; each rolls its own hit.' },
  mend:    { label: 'Mend',          kind: 'heal',    range: 3, amount: 11, text: 'Restore 11 HP to an ally.' },
  aegis:   { label: 'Lantern Aegis', kind: 'shield',  range: 3, amount: 10, text: 'Grant a 10-point shield of lamplight.' },
  boulder: { label: 'Boulder Toss',  kind: 'attack',  range: 3, push: 1, dmgMul: 0.9, text: 'Heavy stone: pushes the target one tile.' },
  rally:   { label: 'Sunstep Rally', kind: 'rally',   range: 0, text: 'Adjacent allies gain +2 move next activation.' },
};

export const CLASS_ABILITIES = {
  warden: ['strike', 'shove', 'rally'],
  sluice: ['strike', 'gate', 'surge'],
  storm: ['strike', 'chain', 'tempest'],
  archer: ['strike', 'mark', 'pierce'],
  runner: ['strike', 'flurry', 'dash'],
  lantern: ['strike', 'mend', 'aegis'],
  slinger: ['strike', 'boulder', 'shove'],
};

let nextUnitId = 1;

// Build one live unit from catalogue data at a board position.
export function makeUnit(side, kind, x, y) {
  const base = side === 'hero' ? HERO_CLASSES[kind] : ENEMY_KINDS[kind];
  return {
    id: nextUnitId++, side, kind, x, y,
    name: base.name || base.title, title: base.title,
    hp: base.hp, maxHp: base.hp, move: base.move, speed: base.speed,
    range: base.range, dmg: base.dmg, hit: base.hit,
    color: base.color, dark: base.dark, shape: base.shape,
    shield: 0, soaked: false, marked: false, bonusMove: 0,
    acted: false, moved: false, alive: true, flash: 0, bobSeed: (x * 7 + y * 13) % 10,
  };
}

export function resetUnitIds() { nextUnitId = 1; }
