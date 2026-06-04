import { ActionKind, Cell, CropId, Facing, GameState, SlotRef, ToolId } from "./types.js";
import { CROPS, CROP_ORDER, growthEmoji } from "./crops.js";
import { COPY } from "./copy.js";
import {
  buySeed,
  computePath,
  faceTowards,
  hotbar,
  inspectTarget,
  isLand,
  interact,
  load,
  move,
  nextDay,
  pathToWork,
  reset,
  sameSlot,
  save,
  sellProduce,
} from "./state.js";

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el;
};

const TOOL_ICON: Record<ToolId, string> = { hoe: "⛏️", can: "🚿" };

const FACE_ARROW: Record<Facing, string> = { up: "▲", down: "▼", left: "◀", right: "▶" };
const ACTION_TOOL: Record<ActionKind, string> = { till: "⛏️", water: "🚿", harvest: "🧺", plant: "🌱" };
const STEP_MS = 150;
const ACTION_MS: Record<ActionKind, number> = { till: 850, plant: 650, water: 650, harvest: 850 };
const DENIED_FLASH_MS = 900;
const HELP_SEEN_KEY = "farm-concept:helpSeen";

const FARMER_EMOJI = "🧑‍🌾";

// CSS custom properties read by the stylesheet.
const VAR_COLS = "--cols";
const VAR_ASPECT = "--aspect";
const VAR_ACT_DUR = "--act-dur";

let state: GameState = load();
let characterSelected = false;
let playerSprite!: HTMLDivElement;
let spx = 0;
let spy = 0;

let path: Cell[] = [];
let pendingTarget: Cell | null = null;
let moving = false;
let rafId: number | null = null;
let segStart = { x: 0, y: 0 };
let segEnd: { x: number; y: number } | null = null;
let headingTile: Cell | null = null;
let segT0 = 0;

let acting: { row: number; col: number; kind: ActionKind } | null = null;
let actionTimer: number | null = null;

const boardEl = $<HTMLDivElement>("#board");
const hotbarEl = $<HTMLDivElement>("#hotbar");
const shopEl = $<HTMLDivElement>("#shop");
const sellEl = $<HTMLDivElement>("#sell");
const statusEl = $<HTMLDivElement>("#status");
const dayEl = $<HTMLSpanElement>("#day");
const coinsEl = $<HTMLSpanElement>("#coins");
const helpEl = $<HTMLDivElement>("#help");

function setStatus(msg: string): void {
  statusEl.textContent = msg;
}

function commit(msg?: string): void {
  if (msg) setStatus(msg);
  save(state);
  render();
}

function buildBoard(): void {
  boardEl.replaceChildren();
  boardEl.style.setProperty(VAR_COLS, String(state.cols));
  boardEl.style.setProperty(VAR_ASPECT, String(state.cols / state.rows));
  for (let i = 0; i < state.grid.length; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.i = String(i);
    cell.addEventListener("click", () => onCellClick(i));
    boardEl.appendChild(cell);
  }
  playerSprite = document.createElement("div");
  playerSprite.className = "player-sprite";
  boardEl.appendChild(playerSprite);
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
    btn.title = COPY.shopItemTitle(crop);
    btn.addEventListener("click", () => commit(buySeed(state, id)));
    shopEl.appendChild(btn);
  }
}

function buildHelp(): void {
  $<HTMLButtonElement>("#helpBtn").textContent = COPY.help.button;
  $<HTMLHeadingElement>("#help-title").textContent = COPY.help.title;
  $<HTMLParagraphElement>("#help-lead").textContent = COPY.help.lead;
  $<HTMLParagraphElement>("#help-tip").textContent = COPY.help.tip;
  $<HTMLButtonElement>("#helpGot").textContent = COPY.help.close;
  const steps = $<HTMLOListElement>("#help-steps");
  steps.replaceChildren();
  for (const step of COPY.help.steps) {
    const li = document.createElement("li");
    li.innerHTML = `<span class="step-icon">${step.icon}</span><span>${step.text}</span>`;
    steps.appendChild(li);
  }
}

function openHelp(): void {
  helpEl.classList.remove("hidden");
}

function closeHelp(): void {
  helpEl.classList.add("hidden");
}

function tileCenter(row: number, col: number): { x: number; y: number } {
  const cell = boardEl.children[row * state.cols + col] as HTMLElement;
  return { x: cell.offsetLeft + cell.offsetWidth / 2, y: cell.offsetTop + cell.offsetHeight / 2 };
}

function placeSprite(): void {
  playerSprite.style.transform = `translate(${spx}px, ${spy}px) translate(-50%, -50%)`;
}

function stopWalk(): void {
  path = [];
  pendingTarget = null;
  headingTile = null;
  segEnd = null;
  moving = false;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

// Where a reroute should plan from: the tile we're mid-step toward, else the
// player's current tile — so rerouting never teleports.
function fromCell(): Cell {
  return headingTile ?? { row: state.player.row, col: state.player.col };
}

function walkAlong(newPath: Cell[], target: Cell | null): void {
  path = newPath;
  pendingTarget = target;
  renderBoard();
  if (!moving) {
    moving = true;
    segEnd = null;
    rafId = requestAnimationFrame(frame);
  }
}

function frame(ts: number): void {
  if (!moving) {
    rafId = null;
    return;
  }

  if (segEnd === null) {
    if (path.length === 0) {
      const target = pendingTarget;
      stopWalk();
      if (target) {
        faceTowards(state, target.row, target.col);
        const targetI = target.row * state.cols + target.col;
        const verdict = inspectTarget(state, state.grid[targetI]);
        if (verdict.kind) {
          startAction(target, verdict.kind);
        } else {
          commit(verdict.reason || COPY.cantDoHere);
          flashDenied(targetI);
        }
      } else {
        commit(COPY.arrived);
      }
      return;
    }
    const next = path.shift() as Cell;
    faceTowards(state, next.row, next.col);
    headingTile = next;
    segStart = { x: spx, y: spy };
    segEnd = tileCenter(next.row, next.col);
    segT0 = ts;
    renderBoard();
    renderSprite();
  }

  const t = Math.min(1, (ts - segT0) / STEP_MS);
  spx = segStart.x + (segEnd.x - segStart.x) * t;
  spy = segStart.y + (segEnd.y - segStart.y) * t;
  placeSprite();

  if (t >= 1 && headingTile) {
    state.player.row = headingTile.row;
    state.player.col = headingTile.col;
    headingTile = null;
    segEnd = null;
  }
  rafId = requestAnimationFrame(frame);
}

function startAction(target: { row: number; col: number }, kind: ActionKind): void {
  acting = { row: target.row, col: target.col, kind };
  setStatus(COPY.actionVerb[kind]);
  render();
  actionTimer = window.setTimeout(finishAction, ACTION_MS[kind]);
}

function finishAction(): void {
  actionTimer = null;
  const msg = interact(state);
  acting = null;
  commit(msg);
}

function flashDenied(i: number): void {
  const cell = boardEl.children[i] as HTMLElement;
  cell.classList.add("denied");
  window.setTimeout(() => cell.classList.remove("denied"), DENIED_FLASH_MS);
}

function onCellClick(i: number): void {
  if (acting !== null) {
    setStatus(COPY.working);
    return;
  }

  const playerI = state.player.row * state.cols + state.player.col;

  if (i === playerI) {
    characterSelected = !characterSelected;
    if (!characterSelected) stopWalk();
    commit(
      characterSelected
        ? state.selected
          ? COPY.farmerWork
          : COPY.farmerWalk
        : COPY.farmerDeselected,
    );
    return;
  }

  if (!characterSelected) {
    setStatus(COPY.selectFarmer);
    return;
  }

  const r = Math.floor(i / state.cols);
  const c = i % state.cols;
  const from = fromCell();

  if (!state.selected) {
    const p = computePath(state, from.row, from.col, r, c);
    if (!p) {
      setStatus(state.grid[i].state === "water" ? COPY.seaWalk : COPY.cantReach);
      return;
    }
    walkAlong(p, null);
    return;
  }

  const route = pathToWork(state, from.row, from.col, r, c);
  if (!route) {
    setStatus(COPY.cantReachWork);
    return;
  }
  walkAlong(route.path, { row: r, col: c });
}

function selectSlot(slot: SlotRef): void {
  if (state.selected && sameSlot(slot, state.selected)) {
    state.selected = null;
    commit(COPY.handsFree);
    return;
  }
  state.selected = slot;
  const label = slot.kind === "tool" ? COPY.tool[slot.tool] : COPY.seedsLabel(CROPS[slot.crop].name);
  commit(COPY.equipped(label));
}

function handleKey(e: KeyboardEvent): void {
  if (!helpEl.classList.contains("hidden")) {
    if (e.key === "Escape") closeHelp();
    return;
  }
  if (acting !== null) return;
  const k = e.key.toLowerCase();
  const dirs: Record<string, Facing> = {
    arrowup: "up", w: "up",
    arrowdown: "down", s: "down",
    arrowleft: "left", a: "left",
    arrowright: "right", d: "right",
  };
  if (k in dirs) {
    e.preventDefault();
    stopWalk();
    move(state, dirs[k]);
    commit();
    return;
  }
  if (k === " " || k === "e" || k === "enter") {
    e.preventDefault();
    stopWalk();
    commit(interact(state));
    return;
  }
  if (/^[1-9]$/.test(k)) {
    const slots = hotbar(state);
    const idx = Number(k) - 1;
    if (idx < slots.length) selectSlot(slots[idx]);
    return;
  }
}

function renderBoard(): void {
  const cells = boardEl.children;
  const playerI = state.player.row * state.cols + state.player.col;
  const goal = pendingTarget ?? (path.length ? path[path.length - 1] : null);
  const goalI = goal ? goal.row * state.cols + goal.col : -1;
  const actingI = acting ? acting.row * state.cols + acting.col : -1;
  for (let i = 0; i < state.grid.length; i++) {
    const tile = state.grid[i];
    const cell = cells[i] as HTMLDivElement;
    const r = Math.floor(i / state.cols);
    const c = i % state.cols;
    cell.className = "cell cell-" + tile.state;

    if (tile.state === "grass" && (r + c) % 2 === 1) cell.classList.add("alt");
    if (tile.state === "water") {
      const shore =
        isLand(state, r - 1, c) || isLand(state, r + 1, c) || isLand(state, r, c - 1) || isLand(state, r, c + 1);
      cell.classList.toggle("shore", shore);
    }

    let emoji = "";
    let ready = false;
    if (tile.state === "planted" && tile.cropId) {
      const crop = CROPS[tile.cropId];
      emoji = growthEmoji(crop, tile.growth);
      ready = tile.growth >= crop.growDays;
    }
    cell.classList.toggle("watered", tile.watered);
    cell.classList.toggle("ready", ready);
    cell.classList.toggle("goal", i === goalI && i !== playerI);
    cell.classList.toggle("has-player", i === playerI);

    if (acting && i === actingI) {
      cell.classList.add("working", "work-" + acting.kind);
      cell.style.setProperty(VAR_ACT_DUR, `${ACTION_MS[acting.kind]}ms`);
      cell.innerHTML =
        (emoji ? `<span class="crop-under">${emoji}</span>` : "") +
        `<span class="work-fx ${acting.kind}"></span>`;
    } else {
      cell.style.removeProperty(VAR_ACT_DUR);
      cell.textContent = emoji;
    }
  }
}

function renderSprite(): void {
  if (!playerSprite) return;
  playerSprite.dataset.facing = state.player.facing;
  playerSprite.classList.toggle("selected", characterSelected);
  playerSprite.classList.toggle("acting", acting !== null);

  let html = `<span class="avatar">${FARMER_EMOJI}</span><span class="facing">${FACE_ARROW[state.player.facing]}</span>`;
  if (acting) {
    const tool =
      acting.kind === "plant" && state.selected?.kind === "seed"
        ? CROPS[state.selected.crop].emoji
        : ACTION_TOOL[acting.kind];
    html += `<span class="tool-fx">${tool}</span>`;
    playerSprite.style.setProperty(VAR_ACT_DUR, `${ACTION_MS[acting.kind]}ms`);
  }
  playerSprite.innerHTML = html;

  if (!moving) {
    const c = tileCenter(state.player.row, state.player.col);
    spx = c.x;
    spy = c.y;
    placeSprite();
  }
}

function renderHotbar(): void {
  hotbarEl.replaceChildren();
  const slots = hotbar(state);
  slots.forEach((slot, n) => {
    const btn = document.createElement("button");
    const isSelected = state.selected !== null && sameSlot(slot, state.selected);
    btn.className = "slot" + (isSelected ? " selected" : "");
    let icon: string;
    let sub = "";
    if (slot.kind === "tool") {
      icon = TOOL_ICON[slot.tool];
      btn.title = COPY.tool[slot.tool];
    } else {
      icon = CROPS[slot.crop].emoji;
      sub = `×${state.seeds[slot.crop]}`;
      btn.title = COPY.seedsLabel(CROPS[slot.crop].name);
    }
    btn.innerHTML =
      `<span class="slot-key">${n + 1}</span>` +
      `<span class="slot-icon">${icon}</span>` +
      (sub ? `<span class="slot-count">${sub}</span>` : "");
    btn.addEventListener("click", () => selectSlot(slot));
    hotbarEl.appendChild(btn);
  });
}

function renderSell(): void {
  sellEl.replaceChildren();
  const owned = CROP_ORDER.filter((id) => state.produce[id] > 0);
  if (owned.length === 0) {
    const p = document.createElement("p");
    p.className = "sell-empty";
    p.textContent = COPY.bagEmpty;
    sellEl.appendChild(p);
    return;
  }
  for (const id of owned) {
    const crop = CROPS[id];
    const n = state.produce[id];
    const btn = document.createElement("button");
    btn.className = "sell-item";
    btn.innerHTML =
      `<span class="shop-emoji">${crop.emoji}</span>` +
      `<span class="shop-name">${crop.name} ×${n}</span>` +
      `<span class="shop-price">🪙 ${n * crop.sellPrice}</span>`;
    btn.title = COPY.sellItemTitle(crop.name, n * crop.sellPrice);
    btn.addEventListener("click", () => commit(sellProduce(state, id)));
    sellEl.appendChild(btn);
  }
}

function render(): void {
  dayEl.textContent = String(state.day);
  coinsEl.textContent = String(state.coins);

  boardEl.classList.toggle(
    "tool-mode",
    characterSelected && state.selected !== null && acting === null,
  );

  for (const btn of shopEl.querySelectorAll<HTMLButtonElement>(".shop-item")) {
    const crop = CROPS[btn.dataset.crop as CropId];
    btn.classList.toggle("disabled", state.coins < crop.seedCost);
  }

  renderHotbar();
  renderSell();
  renderBoard();
  renderSprite();
}

function wireControls(): void {
  window.addEventListener("keydown", handleKey);
  window.addEventListener("resize", () => {
    if (!moving) renderSprite();
  });

  $<HTMLButtonElement>("#nextDay").addEventListener("click", () => commit(nextDay(state)));
  $<HTMLButtonElement>("#resetGame").addEventListener("click", () => {
    if (confirm(COPY.confirmReset)) {
      state = reset();
      commit(COPY.freshFarm);
    }
  });

  $<HTMLButtonElement>("#helpBtn").addEventListener("click", openHelp);
  $<HTMLButtonElement>("#helpClose").addEventListener("click", closeHelp);
  $<HTMLButtonElement>("#helpGot").addEventListener("click", closeHelp);
  helpEl.addEventListener("click", (e) => {
    if (e.target === helpEl) closeHelp(); // click the backdrop
  });
}

function init(): void {
  buildBoard();
  buildShop();
  buildHelp();
  wireControls();
  render();
  setStatus(COPY.welcome);

  // Open the guide automatically the first time someone plays.
  try {
    if (!localStorage.getItem(HELP_SEEN_KEY)) {
      openHelp();
      localStorage.setItem(HELP_SEEN_KEY, "1");
    }
  } catch {
    // storage unavailable; the ❔ button still opens it
  }
}

init();
