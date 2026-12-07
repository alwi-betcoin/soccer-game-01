# soccer-game-01

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/alwi-betcoin/soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/alwi-betcoin/soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Meridian Strikers** — a 5-a-side arcade soccer match against the Harbor Rovers at
Emberfield Arena. An original top-down 2D game in vanilla JavaScript and HTML5 canvas:
no libraries, no network requests, no external assets. All art is drawn on the canvas
and every sound is synthesized with WebAudio.

You drive one Striker (gold ring + marker); control auto-switches to the teammate
nearest the ball when possession changes. Teammates hold formation, make runs and
receive passes; the Rovers press, mark and tackle; both goalkeepers position and
smother close shots. Passes travel, charged shots rise with a visible arc and shadow,
and the crowd jumps and cheers when the ball crosses the line. Two minutes on the
clock, then full time with the result and match stats.

## Controls

- **WASD / Arrow keys** — move
- **Mouse** — aim
- **Click or X** — pass toward your aim (to the best teammate in that direction)
- **Space or Z (hold)** — charge a shot, release to shoot toward your aim
- **Shift** — sprint (drains the stamina bar, which regenerates)
- **P** — pause · **M** — mute · **R** — restart at full time · **Enter / Click** — kick off

## How to run

```sh
node serve.ts
# then open http://localhost:8080
```

Staged screenshots for the entry: `?shot=menu|play|goal|end&seed=1`.

## Layout

- `game/index.html` — canvas page, loads the game module
- `game/src/config.js` — pitch, teams, tuning constants
- `game/src/audio.js` — WebAudio synth (kick, whistle, cheer, horn, clicks)
- `game/src/input.js` — keyboard + mouse state, aim
- `game/src/world.js` — players, ball, physics, AI, stamina, scoring
- `game/src/render.js` — pitch, stands and crowd, players, ball, HUD, screens
- `game/src/main.js` — game loop, match states, staged screenshot scenes
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `/output/dossier.json`
- `serve.ts` — tiny static server for local play
