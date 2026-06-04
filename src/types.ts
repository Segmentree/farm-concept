export type CropId = "wheat" | "carrot" | "tomato" | "pumpkin";

export interface Crop {
  id: CropId;
  name: string;
  emoji: string;
  seedCost: number;
  sellPrice: number;
  growDays: number;
}

export type ToolId = "hoe" | "can";
export type SlotRef =
  | { kind: "tool"; tool: ToolId }
  | { kind: "seed"; crop: CropId };

export type Facing = "up" | "down" | "left" | "right";

export interface Cell {
  row: number;
  col: number;
}

export type ActionKind = "till" | "plant" | "water" | "harvest";

export interface Player {
  row: number;
  col: number;
  facing: Facing;
}

// "water" is sea: not part of the island, not walkable or farmable.
export type TileState = "water" | "grass" | "tilled" | "planted";

export interface Tile {
  state: TileState;
  cropId: CropId | null;
  growth: number;
  watered: boolean;
}

export interface GameState {
  version: number;
  day: number;
  coins: number;
  grid: Tile[]; // row-major, length rows * cols
  rows: number;
  cols: number;
  player: Player;
  seeds: Record<CropId, number>;
  produce: Record<CropId, number>;
  selected: SlotRef | null; // null = move mode
}
