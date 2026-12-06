# Mothlight — A Survey of the Hollow Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/marzukymavlogig-cloud/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/marzukymavlogig-cloud/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Entry for the [make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

![Mothlight cover](screenshots/01-cover.jpg)

You pilot the **Mothlight**, a moth-winged survey skiff, out of Hearth Dock into
the **Hollow Reach** — nine uncharted stars. Scan worlds, land a rover on their
surfaces, survey the signals you find, and trade your data for fuel and upgrades.
Three **Resonance Shards** are hidden on distant worlds; each one you recover
points to the next, and all three together reveal the **Lantern** at the eastern
rim. Light it to win. Run dry between the stars or crack your hull and the
survey ends there.

## Play

Serve `game/` with any static server and open `index.html` in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080/
```

No network requests, no libraries, no build step: vanilla JavaScript modules,
canvas 2D and WebAudio. All art and sound are procedural.

## Controls

| Input | Action |
|---|---|
| W / ↑, or hold left mouse | Thrust (mouse steers toward the cursor) |
| A D / ← → | Rotate |
| S / ↓, or hold right mouse | Retro-burn to kill drift |
| Space | Survey pulse — scans worlds, charts distant stars (12 energy) |
| E | Land / dock / launch / activate the Lantern |
| F (near a gas giant) | Skim fuel from the clouds (strains the hull) |
| Click minimap / Tab | Plot a course to a star / cycle marked targets |
| Surface: WASD or click | Drive the rover; park beside a signal to survey it |
| Mouse wheel | Zoom |
| H / M / P | Flight manual / mute / pause |

## Features

- **Newtonian drift flight** with visible thrust, retro-burns, stellar gravity
  wells and star heat, asteroid belts that dent the hull.
- **Fuel makes every route a decision**: fuel only comes from waystations,
  fuel caches found on surfaces, or risky gas-giant skimming.
- **Survey pulse** sweeps outward, identifies worlds (+data), counts their
  surface signals and charts stars far beyond sight on the minimap.
- **Rover landings** on procedurally generated surfaces (dune, ocean, ice,
  molten, verdant and barren worlds) with ridges and liquids to route around,
  a battery to manage, and signal sites to survey: ruined spires (which mark
  the next shard on your chart), singing crystals (recharge), fossil beds,
  derelict landers (salvage) and fuel caches.
- **Survey Log** journals every scan, landing and find as it happens.
- **Three waystations** to sell data, refuel, repair, and buy five upgrade
  lines (tank, thrusters, scanner, plating, rover cells), three tiers each.
- **Shard chain → Lantern ending**, plus two loss states (hull breach, adrift).
- Parallax starfield, painted nebulae, glowing stars, lit planets with
  atmospheres and rings, particles, screen shake, generative ambient music.

## Layout

```
main.ts                 hands the game in (writes /output)
vendor/makefun-game.ts  the kit's dossier library, unchanged
game/index.html         entry page
game/src/main.js        boot + frame loop
game/src/game.js        mode machine, rules, win/lose, rendering flow
game/src/galaxy.js      star systems, worlds, stations, the Lantern
game/src/ship.js        ship state, upgrades, flight physics
game/src/scanner.js     survey pulse
game/src/surface.js     rover landings and surface generation
game/src/station.js     waystation services
game/src/hud.js         gauges, prompts, nav arrow, minimap
game/src/log.js         survey log panel
game/src/planetArt.js   procedural planets, stars, ship, station, Lantern
game/src/starfield.js   parallax stars and nebulae
game/src/particles.js   particle effects
game/src/audio.js       synthesised sound and music
game/src/screens.js     title, manual, ending cards
game/src/input.js       keyboard and mouse
game/src/names.js       original names and site types
game/src/rng.js         seeded random and noise
```

## Screenshots

| Surface survey | Waystation | The Lantern |
|---|---|---|
| ![surface](screenshots/02-surface.jpg) | ![station](screenshots/03-waystation.jpg) | ![lantern](screenshots/04-lantern.jpg) |

## License

MIT — see [LICENSE](LICENSE).
