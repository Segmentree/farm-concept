// Game state: construction, persistence, and the rules that mutate it.
//
// All gameplay logic lives here as pure-ish functions over a GameState so the
// view layer (game.ts) only renders and dispatches — never owns the rules.

import { CropId, GameState, Tile } from "./types.js";
import { CROPS } from "./crops.js";

const STORAGE_KEY = "farm-concept:save";
const SAVE_VERSION = 1;

export const ROWS = 6;
export const COLS = 8;
const STARTING_COINS = 20;

function emptyTile(): Tile {
  return { state: "grass", cropId: null, growth: 0, watered: false };
}

export function newGame(): GameState {
  return {
    version: SAVE_VERSION,
    day: 1,
    coins: STARTING_COINS,
    rows: ROWS,
    cols: COLS,
    grid: Array.from({ length: ROWS * COLS }, emptyTile),
    seeds: { wheat: 3, carrot: 0, tomato: 0, pumpkin: 0 },
    selectedTool: "till",
    selectedSeed: "wheat",
  };
}

export function idx(state: GameState, row: number, col: number): number {
  return row * state.cols + col;
}

// ── Persistence ────────────────────────────────────────────────────────────

export function save(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage may be unavailable (private mode / quota) — game still playable.
  }
}

export function load(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return newGame();
    const parsed = JSON.parse(raw) as GameState;
    if (parsed.version !== SAVE_VERSION || !Array.isArray(parsed.grid)) return newGame();
    return parsed;
  } catch {
    return newGame();
  }
}

export function reset(): GameState {
  const fresh = newGame();
  save(fresh);
  return fresh;
}

// ── Mutations (return true when something actually changed) ──────────────────

/** Apply the currently selected tool to a tile. Returns a short status message. */
export function applyTool(state: GameState, i: number): string {
  const tile = state.grid[i];
  switch (state.selectedTool) {
    case "till":
      if (tile.state !== "grass") return "Already tilled.";
      tile.state = "tilled";
      return "Tilled the soil.";

    case "plant": {
      if (tile.state !== "tilled") return "Plant on tilled soil.";
      const seed = state.selectedSeed;
      if (state.seeds[seed] <= 0) return `No ${CROPS[seed].name} seeds — buy some.`;
      state.seeds[seed]--;
      tile.state = "planted";
      tile.cropId = seed;
      tile.growth = 0;
      tile.watered = false;
      return `Planted ${CROPS[seed].name}.`;
    }

    case "water":
      if (tile.state !== "planted") return "Nothing to water here.";
      if (tile.watered) return "Already watered today.";
      tile.watered = true;
      return "Watered. It'll grow overnight.";

    case "harvest": {
      if (tile.state !== "planted" || !tile.cropId) return "Nothing to harvest.";
      const crop = CROPS[tile.cropId];
      if (tile.growth < crop.growDays) return `${crop.name} isn't ready yet.`;
      state.coins += crop.sellPrice;
      const earned = crop.sellPrice;
      // Harvested tile returns to bare soil, ready to replant.
      tile.state = "tilled";
      tile.cropId = null;
      tile.growth = 0;
      tile.watered = false;
      return `Harvested ${crop.name} (+${earned} coins).`;
    }

    case "clear":
      if (tile.state === "grass") return "Already clear.";
      tile.state = "grass";
      tile.cropId = null;
      tile.growth = 0;
      tile.watered = false;
      return "Cleared the plot.";
  }
}

export function buySeed(state: GameState, crop: CropId): string {
  const def = CROPS[crop];
  if (state.coins < def.seedCost) return `Need ${def.seedCost} coins for ${def.name} seed.`;
  state.coins -= def.seedCost;
  state.seeds[crop]++;
  return `Bought a ${def.name} seed.`;
}

/** Advance one day: watered crops grow a stage, then watering resets. */
export function nextDay(state: GameState): string {
  let grown = 0;
  for (const tile of state.grid) {
    if (tile.state === "planted" && tile.cropId && tile.watered) {
      const crop = CROPS[tile.cropId];
      if (tile.growth < crop.growDays) {
        tile.growth++;
        grown++;
      }
    }
    tile.watered = false;
  }
  state.day++;
  return grown > 0 ? `Day ${state.day}. ${grown} crop(s) grew.` : `Day ${state.day}. Water your crops!`;
}
