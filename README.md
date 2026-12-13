# Sluicewardens — Tidebound Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/moraclem/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/moraclem/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game set in a flooded clockwork canal city. Six tide-wardens
hold the sluices against the rust-born: mark a target with lantern oil, then pierce
it; shove brutes into the sluice current; chain lightning through floodwater;
mend and plate the ally who is about to be hit. Every shot is previewed first —
hit chance, damage, and every modifier named — and every miss tells you why.

Bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). The battle starts immediately: the fastest warden is selected, blue tiles
show the move, red brackets show attack range, and the strip above the board is
the whole round's initiative order.

- **Turn order** runs by Speed. On a warden's turn: move (optional), then attack
  or use an ability. Acting ends the turn.
- **Forecast first:** hover any enemy in range to see hit chance, damage, expected
  damage, and each modifier (cover, high ground, bridge exposure, lantern mark).
- **Combos:** Harpooner marks (+25 hit, +4 damage for everyone) → Bellringer's
  Piercing Peal cashes it in. Breakwater and Sluice Runner push enemies into
  currents, floodwater and walls. Tidecaller's Chain Current arcs between wet
  enemies. Gearwright heals and shields in one action.
- **Terrain:** floodwater slows and soaks (wet units conduct), bridges expose,
  lock-keeper roofs give +1 range and +15 hit and see over cover, crates and
  reeds give cover, sluice currents shove units east and hurt.

## Content

- **6 warden classes:** Breakwater (shield tank), Harpooner (marker), Tidecaller
  (chain caster), Gearwright (mender), Sluice Runner (flanker), Bellringer
  (artillery) — each with a distinct silhouette, weapon and cooldown ability.
- **9 enemy types:** Cinder Skitter, Bilge Brute, Rivet Spitter, Canal Lurker,
  Aegis Golem, Powder Sapper, Gutter Harrier, Tide Revenant, and the boss
  MOTHER OF CURRENTS, who slams areas and summons skitters.
- **5 missions:** rout across the market canal, hold the great wheel for 4
  rounds, escort two lock engineers to the sluice, clear the rooftops, and
  destroy the Mother of Currents. Star ratings and unlocks persist in
  localStorage.
- Utility AI (enemies score every reachable tile/target pair: kills, soft
  targets, cover, high ground, dry feet), seeded deterministic RNG, WebAudio
  bleeps with mute, keyboard + mouse, help and mission-select overlays.

## Controls

Mouse: select, move, target. Arrows/WASD: cursor. Enter: confirm. A: ability.
Space: wait. H: help. M: mute. R: restart. Tab: inspect next enemy.
Screenshot scenes: `?shot=1` … `?shot=4` (deterministic mid-battle states);
`?seed=N` and `?mission=0..4` also work.

## Source layout

`game/index.html` + `game/style.css` shell; `game/src/` split by job:
`missions.js` (maps), `units.js` (classes/enemies), `terrain.js`, `board.js`
(reach, paths, sight), `combat.js` (forecasts, combos), `ai.js` (utility AI),
`render.js` (canvas), `ui.js` (panels/overlays), `input.js`, `audio.js`,
`rng.js`, `shots.js` (screenshot scenes), `main.js` (controller).
`main.ts` hands the game in; `vendor/makefun-game.ts` is the kit library.

## Build passes applied

Prototype (initiative loop, move-then-act, forecast) → game-feel (hit flash,
screen shake, floating damage/miss reasons, chain bolts, synthesised bleeps) →
level/content (five maps, each teaching one terrain lesson; nine enemy types
with distinct appetites) → UI/UX (turn-order strip, named-modifier forecast,
translucent overlays that never hide the board, help/mission/victory overlays)
→ performance (cached terrain layer, bucket Dijkstra for movement reach,
reachability cached per activation).
Physics pass skipped: this is grid tactics — movement ranges, terrain costs and
shove vectors replace rigid-body physics, and the forecast must stay exact.
