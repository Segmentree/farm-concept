// Crop catalogue. Tuning lives here so balance changes are one place.

import { Crop, CropId } from "./types.js";

export const CROPS: Record<CropId, Crop> = {
  wheat: { id: "wheat", name: "Wheat", emoji: "🌾", seedCost: 2, sellPrice: 5, growDays: 2 },
  carrot: { id: "carrot", name: "Carrot", emoji: "🥕", seedCost: 4, sellPrice: 10, growDays: 3 },
  tomato: { id: "tomato", name: "Tomato", emoji: "🍅", seedCost: 6, sellPrice: 16, growDays: 4 },
  pumpkin: { id: "pumpkin", name: "Pumpkin", emoji: "🎃", seedCost: 10, sellPrice: 30, growDays: 5 },
};

// Stable display order for shop / seed picker.
export const CROP_ORDER: CropId[] = ["wheat", "carrot", "tomato", "pumpkin"];

// Emoji shown for a planted tile, given how far along its growth is.
export function growthEmoji(crop: Crop, growth: number): string {
  if (growth >= crop.growDays) return crop.emoji; // ready to harvest
  if (growth <= 0) return "🌱"; // just sown
  return "🌿"; // sprouting
}
