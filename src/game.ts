// View + controller: builds the UI, renders state, and dispatches user input.
// All gameplay rules live in state.ts — this file only reflects and mutates.

import { CropId, GameState, Tool } from "./types.js";
import { CROPS, CROP_ORDER, growthEmoji } from "./crops.js";
import { applyTool, buySeed, load, nextDay, reset, save } from "./state.js";

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el;
};

const TOOLS: { id: Tool; label: string; icon: string; hint: string }[] = [
  { id: "till", label: "Till", icon: "🪏", hint: "Turn grass into soil" },
  { id: "plant", label: "Plant", icon: "🌱", hint: "Sow the selected seed on soil" },
  { id: "water", label: "Water", icon: "💧", hint: "Water a crop so it grows overnight" },
  { id: "harvest", label: "Harvest", icon: "🧺", hint: "Collect ready crops for coins" },
  { id: "clear", label: "Clear", icon: "🧹", hint: "Reset a plot back to grass" },
];

let state: GameState = load();

const boardEl = $<HTMLDivElement>("#board");
const toolbarEl = $<HTMLDivElement>("#toolbar");
const seedRowEl = $<HTMLDivElement>("#seed-row");
const shopEl = $<HTMLDivElement>("#shop");
const statusEl = $<HTMLDivElement>("#status");
const dayEl = $<HTMLSpanElement>("#day");
const coinsEl = $<HTMLSpanElement>("#coins");

function setStatus(msg: string): void {
  statusEl.textContent = msg;
}

function commit(msg?: string): void {
  if (msg) setStatus(msg);
  save(state);
  render();
}

// ── Static structure (built once) ───────────────────────────────────────────

function buildToolbar(): void {
  toolbarEl.replaceChildren();
  for (const tool of TOOLS) {
    const btn = document.createElement("button");
    btn.className = "tool";
    btn.dataset.tool = tool.id;
    btn.title = tool.hint;
    btn.innerHTML = `<span class="tool-icon">${tool.icon}</span><span>${tool.label}</span>`;
    btn.addEventListener("click", () => {
      state.selectedTool = tool.id;
      commit(tool.hint + ".");
    });
    toolbarEl.appendChild(btn);
  }
}

function buildShop(): void {
  shopEl.replaceChildren();
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const btn = document.createElement("button");
    btn.className = "shop-item";
    btn.dataset.crop = id;
    btn.innerHTML =
      `<span class="shop-emoji">${crop.emoji}</span>` +
      `<span class="shop-name">${crop.name}</span>` +
      `<span class="shop-price">🪙 ${crop.seedCost}</span>`;
    btn.title = `${crop.name}: sells for ${crop.sellPrice}, grows in ${crop.growDays} watered days`;
    btn.addEventListener("click", () => commit(buySeed(state, id)));
    shopEl.appendChild(btn);
  }
}

function buildBoard(): void {
  boardEl.replaceChildren();
  boardEl.style.setProperty("--cols", String(state.cols));
  for (let i = 0; i < state.grid.length; i++) {
    const cell = document.createElement("button");
    cell.className = "cell";
    cell.dataset.i = String(i);
    cell.addEventListener("click", () => commit(applyTool(state, i)));
    boardEl.appendChild(cell);
  }
}

// ── Per-state rendering ───────────────────────────────────────────────────────

function renderBoard(): void {
  const cells = boardEl.children;
  for (let i = 0; i < state.grid.length; i++) {
    const tile = state.grid[i];
    const cell = cells[i] as HTMLButtonElement;
    cell.className = "cell cell-" + tile.state;
    let face = "";
    let ready = false;
    if (tile.state === "planted" && tile.cropId) {
      const crop = CROPS[tile.cropId];
      face = growthEmoji(crop, tile.growth);
      ready = tile.growth >= crop.growDays;
    }
    cell.classList.toggle("watered", tile.watered);
    cell.classList.toggle("ready", ready);
    cell.textContent = face;
  }
}

function renderSeedRow(): void {
  seedRowEl.replaceChildren();
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const owned = state.seeds[id];
    const btn = document.createElement("button");
    btn.className = "seed" + (state.selectedSeed === id ? " selected" : "");
    btn.dataset.crop = id;
    btn.innerHTML = `<span>${crop.emoji}</span><span class="seed-count">×${owned}</span>`;
    btn.title = `Select ${crop.name} seed (you own ${owned})`;
    btn.addEventListener("click", () => {
      state.selectedSeed = id as CropId;
      state.selectedTool = "plant";
      commit(`Planting ${crop.name}.`);
    });
    seedRowEl.appendChild(btn);
  }
}

function render(): void {
  dayEl.textContent = String(state.day);
  coinsEl.textContent = String(state.coins);

  for (const btn of toolbarEl.querySelectorAll<HTMLButtonElement>(".tool")) {
    btn.classList.toggle("selected", btn.dataset.tool === state.selectedTool);
  }
  for (const btn of shopEl.querySelectorAll<HTMLButtonElement>(".shop-item")) {
    const crop = CROPS[btn.dataset.crop as CropId];
    btn.classList.toggle("disabled", state.coins < crop.seedCost);
  }

  renderSeedRow();
  renderBoard();
}

// ── Boot ──────────────────────────────────────────────────────────────────────

function init(): void {
  buildToolbar();
  buildShop();
  buildBoard();

  $<HTMLButtonElement>("#nextDay").addEventListener("click", () => commit(nextDay(state)));
  $<HTMLButtonElement>("#resetGame").addEventListener("click", () => {
    if (confirm("Start a brand new farm? Your current progress will be lost.")) {
      state = reset();
      commit("Fresh farm — happy planting!");
    }
  });

  render();
  setStatus("Welcome! Till some soil, then plant your wheat seeds.");
}

init();
