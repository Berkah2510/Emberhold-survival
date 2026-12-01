# Emberhold

A complete, original browser survival game: gather by day, build your shelter,
craft tools, and hold out through the night against creatures of the dark.
Day and night cycle, health and hunger readouts, a small inventory, and a
threat that grows after sundown.

Play it on make.fun: https://make.fun/bounty/best-survival-game-20261130-2200

![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)
![rank](https://make.fun/badge/best-survival-game-20261130-2200/Berkah2510/Emberhold-survival/rank.svg)
![reward](https://make.fun/badge/best-survival-game-20261130-2200/Berkah2510/Emberhold-survival/reward.svg)

Built for make.fun's "Make the best survival game" bounty. Plain ES modules,
no build step: serve `game/` with any static HTTP server and open
`game/index.html` in desktop Chrome.

## How to play

- WASD or arrows to move, mouse to aim and act.
- Gather wood, stone and food while the sun is up.
- Spend resources to build a shelter and craft a better tool or weapon.
- Hunger drains health when empty; creatures come out at night.
- Survive as many nights as you can.

## Structure

- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`.
- `game/` — the playable game as static files (index.html + ES module sources).
- `screenshots/` — real renders of the game taken in a browser.
- `vendor/` — the kit's unchanged `makefun-game.ts` dossier library.

MIT licensed. Original art, names and code.
