// missions.js — five hand-built canal maps. Each one teaches a different terrain lesson.
// Map glyphs: . plaza  ~ floodwater  = bridge  ^ high ground  # warehouse  c crates
//             ! sluice current  S grand sluice  g gear housing  r reed bed

export const MISSIONS = [
  {
    id: 'brassmarket', name: '1 · First Flood on Brassmarket',
    objectiveType: 'rout', objective: 'Defeat every rust-born invader across the canal.',
    intro: 'The market canal burst its banks at dawn. Cross by the brass bridges, use the crates, and push the rust-born back into the flood.',
    map: [
      '..c...~~...c..',
      '..##..~~..##..',
      '..^...==...^..',
      '....c.~~.c....',
      '.c....==....c.',
      '....rr~~rr....',
      '..#...~~...#..',
      '..^..c==c..^..',
      '....c.~~.c....',
      '..c...~~...c..',
    ],
    wardens: [
      ['breakwater', 2, 4, 'Mara the Breakwater'], ['harpooner', 1, 2, 'Ivo Lantern-Eye'],
      ['tidecaller', 1, 6, 'Sef of the Conch'], ['gearwright', 2, 7, 'Pell Gearwright'],
      ['runner', 3, 5, 'Nia Sluice Runner'], ['bellringer', 0, 4, 'Old Toll Bellringer'],
    ],
    enemies: [
      ['skitter', 10, 2], ['skitter', 11, 7], ['brute', 9, 4], ['spitter', 12, 3],
      ['lurker', 8, 5], ['spitter', 12, 6], ['harrier', 10, 8],
    ],
    engineers: [],
  },
  {
    id: 'hold-the-wheel', name: '2 · Hold the Great Wheel',
    objectiveType: 'hold', holdRounds: 4,
    objective: 'Hold the grand sluice for 4 rounds — keep enemies off the wheel tile.',
    intro: 'If the wheel stops, the lower city drowns. Plant the Breakwater on the sluice, shove climbers into the current, and endure.',
    map: [
      '..c..g....c...',
      '.##.......##..',
      '...~~.c.~~....',
      '.c.~~...~~.c..',
      '....!.S.!.....',
      '....!.!.!..c..',
      '.c.~~...~~....',
      '...~~.c.~~.##.',
      '.##.......#...',
      '..c...rr...c..',
    ],
    wardens: [
      ['breakwater', 6, 4, 'Mara the Breakwater'], ['harpooner', 4, 3, 'Ivo Lantern-Eye'],
      ['tidecaller', 8, 6, 'Sef of the Conch'], ['gearwright', 6, 6, 'Pell Gearwright'],
      ['runner', 5, 5, 'Nia Sluice Runner'], ['bellringer', 3, 4, 'Old Toll Bellringer'],
    ],
    enemies: [
      ['skitter', 12, 1], ['skitter', 12, 8], ['brute', 11, 4], ['spitter', 13, 3],
      ['lurker', 9, 2], ['aegis', 10, 5], ['sapper', 13, 6], ['harrier', 1, 0],
    ],
    engineers: [],
  },
  {
    id: 'engineers', name: '3 · Engineers in the Reeds',
    objectiveType: 'rescue',
    objective: 'Escort both lock engineers to the grand sluice (east). They walk on their own turn.',
    intro: 'Two engineers are stranded in the reed beds with the only keys to the east lock. Screen them, chain the wet lurkers, get them home.',
    map: [
      '....rr....#...',
      '.##.rr..c...c.',
      '....~~....##..',
      '.c..~~.rr.....',
      '..r.==.rr..S..',
      '..r.~~....c...',
      '.c..~~.##.....',
      '....rr....c.#.',
      '.##.rr..^.....',
      '....~~....c...',
    ],
    wardens: [
      ['breakwater', 1, 4, 'Mara the Breakwater'], ['harpooner', 0, 2, 'Ivo Lantern-Eye'],
      ['tidecaller', 2, 6, 'Sef of the Conch'], ['gearwright', 1, 7, 'Pell Gearwright'],
      ['runner', 3, 4, 'Nia Sluice Runner'], ['bellringer', 0, 5, 'Old Toll Bellringer'],
    ],
    enemies: [
      ['lurker', 5, 3], ['lurker', 6, 6], ['skitter', 8, 2], ['spitter', 10, 3],
      ['revenant', 9, 6], ['skitter', 11, 8], ['harrier', 7, 0], ['sapper', 12, 5],
    ],
    engineers: [['engineer', 4, 4, 'Engineer Wren'], ['engineer', 4, 5, 'Engineer Tam']],
  },
  {
    id: 'rooftops', name: '4 · Rooftop Tolling',
    objectiveType: 'rout',
    objective: 'Clear the lock-keeper roofs. High ground wins this fight — take it first.',
    intro: 'Harriers and spitters hold every roof over the towpath. Race the Runner up, mark from the heights, and toll them off the skyline.',
    map: [
      '.^^..#....^^..',
      '.^^..c..c.^^..',
      '..c..gg...c...',
      '....c....c....',
      '.#....!!....#.',
      '.#..c.!!.c..#.',
      '....c....c....',
      '..c..gg...c...',
      '.^^..c..c.^^..',
      '.^^..#....^^..',
    ],
    wardens: [
      ['breakwater', 2, 5, 'Mara the Breakwater'], ['harpooner', 1, 3, 'Ivo Lantern-Eye'],
      ['tidecaller', 1, 6, 'Sef of the Conch'], ['gearwright', 3, 7, 'Pell Gearwright'],
      ['runner', 4, 4, 'Nia Sluice Runner'], ['bellringer', 0, 4, 'Old Toll Bellringer'],
    ],
    enemies: [
      ['harrier', 11, 1], ['harrier', 12, 8], ['spitter', 12, 2], ['spitter', 11, 7],
      ['aegis', 9, 4], ['brute', 10, 5], ['revenant', 11, 5], ['sapper', 9, 2], ['skitter', 8, 8],
    ],
    engineers: [],
  },
  {
    id: 'mother', name: '5 · Mother of Currents',
    objectiveType: 'boss',
    objective: 'Destroy the MOTHER OF CURRENTS before her current tears the city apart.',
    intro: 'Below the grand sluice something vast turns the wheels backwards. Mark her, chain through the flood, shove her brood into the current — and ring the last bell.',
    map: [
      '..c..~~~~..c..',
      '.##..~~~~..##.',
      '...c.~~~~.c...',
      '.^...=~~=...^.',
      '....c.SS.c....',
      '.c...!!!!...c.',
      '....c.~~.c....',
      '..#..~~~~..#..',
      '.^...~~~~...^.',
      '..c..~~~~..c..',
    ],
    wardens: [
      ['breakwater', 3, 4, 'Mara the Breakwater'], ['harpooner', 2, 2, 'Ivo Lantern-Eye'],
      ['tidecaller', 3, 7, 'Sef of the Conch'], ['gearwright', 3, 6, 'Pell Gearwright'],
      ['runner', 4, 5, 'Nia Sluice Runner'], ['bellringer', 1, 4, 'Old Toll Bellringer'],
    ],
    enemies: [
      ['mother', 10, 4], ['aegis', 9, 3], ['revenant', 11, 6], ['lurker', 8, 5],
      ['spitter', 12, 2], ['sapper', 12, 7], ['skitter', 9, 8], ['harrier', 10, 1],
    ],
    engineers: [],
  },
];

export function missionByIndex(index) {
  return MISSIONS[Math.max(0, Math.min(MISSIONS.length - 1, index))];
}

export function validateMissions() {
  const problems = [];
  for (const mission of MISSIONS) {
    const width = mission.map[0].length;
    mission.map.forEach((row, y) => {
      if (row.length !== width) problems.push(`${mission.id} row ${y} width ${row.length} != ${width}`);
    });
    const seen = new Set();
    for (const spawn of [...mission.wardens, ...mission.enemies, ...mission.engineers]) {
      const key = `${spawn[1]},${spawn[2]}`;
      if (seen.has(key)) problems.push(`${mission.id} double spawn at ${key}`);
      seen.add(key);
      const tile = mission.map[spawn[2]] && mission.map[spawn[2]][spawn[1]];
      if (tile === '#' || tile === 'g') problems.push(`${mission.id} spawn inside wall at ${key}`);
    }
  }
  return problems;
}
