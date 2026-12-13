# Cinderlight Wardens

![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/moraclem/best-turn-based-tactics-game-20261213-1600/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/moraclem/best-turn-based-tactics-game-20261213-1600/reward.svg)

A turn-based tactics game built for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Four lantern wardens hold a drowned causeway, a grove of cold lanterns and a
breathing kiln stair against ash wraiths. Units act one at a time in
initiative order — the turn strip at the top is the whole plan.

## How to play

Open `game/index.html` through any static server (`node serve.ts`, then
http://localhost:8080). No network, no build step.

- On a warden's turn: **move once** (blue tiles) and take **one action** —
  attack, ability, or wait — in either order. Click a blue tile to move,
  a red-ringed wraith to attack.
- **Hover any enemy** for the full forecast: hit chance, damage range, crit,
  counterattack warning, and every modifier named (grove cover, high ledge,
  mark, flanking, long shot, shallows). The battle log explains every miss
  with the roll and the reason.
- **Terrain matters:** groves give cover, ledges give aim and damage,
  shallows slow and spoil shots, ember vents burn whoever ends a turn on
  them, ruins block movement and sight, shrines mend the nearby.
- **Combos:** the Glass Archer *marks* a wraith so allies hit it harder; the
  Bell Sapper's ember bomb strips grove cover; the Mist Mender heals and
  wards; the Lantern Pike shoves brutes into vents.
- Three missions, utility-scored wraith AI that visibly takes each turn,
  counterattacks, burning, shields, star ratings, synthesized sound.
- Keys: arrows/WASD cursor · Enter confirm · 1–4 actions · Space end turn ·
  Esc cancel · H help · M mute · R restart.

## Layout

- `game/src/data.js` — classes, terrain, abilities, missions
- `game/src/state.js` — game state, initiative queue, log
- `game/src/rules.js` — movement, line of sight, forecasts, damage
- `game/src/ai.js` — wraith utility AI
- `game/src/render.js` — canvas board, silhouettes, effects
- `game/src/ui.js` — turn strip, unit card, forecast panel, log
- `game/src/input.js` — mouse/keyboard actions
- `game/src/audio.js` — generated WebAudio sound
- `game/src/shots.js` — staged screenshot states
- `game/src/main.js` — turn flow and animation
- `main.ts` — copies `game/` + `screenshots/` to the output and writes the dossier

Screenshots in `screenshots/` are real renders of the game (cover: a marked
brute in the archer's sights with the forecast open; then an ember-bomb
blast preview, an enemy turn on the kiln stair, and the victory card),
staged deterministically via `?shot=cover|forecast|enemy|victory`.

MIT licensed. Original names, art and sounds; no external assets.
