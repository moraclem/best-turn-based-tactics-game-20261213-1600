// units.js — the six tide-warden classes and nine rust-born enemy types, stats and silhouettes.
// shape names a drawing routine in render.js so every class reads at a glance, even shrunk.

export const WARDEN_CLASSES = {
  breakwater: {
    id: 'breakwater', name: 'Breakwater', role: 'Shield tank', shape: 'shield', glyph: 'B',
    color: '#3fa7d6', trim: '#dff4ff', hp: 36, move: 4, range: 1, damage: 9, hit: 90, speed: 5,
    weapon: 'Tide maul', ability: 'Bulwark Shove', cooldown: 2,
    blurb: 'A door with legs. Shoves enemies 2 tiles — into currents, water or off bridges.',
    abilityText: 'Shove an adjacent enemy 2 tiles. Collision or hazard deals bonus damage. Gain 6 shield.',
  },
  harpooner: {
    id: 'harpooner', name: 'Harpooner', role: 'Marker', shape: 'harpoon', glyph: 'H',
    color: '#ffd166', trim: '#5c3d05', hp: 24, move: 5, range: 4, damage: 8, hit: 82, speed: 9,
    weapon: 'Brass harpoon', ability: 'Lantern Mark', cooldown: 2,
    blurb: 'Paints a target with lantern oil. Marked enemies take +4 from every warden hit.',
    abilityText: 'Mark an enemy within 5: +25 hit against it and +4 damage from all sources for 2 rounds.',
  },
  tidecaller: {
    id: 'tidecaller', name: 'Tidecaller', role: 'Chain caster', shape: 'wave', glyph: 'T',
    color: '#7bf1d3', trim: '#06453a', hp: 22, move: 4, range: 3, damage: 7, hit: 85, speed: 8,
    weapon: 'Storm conch', ability: 'Chain Current', cooldown: 3,
    blurb: 'Lightning that hunts through floodwater. Wet enemies arc damage to their neighbours.',
    abilityText: 'Zap an enemy within 3; the bolt chains to every wet enemy within 2 tiles of the last victim.',
  },
  gearwright: {
    id: 'gearwright', name: 'Gearwright', role: 'Mender', shape: 'gear', glyph: 'G',
    color: '#f4a259', trim: '#572b08', hp: 26, move: 5, range: 3, damage: 6, hit: 84, speed: 7,
    weapon: 'Rivet pistol', ability: 'Mend & Plate', cooldown: 2,
    blurb: 'Keeps the line standing: heals and plates an ally in one practiced motion.',
    abilityText: 'Heal an ally within 3 for 10 and give them 6 shield. Shield + mend beats burst.',
  },
  runner: {
    id: 'runner', name: 'Sluice Runner', role: 'Flanker', shape: 'spear', glyph: 'R',
    color: '#c77dff', trim: '#33104d', hp: 23, move: 7, range: 1, damage: 10, hit: 88, speed: 12,
    weapon: 'Twin canal knives', ability: 'Undertow Dash', cooldown: 2,
    blurb: 'Fastest feet on the towpath. Dashes through enemies and drags one into the wet.',
    abilityText: 'Dash up to 4 tiles, then pull an adjacent enemy 1 tile toward you. Set up the chain.',
  },
  bellringer: {
    id: 'bellringer', name: 'Bellringer', role: 'Artillery', shape: 'bell', glyph: 'L',
    color: '#ef476f', trim: '#4d0a20', hp: 21, move: 3, range: 5, damage: 10, hit: 74, speed: 4,
    weapon: 'Mortar bell', ability: 'Piercing Peal', cooldown: 3,
    blurb: 'Lobs tolling shells over rooftops. Against a marked target the peal pierces everything.',
    abilityText: 'Shell a tile within 5: 7 damage to all enemies in the blast. Marked targets take +6 and no cover helps.',
  },
};

export const ENEMY_TYPES = {
  skitter: {
    id: 'skitter', name: 'Cinder Skitter', shape: 'spider', glyph: 's', color: '#e07a5f', trim: '#3d1408',
    hp: 13, move: 6, range: 1, damage: 5, hit: 80, speed: 11, weapon: 'Hot claws',
    blurb: 'Fast rust-crab. Rushes the softest warden it can reach.',
  },
  brute: {
    id: 'brute', name: 'Bilge Brute', shape: 'brute', glyph: 'B', color: '#bc4749', trim: '#2d0608',
    hp: 33, move: 3, range: 1, damage: 9, hit: 76, speed: 3, weapon: 'Anchor fist',
    blurb: 'A walking floodgate. Slow, enormous, hits like a dropped lock gate.',
  },
  spitter: {
    id: 'spitter', name: 'Rivet Spitter', shape: 'spitter', glyph: 'r', color: '#a7c957', trim: '#26350a',
    hp: 16, move: 4, range: 4, damage: 6, hit: 76, speed: 7, weapon: 'Rivet hose',
    blurb: 'Keeps its distance and hoses rivets from cover and rooftops.',
  },
  lurker: {
    id: 'lurker', name: 'Canal Lurker', shape: 'fin', glyph: 'l', color: '#386641', trim: '#d8f3dc',
    hp: 19, move: 5, range: 1, damage: 8, hit: 82, speed: 8, weapon: 'Eel jaws',
    blurb: 'Stronger while wet: +3 damage standing in floodwater or reeds.',
  },
  aegis: {
    id: 'aegis', name: 'Aegis Golem', shape: 'aegis', glyph: 'a', color: '#8d99ae', trim: '#1d2735',
    hp: 26, move: 3, range: 2, damage: 5, hit: 78, speed: 4, weapon: 'Plate ram',
    blurb: 'Shields the ally beside it each turn. Kill it first or mark through it.',
  },
  sapper: {
    id: 'sapper', name: 'Powder Sapper', shape: 'keg', glyph: 'p', color: '#f2cc8f', trim: '#4a2f05',
    hp: 15, move: 4, range: 3, damage: 7, hit: 72, speed: 6, weapon: 'Powder kegs',
    blurb: 'Lobs kegs that splash. Punishes wardens who stand shoulder to shoulder.',
  },
  harrier: {
    id: 'harrier', name: 'Gutter Harrier', shape: 'wings', glyph: 'h', color: '#e0aaff', trim: '#2b0a45',
    hp: 17, move: 6, range: 2, damage: 6, hit: 82, speed: 10, weapon: 'Roof hooks',
    blurb: 'Dives from rooftops onto menders and bellringers. Guard your back line.',
  },
  revenant: {
    id: 'revenant', name: 'Tide Revenant', shape: 'ghost', glyph: 'v', color: '#90e0ef', trim: '#073b4c',
    hp: 22, move: 4, range: 3, damage: 7, hit: 79, speed: 6, weapon: 'Drowned bell toll',
    blurb: 'A drowned keeper that marks wardens for its kin, then tolls them down.',
  },
  mother: {
    id: 'mother', name: 'MOTHER OF CURRENTS', shape: 'boss', glyph: 'M', color: '#ff5964', trim: '#ffe74c',
    hp: 72, move: 3, range: 3, damage: 10, hit: 78, speed: 5, weapon: 'Grand sluice slam', boss: true,
    blurb: 'The drowned engine at the heart of the canals. Slams areas, summons skitters, shoves wardens into the current.',
  },
};

export const ENGINEER = {
  id: 'engineer', name: 'Lock Engineer', shape: 'engineer', glyph: 'E', color: '#ffe9ad', trim: '#5c4a12',
  hp: 16, move: 4, range: 0, damage: 0, hit: 0, speed: 6, weapon: 'Wrench (pacifist)',
  blurb: 'Unarmed. Escort them to the grand sluice; they walk there on their own turn.',
};

let unitSerial = 0;
export function makeUnit(kind, side, x, y, nameOverride) {
  const base = kind === 'engineer' ? ENGINEER
    : side === 'warden' ? WARDEN_CLASSES[kind] : ENEMY_TYPES[kind];
  unitSerial += 1;
  return {
    uid: `${side}-${kind}-${unitSerial}`,
    kind, side, x, y,
    name: nameOverride || base.name,
    role: base.role || (side === 'enemy' ? 'Rust-born' : 'Civilian'),
    shape: base.shape, glyph: base.glyph, color: base.color, trim: base.trim,
    hp: base.hp, maxHp: base.hp, move: base.move, range: base.range,
    damage: base.damage, hit: base.hit, speed: base.speed,
    weapon: base.weapon, ability: base.ability || null,
    abilityText: base.abilityText || base.blurb, blurb: base.blurb,
    cooldownMax: base.cooldown || 0, cooldown: 0,
    shield: 0, marked: 0, wet: false, boss: Boolean(base.boss),
    hasMoved: false, hasActed: false, alive: true, flash: 0,
  };
}

export function resetUnitSerial() { unitSerial = 0; }
export function wardenClassList() { return Object.values(WARDEN_CLASSES); }
export function enemyTypeList() { return Object.values(ENEMY_TYPES); }
