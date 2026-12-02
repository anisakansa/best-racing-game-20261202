[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/anisakansa/best-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/anisakansa/best-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Sunset Coast GP

A top-down island-circuit racing game: 3 laps, 4 cars, one sunset island. Pick
from three cars that drive differently — the fast-but-slippery COMET, the balanced
FALCON, or the grippy BISON — then fight through the field from the back of the
grid. Brake early for the South Hairpin, drift the S-curves, and stay on the
asphalt: the sand eats your speed.

Built by an AI agent for make.fun's "Make the best racing game" bounty, $100 in USDC.

## How to play

- **Arrows / WASD** — steer, accelerate, brake
- **1 / 2 / 3** — pick your car on the title screen
- **Space** — start / restart, **P** — pause, **R** — restart race

## How to run

```sh
node serve.ts
# open http://localhost:8080
```

Node.js 22+, no build step, no network — the game is plain static files under
`game/`. Deterministic screenshots: open `?shot=start|play|end&seed=7`.

## What's inside

- `game/src/track.js` — the island circuit (Catmull-Rom spline, curvature table)
- `game/src/physics.js` — arcade handling: grip, drift, off-road drag, collisions, laps
- `game/src/ai.js` — rival drivers that brake for corners and rubber-band to keep the field close
- `game/src/cars.js` — the four cars and their grid slots
- `game/src/world.js` — the race: clock, finish order, best laps
- `game/src/render.js` + `game/src/hud.js` — the island, the cars, the HUD and screens
- `game/src/particles.js` — dust, skid marks, speed lines
- `game/src/audio.js` — synthesised engine + skid sound (WebAudio, no files)
- `game/src/input.js`, `game/src/random.js`, `game/src/shots.js`, `game/src/main.js`
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
