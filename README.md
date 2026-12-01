# Sunnybrook Garden

A complete 2D gardening game that plays offline in a desktop browser from
static files — no network, no build step. Open `game/index.html` and play.

## How to play

You are the gardener of Sunnybrook Garden: three beds, six crops, four seasons.

1. **Plant** — pick a seed from the seed inventory (click it, or press 1–6),
   then click an empty bed. Each crop has its own growth time and sale price.
2. **Water** — press Q (or the Water can tool) and click a planted bed. Dry
   crops stall; rain waters every bed for free.
3. **Squash pests** — aphids land on growing crops and stop them growing.
   Click the bug to squash it (+5 points).
4. **Harvest** — press E (or the Harvest tool) and click a ripe crop (gold
   READY border). Harvests earn coins; coins buy more seeds (click a seed
   row twice) and every harvest drops a seed back.

A day lasts 24 seconds; a season lasts 10 days. Spring, Summer, Autumn and
Winter change the light, the grass and the growth speed — winter is slow, so
stock the storehouse in autumn. The season calendar in the top bar shows all
four seasons with the current day marked.

**Controls:** WASD / arrow keys or click to walk · Space acts on the nearest
bed · 1–6 select seeds · Q water · E harvest · P pause · R restart.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own
code, taken with headless Chromium from the `?demo=` scenes:

- `1-start.jpg` — Day 1 of Spring, first seeds in the ground
- `2-play.jpg` — Day 14 of Summer, crops at every growth stage, aphids to squash
- `3-harvest.jpg` — Day 28 of Autumn, a bumper harvest
- `4-winter.jpg` — Day 35 of Winter, slow growth, full storehouse

## Tech

Vanilla JavaScript + canvas, one file (`game/game.js`, ~700 lines). All art is
drawn in code; there are no image, font or sound assets and no network
requests. `main.ts` (Node 22) copies `game/` and `screenshots/` to the output
and writes `dossier.json` with the vendored make.fun library.

## License

MIT — see LICENSE.
