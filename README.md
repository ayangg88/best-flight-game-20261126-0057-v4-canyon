![Canyon Dawn Run](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![Reward](https://make.fun/badge/best-flight-game-20261126-0057/ayangg88/best-flight-game-20261126-0057-v4-canyon/reward.svg)

# Canyon Dawn Run

A dawn desert-canyon flight game. Fly a bush mail plane down a red-rock slot canyon at first light: thread amber mail rings, climb out of the canyon in a crosswind, and put her down on the mesa-top strip — or race the clock through the gates before the sun gets high.

**Referral:** `ye9vf8mj`

## Play

Open `game/index.html` in a desktop browser (or run `npx serve game`), pick a mission, and fly:

- **Canyon Mail Run** — fly 8 amber rings down the slot canyon, then land on any strip.
- **Mesa Rescue** — climb out of the canyon and land on the Mesa Top Strip in a crosswind.
- **Dawn Time Trial** — 6 gates, best time wins. Dust devils included, free of charge.

| Key | Action |
| --- | --- |
| ↑ / ↓ (W / S) | Pitch down / up |
| ← / → (A / D) | Bank left / right |
| SHIFT | Throttle up |
| CTRL | Throttle down |
| B | Brake |
| C | Chase / cockpit camera |
| P | Pause |
| R | Restart mission |

Land gently on a strip to refuel — below stall speed the wing stops flying and you sink, so keep the speed up on final. Dust devils shove the plane sideways; the windsock at each strip shows the wind. Your best time per mission is saved locally.

## What is in the game

- A deterministic canyon: seeded terrain with a winding river, red-rock walls, a flat-topped mesa, and two dirt strips — the same heights the flight model uses, so what you see is what you can hit.
- A real flight model: stall speed, lift vs. drag, fuel burn, crosswind gusts, dust-devil shove, hard-landing damage, and crash detection.
- A glass HUD (ALT / SPD / HDG, fuel, throttle, wind, timer, score) plus a lit six-dial cockpit dashboard: airspeed, altitude, heading, vertical speed, fuel, RPM.
- Procedural WebAudio: engine drone that follows throttle, wind rush that follows speed, ring chimes, landing thuds. No audio files.
- Three cameras: chase, cockpit, and the menu backdrop. Fully offline — Three.js is vendored, no network requests at runtime.

## Structure

- `main.ts` — deterministic flight model + terrain, runnable in Node (`node main.ts` prints a scripted demo flight).
- `game/index.html` — the game shell and HUD layout.
- `game/src/config.js` — tuning and world constants.
- `game/src/flight.js` — flight model and terrain height (shared with `main.ts`).
- `game/src/plane.js` — the bush plane, built from primitives.
- `game/src/world.js` — canyon terrain, river, strips, rings, dust devils.
- `game/src/hud.js` — glass HUD and six-dial dashboard.
- `game/src/audio.js` — procedural WebAudio.
- `game/src/input.js` — keyboard input.
- `game/src/shots.js` — deterministic screenshot poses (`?shot=takeoff|cruise|mesa|cockpit`).
- `game/src/main.js` — game loop, missions, cameras, menus.
- `game/vendor/three.module.min.js` — vendored Three.js (single file).
- `screenshots/` — 1280×720 renders of the real game.

## License

MIT — see `LICENSE`.
