// Static game data: unit classes, terrain, abilities and the three missions.
// Everything here is plain data; rules.js interprets it, render.js draws it.

export const COLS = 12;
export const ROWS = 9;

// Terrain keyed by the character used in mission maps.
export const TERRAIN = {
  '.': { name: 'Causeway stone', cost: 1, cover: 0, high: false, blocks: false, hazard: 0 },
  ',': { name: 'Mossy flagstone', cost: 1, cover: 0, high: false, blocks: false, hazard: 0 },
  'T': { name: 'Lantern grove', cost: 1, cover: 20, high: false, blocks: false, hazard: 0 },
  '^': { name: 'High ledge', cost: 1, cover: 0, high: true, blocks: false, hazard: 0 },
  '~': { name: 'Shallows', cost: 2, cover: 0, high: false, blocks: false, hazard: 0, wet: true },
  '#': { name: 'Broken ruin', cost: 99, cover: 0, high: false, blocks: true, hazard: 0 },
  '*': { name: 'Ember vent', cost: 1, cover: 0, high: false, blocks: false, hazard: 4 },
  'S': { name: 'Shrine of first light', cost: 1, cover: 0, high: false, blocks: false, hazard: 0, shrine: true },
  'x': { name: 'Scorched earth', cost: 1, cover: 0, high: false, blocks: false, hazard: 0 },
};

// Player classes. `range` is [min, max] in Manhattan tiles.
export const WARDENS = {
  pike: {
    cls: 'pike', title: 'Lantern Pike', glyph: 'pike',
    hp: 27, move: 5, range: [1, 1], dmg: 9, hit: 88, speed: 7, armor: 2,
    blurb: 'Front-line warden. Shoves wraiths into vents and shallows.',
    abilities: ['shove'],
  },
  archer: {
    cls: 'archer', title: 'Glass Archer', glyph: 'bow',
    hp: 18, move: 5, range: [2, 5], dmg: 8, hit: 85, speed: 9, armor: 0,
    blurb: 'Long shots from ledges. Marks targets for the whole squad.',
    abilities: ['mark'],
  },
  mender: {
    cls: 'mender', title: 'Mist Mender', glyph: 'staff',
    hp: 18, move: 5, range: [1, 3], dmg: 5, hit: 86, speed: 8, armor: 1,
    blurb: 'Heals the hurt, wards the exposed, stings at range.',
    abilities: ['mend', 'ward'],
  },
  sapper: {
    cls: 'sapper', title: 'Bell Sapper', glyph: 'bell',
    hp: 20, move: 4, range: [1, 3], dmg: 6, hit: 82, speed: 6, armor: 1,
    blurb: 'Lobs ember bombs that crack grove cover open.',
    abilities: ['bomb'],
  },
};

// Enemy classes, same shape so rules treat both sides alike.
export const WRAITHS = {
  husk: {
    cls: 'husk', title: 'Ash Husk', glyph: 'husk',
    hp: 14, move: 4, range: [1, 1], dmg: 6, hit: 79, speed: 5, armor: 1,
    blurb: 'A shambling cinder in a coat. Slow, stubborn, hits hard up close.',
    abilities: [],
  },
  spitter: {
    cls: 'spitter', title: 'Cinder Spitter', glyph: 'spitter',
    hp: 13, move: 4, range: [2, 4], dmg: 6, hit: 78, speed: 7, armor: 0,
    blurb: 'Spits burning slag that keeps burning after it lands.',
    abilities: ['spit'],
  },
  brute: {
    cls: 'brute', title: 'Gloom Brute', glyph: 'brute',
    hp: 30, move: 3, range: [1, 1], dmg: 9, hit: 76, speed: 3, armor: 3,
    blurb: 'A walking kiln. Slams everyone standing next to it.',
    abilities: ['slam'],
  },
  skitter: {
    cls: 'skitter', title: 'Shade Skitter', glyph: 'skitter',
    hp: 12, move: 7, range: [1, 1], dmg: 5, hit: 86, speed: 11, armor: 0,
    blurb: 'Fast and spiteful. Strikes harder after a long run.',
    abilities: [],
  },
};

export const ABILITIES = {
  shove: { name: 'Shove', icon: '»', range: [1, 1], target: 'enemy', cooldown: 0,
    text: '2 damage and push the target 1 tile. Vents do the rest.' },
  mark: { name: 'Mark', icon: '◎', range: [1, 5], target: 'enemy', cooldown: 0,
    text: 'Allies: +15 hit, +2 dmg, more crits.' },
  mend: { name: 'Mend', icon: '✚', range: [0, 3], target: 'ally', cooldown: 0,
    text: 'Restore 9 HP to an ally (or yourself).' },
  ward: { name: 'Ward', icon: '⛨', range: [0, 3], target: 'ally', cooldown: 0,
    text: 'Grant a 7-point shield that soaks damage first.' },
  bomb: { name: 'Ember Bomb', icon: '✺', range: [2, 3], target: 'tile', cooldown: 2,
    text: 'Blast: 5 dmg, burns grove cover.' },
  spit: { name: 'Burning Spit', icon: '♨', range: [2, 4], target: 'enemy', cooldown: 0,
    text: 'Slag that sets the target burning for 2 turns.' },
  slam: { name: 'Kiln Slam', icon: '✷', range: [1, 1], target: 'tile', cooldown: 2,
    text: 'Hits every adjacent warden and shoves them back.' },
};

// Three missions. Map rows are 12 wide, 9 tall. Spawns: [class, x, y, name].
export const MISSIONS = [
  {
    name: 'The Drowned Causeway',
    intro: 'Wraiths are crossing the flooded causeway at dusk. Hold the shrine road.',
    objective: 'Defeat every ash wraith on the causeway.',
    map: [
      '....TT....^.',
      '.T...##...T.',
      '..~~....~~..',
      '.^..T..*..^.',
      '....~~.S....',
      '..T..~~..T..',
      '.~~...##....',
      '....T....TT.',
      '.^....~~..^.',
    ],
    wardens: [
      ['pike', 1, 4, 'Brann'], ['archer', 0, 2, 'Sella'],
      ['mender', 0, 6, 'Odile'], ['sapper', 1, 7, 'Fenwick'],
    ],
    wraiths: [
      ['husk', 9, 3, 'Husk'], ['husk', 10, 5, 'Husk'],
      ['spitter', 11, 2, 'Spitter'], ['skitter', 10, 7, 'Skitter'],
      ['brute', 11, 4, 'Gloom Brute'],
    ],
  },
  {
    name: 'Grove of Cold Lanterns',
    intro: 'The grove lanterns went out one by one. Something is nesting in the trees.',
    objective: 'Clear the grove. Use the cover — they will.',
    map: [
      '.TT..##..TT.',
      '.T..T....T..',
      '...T.^^.T...',
      '##..T..T..##',
      '.....*S.....',
      '.T..T..T..T.',
      '..~~.TT.~~..',
      '.T....##..T.',
      '.TT..^...TT.',
    ],
    wardens: [
      ['pike', 5, 8, 'Brann'], ['archer', 3, 8, 'Sella'],
      ['mender', 6, 8, 'Odile'], ['sapper', 8, 8, 'Fenwick'],
    ],
    wraiths: [
      ['skitter', 2, 2, 'Skitter'], ['skitter', 9, 2, 'Skitter'],
      ['spitter', 1, 0, 'Spitter'], ['spitter', 10, 0, 'Spitter'],
      ['husk', 5, 2, 'Husk'], ['husk', 6, 3, 'Husk'],
      ['brute', 5, 0, 'Gloom Brute'],
    ],
  },
  {
    name: 'The Kiln Stair',
    intro: 'The old kiln is breathing again. Climb the stair and put its heart out.',
    objective: 'Defeat the kiln heart\'s guard. Vents burn both ways.',
    map: [
      '^^..#**#..^^',
      '^...#..#...^',
      '..T......T..',
      '.##..**..##.',
      '....T..T....',
      '~~..#SS#..~~',
      '.T...~~...T.',
      '...T....T...',
      '.^..T..T..^.',
    ],
    wardens: [
      ['pike', 4, 8, 'Brann'], ['archer', 2, 8, 'Sella'],
      ['mender', 7, 8, 'Odile'], ['sapper', 9, 8, 'Fenwick'],
    ],
    wraiths: [
      ['brute', 5, 1, 'Gloom Brute'], ['brute', 6, 2, 'Gloom Brute'],
      ['spitter', 1, 1, 'Spitter'], ['spitter', 10, 1, 'Spitter'],
      ['skitter', 0, 4, 'Skitter'], ['skitter', 11, 4, 'Skitter'],
      ['husk', 5, 4, 'Husk'], ['husk', 6, 4, 'Husk'],
    ],
  },
];
