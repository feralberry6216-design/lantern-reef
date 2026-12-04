# ✦ Lantern Reef

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/feralberry6216-design/lantern-reef/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/feralberry6216-design/lantern-reef/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game about charting a drowned constellation.

You fly the survey moth **Bright Argument** around the Lantern Reef: eighteen
named worlds, three docks, five wrecks and six drift pods around one patient
sun. In **90 sols**, chart **10 worlds**, bring **3 drift-pod crews** home,
and dock at Lantern Port with the finished chart. Fuel, hull and time are
the same argument, made three ways.

Entered in make.fun's
[best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
bounty.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: plain canvas 2D and synthesised WebAudio,
every file under `game/`.

| Key | Helm |
| --- | --- |
| WASD / arrows | thrust, with drift and momentum |
| Shift | boost |
| Space | scan pulse — signals answer |
| E | survey a world · rescue a pod · salvage a wreck · dock |
| Click | plot a course (with a fuel estimate) |
| G | autopilot flies the course and brakes |
| M | full reef chart: wake, known worlds, fuel reach |
| P | pause |

Gravity wells slingshot, the sun's heat line bites, ice rocks crack open
for fuel, and dockyards trade data and scrap for ion, patches and four
upgrade lines that change how far the next route reaches. The expedition
log records everything you find, stamped by sol.

## Layout

- `game/src/atlas.js` — names, world kinds, findings, the charter
- `game/src/sector.js` — seeded reef generation
- `game/src/flight.js` — thrust, drift, gravity, heat, rocks
- `game/src/actions.js` — scan, survey, rescue, salvage, dockyard, endings
- `game/src/paint.js` — drawing the reef and the moth
- `game/src/panels.js` — HUD, log, chart, dockyard, title and ending screens
- `game/src/boot.js` — the frame loop and input routing
- `main.ts` — hands the game in and writes the dossier

MIT licensed. Original names, art and sound; nothing copied from any
commercial game.
