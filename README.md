# SUNSTEP WARDENS — terrace tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/moraclem/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/moraclem/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

Turn-based tactics on living rice terraces at sunset. The Dry King dammed
the river; seven wardens hold the stepped paddies with spears, sluice
wheels, storm-lightning and one very determined lantern.

**The lever is the terrain itself.** Every tile has an elevation tier
(▲0–3). High ground grants hit, damage and reach; shooting uphill is
penalised; reeds and mud give cover. Floodgates open and close mid-battle,
flooding or draining a whole terrace band: flooded tiles slow movement
and soak everyone standing in them, soaked enemies conduct chain
lightning, and knockbacks that drop a fighter down terrace tiers deal
fall damage. Flood a band, zap the soaked line, shove the boss off his
ledge.

## How to play

Serve the folder and open the game (no build step, no network):

```sh
python3 -m http.server 8080   # then open http://localhost:8080/game/
```

- Fighters act in initiative-strip order (fastest first). On a warden's
  activation: click a blue tile to move, choose an action, hover an enemy
  to read the damage forecast (every modifier named), click to confirm.
- Objectives vary: rout, hold the floodgates, escort the lantern, drain
  and clear, night defence, and the Dry King boss fight.
- Star ratings (finish / nobody down / inside par) and mission unlocks
  persist in `localStorage`.

## Content

- **7 hero classes** — Terrace Warden, Sluice Keeper, Stormcaller, Reed
  Archer, Mud Runner, Lantern Medic, Stone Slinger — each with a basic
  strike and two signature abilities (ledge shove, floodgate working,
  chain lightning, mark + pierce, mud dash, mend + aegis, boulder toss…).
- **10 enemy kinds** including gatebreakers who flood your bands, a
  thresh golem, sky harriers, and THE DRY KING.
- **6 missions** on hand-built 12×9 terrace maps.
- Utility AI scoring every reachable tile × target pair (kills, soft
  targets, high ground, dry feet, cover, exposure).
- Seeded RNG (`?seed=`), mission select (`?mission=`), deterministic
  screenshot scenes (`?shot=1..4`), synthesised WebAudio with mute.

## Screenshots

1. Cover battle — move/attack overlays, initiative strip, and a forecast
   card naming high ground, marked prey, mud cover and long-shot penalties.
2. Floodgate combo — open gates flood the bands; chain lightning arcs
   between soaked invaders.
3. The Dry King — marked at a ledge edge, one shove from a long fall.
4. Victory stars and the six-mission select with unlocks.

## Controls

Mouse: click tiles, enemies, gates and action buttons. Keyboard:
arrows/WASD move the cursor, Enter confirms, `1`–`3` pick abilities,
`E` ends the activation, `M` missions, `H` help, `N` sound, `R` restart.

## Source layout

| File | Job |
|---|---|
| `game/index.html` + `game/style.css` | Page shell and sunset HUD chrome |
| `game/src/missions.js` | Six mission maps, objectives, placements |
| `game/src/units.js` | Hero classes, enemy kinds, ability catalogue |
| `game/src/terrain.js` | Elevation tiers, surfaces, flood bands, gates |
| `game/src/board.js` | Battle state, initiative, movement ranges, objectives |
| `game/src/combat.js` | Forecast, attacks, knockback/falls, chain lightning, gates |
| `game/src/ai.js` | Utility AI over tile × target pairs |
| `game/src/render.js` | Canvas terraces, vector fighters, overlays, juice |
| `game/src/input.js` | Mouse/keyboard → named actions |
| `game/src/audio.js` | Generated WebAudio sounds |
| `game/src/main.js` | Controller: HUD, targeting, overlays, shot scenes |
| `main.ts` | Copies `game/` + `screenshots/` to output, writes `dossier.json` |

All names, art and sounds are original and generated in code — no external
assets. Build passes: prototype → game-feel → level/content → UI/UX →
performance. The physics pass was skipped deliberately: this is grid
tactics, so movement ranges, terrace-step climbing rules and fall damage
replace collision physics.
