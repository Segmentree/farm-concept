# 🌱 Farm Concept

A small, relaxing **Stardew-style** browser farming game. Walk your farmer
around the field, till the soil, plant seeds, water your crops, and sleep to the
next day — watered crops grow overnight. Harvest them into your bag, sell them
for coins, and reinvest in more (and pricier) seeds.

No backend, no runtime dependencies. Plain **TypeScript → ES modules**, a touch
of **CSS**, and a single static **HTML** page. Built with the same toolchain as
the sibling games in this workspace.

## Play

```bash
npm install      # one-time: pulls TypeScript (dev-only)
npm run dev      # compiles src/ and serves at http://localhost:8140/
```

Then open **http://localhost:8140/**.

## Controls

- **Move / turn:** arrow keys or `W` `A` `S` `D` (also the on-screen D-pad).
- **Use equipped item / harvest:** `Space`, `E`, `Enter`, or the ✋ button.
  Actions apply to the tile your farmer is **facing** (outlined in white).
- **Pick an inventory slot:** number keys `1`–`9`, or click the slot.
- You can also click any tile **next to** the farmer to face it and act in one go.

## How to play

1. Equip the **⛏️ Hoe** and act on a grass tile to **till** it into soil.
2. Equip a **seed** and act on tilled soil to **plant** it (uses one seed).
3. Equip the **🚿 Watering Can** and act on the crop to **water** it — only
   watered crops grow.
4. Click **🌙 Sleep / Next Day**: every watered crop advances one growth stage
   and watering resets.
5. When a crop is ripe (gold outline + a gentle bob), act on it to **harvest**
   it into your **🧺 Bag** — harvesting always works, whatever you're holding.
6. **Sell** your bagged harvest for coins, then spend coins in the **🛒 Shop** on
   more seeds. Faster-growing crops are cheap; slower ones (🎃 Pumpkin) pay far more.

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
  types.ts      shared data types (tiles, player, hotbar slots)
  crops.ts      crop catalogue + growth-stage emoji
  state.ts      game state, persistence, movement, and all interaction rules
  game.ts       view + controller: map, player, hotbar, input, shop/bag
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
stale cached JS. Asset URLs are relative, so `dist/` works under a subpath.

### GitHub Pages (automatic)

[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) builds
and publishes on every push to `main`: it runs `npm ci && npm run build` and
deploys `dist/` via GitHub Pages (source = GitHub Actions; the workflow enables
Pages on first run, no repo-settings toggle needed).

Once deployed it's live at **https://segmentree.github.io/farm-concept/**.
You can also trigger it manually from the repo's **Actions** tab
("Deploy to GitHub Pages" → *Run workflow*).
