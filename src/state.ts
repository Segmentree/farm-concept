import { ActionKind, Cell, CropId, Facing, GameState, SlotRef, Tile } from "./types.js";
import { CROPS, CROP_ORDER } from "./crops.js";
import { COPY } from "./copy.js";

const STORAGE_KEY = "farm-concept:save";
const SAVE_VERSION = 5;

export const ROWS = 21;
export const COLS = 31;
const STARTING_COINS = 20;
const STARTING_SEEDS: Record<CropId, number> = { wheat: 3, carrot: 0, tomato: 0, pumpkin: 0 };
const NO_PRODUCE: Record<CropId, number> = { wheat: 0, carrot: 0, tomato: 0, pumpkin: 0 };

const DELTA: Record<Facing, [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};
const NEIGHBORS: Array<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// Island shape: land inside a wobbly ellipse, sea outside.
const ISLAND = {
  edgeInset: 0.4, // shrink the ellipse off the grid edge
  threshold: 0.95, // ellipse cutoff (squared, normalised)
  wobbleAmp: 0.14, // edge raggedness
  rowFreq: 0.9,
  rowPhase: 1.3,
  colFreq: 0.8,
  colPhase: 0.4,
};

// Deterministic so saves are stable.
function islandGrid(rows: number, cols: number): Tile[] {
  const cr = (rows - 1) / 2;
  const cc = (cols - 1) / 2;
  const rx = cols / 2 - ISLAND.edgeInset;
  const ry = rows / 2 - ISLAND.edgeInset;
  const grid: Tile[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nx = (c - cc) / rx;
      const ny = (r - cr) / ry;
      const wobble =
        ISLAND.wobbleAmp * Math.sin(r * ISLAND.rowFreq + ISLAND.rowPhase) +
        ISLAND.wobbleAmp * Math.cos(c * ISLAND.colFreq + ISLAND.colPhase);
      const land = nx * nx + ny * ny <= ISLAND.threshold + wobble;
      grid.push(
        land
          ? { state: "grass", cropId: null, growth: 0, watered: false }
          : { state: "water", cropId: null, growth: 0, watered: false },
      );
    }
  }
  return grid;
}

export function newGame(): GameState {
  return {
    version: SAVE_VERSION,
    day: 1,
    coins: STARTING_COINS,
    rows: ROWS,
    cols: COLS,
    grid: islandGrid(ROWS, COLS),
    player: { row: Math.floor(ROWS / 2), col: Math.floor(COLS / 2), facing: "down" },
    seeds: { ...STARTING_SEEDS },
    produce: { ...NO_PRODUCE },
    selected: null,
  };
}

export function idx(state: GameState, row: number, col: number): number {
  return row * state.cols + col;
}

function inBounds(state: GameState, row: number, col: number): boolean {
  return row >= 0 && row < state.rows && col >= 0 && col < state.cols;
}

export function isLand(state: GameState, row: number, col: number): boolean {
  return inBounds(state, row, col) && state.grid[idx(state, row, col)].state !== "water";
}

export function facingIndex(state: GameState): number {
  const [dr, dc] = DELTA[state.player.facing];
  const r = state.player.row + dr;
  const c = state.player.col + dc;
  return inBounds(state, r, c) ? idx(state, r, c) : -1;
}

export function hotbar(state: GameState): SlotRef[] {
  const slots: SlotRef[] = [
    { kind: "tool", tool: "hoe" },
    { kind: "tool", tool: "can" },
  ];
  for (const crop of CROP_ORDER) {
    if (state.seeds[crop] > 0) slots.push({ kind: "seed", crop });
  }
  return slots;
}

export function sameSlot(a: SlotRef, b: SlotRef): boolean {
  if (a.kind !== b.kind) return false;
  return a.kind === "tool" ? a.tool === (b as typeof a).tool : a.crop === (b as typeof a).crop;
}

export function save(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage unavailable (private mode / quota); game stays playable
  }
}

export function load(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return newGame();
    const parsed = JSON.parse(raw) as GameState;
    if (parsed.version !== SAVE_VERSION || !Array.isArray(parsed.grid) || !parsed.player) {
      return newGame();
    }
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

export function move(state: GameState, dir: Facing): void {
  state.player.facing = dir;
  const [dr, dc] = DELTA[dir];
  const r = state.player.row + dr;
  const c = state.player.col + dc;
  if (isLand(state, r, c)) {
    state.player.row = r;
    state.player.col = c;
  }
}

export function faceTowards(state: GameState, row: number, col: number): void {
  const dr = row - state.player.row;
  const dc = col - state.player.col;
  if (Math.abs(dr) >= Math.abs(dc)) {
    if (dr !== 0) state.player.facing = dr < 0 ? "up" : "down";
  } else {
    state.player.facing = dc < 0 ? "left" : "right";
  }
}

// 4-connected BFS over land. Returns cells to step onto (start-exclusive,
// destination-inclusive), [] if already there, or null if sea / unreachable.
export function computePath(state: GameState, sr: number, sc: number, dr: number, dc: number): Cell[] | null {
  if (!isLand(state, dr, dc)) return null;
  if (sr === dr && sc === dc) return [];
  const w = state.cols;
  const h = state.rows;
  const start = sr * w + sc;
  const goal = dr * w + dc;
  const prev = new Int32Array(w * h).fill(-1);
  prev[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === goal) break;
    const r = Math.floor(cur / w);
    const c = cur % w;
    for (const [ddr, ddc] of NEIGHBORS) {
      const nr = r + ddr;
      const nc = c + ddc;
      if (!isLand(state, nr, nc)) continue;
      const ni = nr * w + nc;
      if (prev[ni] !== -1) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  if (prev[goal] === -1) return null;
  const path: Cell[] = [];
  for (let cur = goal; cur !== start; cur = prev[cur]) {
    path.push({ row: Math.floor(cur / w), col: cur % w });
  }
  path.reverse();
  return path;
}

// Reachable land neighbour of (row,col) with the shortest path from (fromR,fromC) —
// where the farmer stands to work that tile.
export function pathToWork(
  state: GameState,
  fromR: number,
  fromC: number,
  row: number,
  col: number,
): { path: Cell[]; stand: Cell } | null {
  let best: { path: Cell[]; stand: Cell } | null = null;
  for (const [dr, dc] of NEIGHBORS) {
    const r = row + dr;
    const c = col + dc;
    if (!isLand(state, r, c)) continue;
    const path = computePath(state, fromR, fromC, r, c);
    if (path && (best === null || path.length < best.path.length)) {
      best = { path, stand: { row: r, col: c } };
    }
  }
  return best;
}

// Use the equipped item on the faced tile. A ripe crop is harvested regardless
// of what's held, so walking up and acting always collects.
export function interact(state: GameState): string {
  const i = facingIndex(state);
  if (i < 0) return COPY.faceTileFirst;
  const tile = state.grid[i];

  if (tile.state === "planted" && tile.cropId) {
    const crop = CROPS[tile.cropId];
    if (tile.growth >= crop.growDays) {
      state.produce[tile.cropId]++;
      const name = crop.name;
      tile.state = "tilled";
      tile.cropId = null;
      tile.growth = 0;
      tile.watered = false;
      return COPY.harvested(name);
    }
  }

  const sel = state.selected;
  if (!sel) return COPY.equipFirst;
  if (sel.kind === "tool") {
    if (sel.tool === "hoe") {
      if (tile.state !== "grass") return COPY.alreadyTilled;
      tile.state = "tilled";
      return COPY.tilled;
    }
    if (tile.state !== "planted") return COPY.nothingToWater;
    if (tile.watered) return COPY.alreadyWatered;
    tile.watered = true;
    return COPY.watered;
  }

  if (tile.state !== "tilled") return COPY.plantOnTilled;
  const crop = sel.crop;
  if (state.seeds[crop] <= 0) return COPY.outOfSeeds(CROPS[crop].name);
  state.seeds[crop]--;
  tile.state = "planted";
  tile.cropId = crop;
  tile.growth = 0;
  tile.watered = false;
  return COPY.planted(CROPS[crop].name);
}

// What the equipped item would do to a tile, with the reason it can't (if any).
// Shared by the click feedback and the timed-action machinery.
export function inspectTarget(state: GameState, tile: Tile): { kind: ActionKind | null; reason: string } {
  if (tile.state === "water") return { kind: null, reason: COPY.sea };
  if (tile.state === "planted" && tile.cropId && tile.growth >= CROPS[tile.cropId].growDays) {
    return { kind: "harvest", reason: "" };
  }
  const sel = state.selected;
  if (!sel) return { kind: null, reason: COPY.equipFirst };
  if (sel.kind === "tool") {
    if (sel.tool === "hoe") {
      return tile.state === "grass"
        ? { kind: "till", reason: "" }
        : { kind: null, reason: COPY.alreadyTilled };
    }
    if (tile.state !== "planted") return { kind: null, reason: COPY.nothingToWater };
    if (tile.watered) return { kind: null, reason: COPY.alreadyWatered };
    return { kind: "water", reason: "" };
  }
  if (tile.state !== "tilled") return { kind: null, reason: COPY.plantOnTilled };
  if (state.seeds[sel.crop] <= 0) return { kind: null, reason: COPY.outOfSeeds(CROPS[sel.crop].name) };
  return { kind: "plant", reason: "" };
}

export function buySeed(state: GameState, crop: CropId): string {
  const def = CROPS[crop];
  if (state.coins < def.seedCost) return COPY.needCoins(def.seedCost, def.name);
  state.coins -= def.seedCost;
  state.seeds[crop]++;
  return COPY.bought(def.name);
}

export function sellProduce(state: GameState, crop: CropId): string {
  const n = state.produce[crop];
  if (n <= 0) return COPY.noneToSell(CROPS[crop].name);
  const earned = n * CROPS[crop].sellPrice;
  state.coins += earned;
  state.produce[crop] = 0;
  return COPY.sold(n, CROPS[crop].name, earned);
}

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
  return COPY.day(state.day, grown);
}
