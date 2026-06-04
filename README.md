# 🌱 Farm Concept

A small, relaxing browser farming game. Till the grass, plant seeds, water your
crops, and advance the day — watered crops grow overnight. Harvest them for
coins and reinvest in more (and pricier) seeds.

No backend, no runtime dependencies. Plain **TypeScript → ES modules**, a touch
of **CSS**, and a single static **HTML** page. Built with the same toolchain as
the sibling games in this workspace.

## Play

```bash
npm install      # one-time: pulls TypeScript (dev-only)
npm run dev      # compiles src/ and serves at http://localhost:8140/
```

Then open **http://localhost:8140/**.

## How to play

1. **Till** a grass tile to turn it into soil.
2. Pick a **seed** and **Plant** it on tilled soil (uses one seed from your stock).
3. **Water** the planted tile — only watered crops grow.
4. Click **🌙 Next Day**: every watered crop advances one growth stage and
   watering resets.
5. When a crop is ripe (gold outline + a gentle bob), use **Harvest** to sell it
   for coins.
6. Spend coins in the **Shop** on more seeds. Faster-growing crops are cheap;
   slower ones (🎃 Pumpkin) pay far more.

Crops, by grow time / seed cost / sell price:

| Crop | Grows in | Seed | Sells for |
|------|----------|------|-----------|
| 🌾 Wheat   | 2 days | 2  | 5  |
| 🥕 Carrot  | 3 days | 4  | 10 |
| 🍅 Tomato  | 4 days | 6  | 16 |
| 🎃 Pumpkin | 5 days | 10 | 30 |

Progress is saved automatically to `localStorage`. **↺ Reset** starts a fresh farm.

## Project layout

```
src/            TypeScript source (compiled to js/ by tsc)
  types.ts      shared data types
  crops.ts      crop catalogue + growth-stage emoji
  state.ts      game state, persistence, and all gameplay rules
  game.ts       view + controller: builds the UI, renders, dispatches input
index.html      single page; loads js/game.js as an ES module
style.css       all styling (light + dark, responsive)
serve.mjs       zero-dependency static dev server
stamp.mjs       writes a cache-busted dist/ for deploy
tsconfig.json   strict TS, ES2020, outputs to js/
```

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev`     | compile + serve from the repo root |
| `npm run build`   | compile to `js/`, then write a cache-busted `dist/` |
| `npm run preview` | build, then serve `dist/` |
| `npm run watch`   | `tsc --watch` |
| `npm run typecheck` | type-check without emitting |

## Deploy

`npm run build` writes a self-contained `dist/` (HTML + CSS + `js/`) with a
shared `?v=<hash>` on every asset URL, so a deploy never serves new HTML against
stale cached JS. Host `dist/` on any static server.
