// Core data types shared across the game.

export type CropId = "wheat" | "carrot" | "tomato" | "pumpkin";

export interface Crop {
  id: CropId;
  name: string;
  emoji: string; // shown when fully grown / in the shop
  seedCost: number; // coins to buy one seed
  sellPrice: number; // coins earned per harvested crop
  growDays: number; // watered days needed from planting to harvest
}

export type Tool = "till" | "plant" | "water" | "harvest" | "clear";

export type TileState = "grass" | "tilled" | "planted";

export interface Tile {
  state: TileState;
  cropId: CropId | null; // set while state === "planted"
  growth: number; // watered days elapsed since planting (0..crop.growDays)
  watered: boolean; // reset each day; only watered crops grow overnight
}

export interface GameState {
  version: number;
  day: number;
  coins: number;
  grid: Tile[]; // length === rows * cols, row-major
  rows: number;
  cols: number;
  seeds: Record<CropId, number>; // seeds owned, by crop
  selectedTool: Tool;
  selectedSeed: CropId; // which seed the "plant" tool sows
}
