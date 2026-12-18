import type { CardType, ManaCost } from "../engine/types";

/**
 * Demo card pool for the Svelte port's built-in engine.
 *
 * These are simplified vanilla creatures + basic lands — enough to exercise
 * the full turn/combat/stack loop until the real WASM engine is wired in.
 * Mana costs are flat generic; payment is auto-tapped (documented
 * simplification in engine/README.md).
 */
export interface DemoCardDef {
  name: string;
  cardTypes: CardType;
  manaValue: number;
  power?: number;
  toughness?: number;
}

const creature = (name: string, mv: number, power: number, toughness: number): DemoCardDef => ({
  name,
  cardTypes: { supertypes: [], core_types: ["Creature"], subtypes: [] },
  manaValue: mv,
  power,
  toughness,
});

const land = (name: string): DemoCardDef => ({
  name,
  // Basic lands carry their name as a subtype — the background's dominant-color
  // scan (and React's) reads `card_types.subtypes`, never the card name.
  cardTypes: { supertypes: ["Basic"], core_types: ["Land"], subtypes: [name] },
  manaValue: 0,
});

export const DEMO_CARDS: Record<string, DemoCardDef> = Object.fromEntries(
  [
    land("Forest"),
    land("Island"),
    creature("Llanowar Elves", 1, 1, 1),
    creature("Grizzly Bears", 2, 2, 2),
    creature("Hill Giant", 3, 3, 3),
    creature("Air Elemental", 4, 4, 4),
    creature("Craw Wurm", 4, 6, 4),
    creature("Serra Angel", 4, 4, 4),
    creature("Shivan Dragon", 5, 5, 5),
    creature("Leviathan", 7, 10, 10),
  ].map((d) => [d.name, d]),
);

export function manaCostFor(def: DemoCardDef): ManaCost {
  if (def.manaValue === 0) return { type: "NoCost" };
  return { type: "Cost", shards: [], generic: def.manaValue };
}

/** 40-card demo deck: 24 lands + 4× each of four creatures. */
export function demoDeck(): string[] {
  const lands = [...Array(12).fill("Forest"), ...Array(12).fill("Island")];
  const creatures = [
    ...Array(4).fill("Llanowar Elves"),
    ...Array(4).fill("Grizzly Bears"),
    ...Array(4).fill("Hill Giant"),
    ...Array(4).fill("Craw Wurm"),
  ];
  return [...lands, ...creatures];
}
