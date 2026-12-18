import type { GameObject, ManaColor, ObjectId, PlayerId } from "../engine/types";

/**
 * Verbatim port of `client/src/viewmodel/dominantColor.ts` — drives the
 * `auto-wubrg` board background (which arena art the table paints).
 */

const LAND_SUBTYPE_TO_COLOR: Record<string, ManaColor> = {
  Plains: "White",
  Island: "Blue",
  Swamp: "Black",
  Mountain: "Red",
  Forest: "Green",
};

const SHARD_TO_COLOR: Record<string, ManaColor> = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
};

/** Rust-variant shard name → Scryfall symbol (costLabel.ts's map). */
const SHARD_ABBREVIATION: Record<string, string> = {
  White: "W", Blue: "U", Black: "B", Red: "R", Green: "G",
  Colorless: "C", Snow: "S", X: "X", TwoOrMoreColorSource: "Z",
  WhiteBlue: "W/U", WhiteBlack: "W/B", BlueBlack: "U/B", BlueRed: "U/R",
  BlackRed: "B/R", BlackGreen: "B/G", RedWhite: "R/W", RedGreen: "R/G",
  GreenWhite: "G/W", GreenBlue: "G/U",
  TwoWhite: "2/W", TwoBlue: "2/U", TwoBlack: "2/B", TwoRed: "2/R", TwoGreen: "2/G",
  ColorlessWhite: "C/W", ColorlessBlue: "C/U", ColorlessBlack: "C/B",
  ColorlessRed: "C/R", ColorlessGreen: "C/G",
  PhyrexianWhite: "W/P", PhyrexianBlue: "U/P", PhyrexianBlack: "B/P",
  PhyrexianRed: "R/P", PhyrexianGreen: "G/P",
  PhyrexianWhiteBlue: "W/U/P", PhyrexianWhiteBlack: "W/B/P",
  PhyrexianBlueBlack: "U/B/P", PhyrexianBlueRed: "U/R/P",
  PhyrexianBlackRed: "B/R/P", PhyrexianBlackGreen: "B/G/P",
  PhyrexianRedWhite: "R/W/P", PhyrexianRedGreen: "R/G/P",
  PhyrexianGreenWhite: "G/W/P", PhyrexianGreenBlue: "G/U/P",
};

function countColors(
  ids: ObjectId[],
  objects: Record<string, GameObject>,
  playerId: PlayerId,
  colorCounts: Map<ManaColor, number>,
): void {
  for (const id of ids) {
    const obj = objects[String(id)];
    if (!obj || obj.owner !== playerId) continue;

    const isLand = obj.card_types.core_types.includes("Land");

    if (isLand) {
      // Lands are colorless — infer color from subtypes (Plains, Island, etc.)
      for (const subtype of obj.card_types.subtypes) {
        const color = LAND_SUBTYPE_TO_COLOR[subtype];
        if (color) colorCounts.set(color, (colorCounts.get(color) ?? 0) + 1);
      }
    } else if (obj.mana_cost.type === "Cost") {
      // Non-land permanents: count colored mana shards
      for (const shard of obj.mana_cost.shards) {
        const symbol = SHARD_ABBREVIATION[shard] ?? shard;
        // Handle hybrid shards like "W/U" — count both halves.
        for (const part of symbol.split("/")) {
          const color = SHARD_TO_COLOR[part];
          if (color) colorCounts.set(color, (colorCounts.get(color) ?? 0) + 1);
        }
      }
    }
  }
}

function resolveMax(colorCounts: Map<ManaColor, number>): ManaColor | null {
  if (colorCounts.size === 0) return null;

  let maxColor: ManaColor | null = null;
  let maxCount = 0;

  for (const [color, count] of colorCounts) {
    if (count > maxCount) {
      maxCount = count;
      maxColor = color;
    }
  }

  return maxColor;
}

/** Determine dominant color from the full deck (library + hand + battlefield). */
export function getDeckDominantColor(
  libraryIds: ObjectId[],
  handIds: ObjectId[],
  battlefieldIds: ObjectId[],
  objects: Record<string, GameObject>,
  playerId: PlayerId,
): ManaColor | null {
  const colorCounts = new Map<ManaColor, number>();
  countColors(libraryIds, objects, playerId, colorCounts);
  countColors(handIds, objects, playerId, colorCounts);
  countColors(battlefieldIds, objects, playerId, colorCounts);
  return resolveMax(colorCounts);
}
