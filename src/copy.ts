import { ActionKind, Crop, ToolId } from "./types.js";

// All user-facing text lives here. Plain strings for fixed copy; functions for
// anything templated with game values.
export const COPY = {
  // Status line — fixed messages.
  welcome: "Click the farmer to take control, then click a tile to walk there.",
  freshFarm: "Fresh farm — happy planting!",
  farmerWork: "Farmer ready. Click a tile to work it.",
  farmerWalk: "Farmer ready. Click a tile to walk there, or equip a tool.",
  farmerDeselected: "Farmer deselected.",
  selectFarmer: "Click the farmer first to take control.",
  handsFree: "Hands free — click a tile to walk there.",
  working: "Hold on — still working…",
  arrived: "Arrived.",

  // Why an action / move can't happen.
  faceTileFirst: "Turn toward a tile first.",
  equipFirst: "Equip a tool or seed first.",
  alreadyTilled: "This ground is already tilled.",
  nothingToWater: "Nothing planted here to water.",
  alreadyWatered: "Already watered today.",
  plantOnTilled: "Plant seeds on tilled soil.",
  sea: "That's the sea — nothing to do there.",
  seaWalk: "That's the sea — can't walk there.",
  cantReach: "Can't reach there.",
  cantReachWork: "Can't reach that tile to work it.",
  cantDoHere: "Can't do that here.",

  // Action outcomes.
  tilled: "Tilled the soil with the hoe.",
  watered: "Watered it — it'll grow overnight.",
  harvested: (crop: string) => `Harvested ${crop} — it's in your bag to sell.`,
  planted: (crop: string) => `Planted ${crop}.`,
  outOfSeeds: (crop: string) => `Out of ${crop} seeds.`,

  // Shop / bag.
  bought: (crop: string) => `Bought a ${crop} seed.`,
  needCoins: (cost: number, crop: string) => `Need ${cost} coins for a ${crop} seed.`,
  noneToSell: (crop: string) => `No ${crop} to sell.`,
  sold: (count: number, crop: string, earned: number) => `Sold ${count} ${crop} (+${earned} coins).`,
  bagEmpty: "Your bag is empty. Harvest ripe crops to fill it.",

  // Hotbar / equip.
  equipped: (label: string) => `Equipped ${label}. Click a tile to use it.`,
  seedsLabel: (crop: string) => `${crop} seeds`,

  // Day cycle.
  day: (day: number, grown: number) =>
    grown > 0 ? `Day ${day}. ${grown} crop(s) grew overnight.` : `Day ${day}. Remember to water!`,

  // In-progress action verbs.
  actionVerb: { till: "Tilling…", plant: "Planting…", water: "Watering…", harvest: "Harvesting…" } as Record<ActionKind, string>,

  // Tool names.
  tool: { hoe: "Hoe", can: "Watering Can" } as Record<ToolId, string>,

  // Tooltips.
  shopItemTitle: (c: Crop) => `${c.name}: seed ${c.seedCost}, sells ${c.sellPrice}, grows in ${c.growDays} watered days`,
  sellItemTitle: (crop: string, total: number) => `Sell all ${crop} for ${total} coins`,

  confirmReset: "Start a brand new farm? Your current progress will be lost.",

  // How-to-play menu.
  help: {
    button: "❔ How to play",
    title: "🌱 How to play",
    lead: "Grow crops on your little island, sell them for coins, and expand your farm.",
    steps: [
      { icon: "🧑‍🌾", text: "Click your farmer to take control, then click any tile to walk there." },
      { icon: "⛏️", text: "Equip the Hoe from your inventory, then click grass to till it into soil." },
      { icon: "🌱", text: "Equip a seed and click tilled soil to plant it. Buy more seeds in the Shop." },
      { icon: "🚿", text: "Equip the Watering Can and click a crop to water it." },
      { icon: "🌙", text: "Press Next Day — watered crops grow overnight. Water again until they're ripe." },
      { icon: "🧺", text: "Click a ripe crop to harvest it into your Bag, then sell it for coins." },
    ],
    tip: "Tip: with a tool equipped, hover a tile to preview the target — the farmer walks over and works it.",
    close: "Got it!",
  },
};
