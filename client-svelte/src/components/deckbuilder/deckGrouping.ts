/**
 * deckGrouping (port of `deck-builder/deckGrouping.ts`): main-deck section
 * classification + header accents + printing labels. `ScryfallCardLite` is the
 * card-data slice the classifiers read (type_line / color_identity) — the same
 * fields React pulls from its ScryfallCard cache.
 */

export type GroupMode = "type" | "color";

export const TYPE_GROUP_ORDER = [
  "Creatures",
  "Planeswalkers",
  "Instants",
  "Sorceries",
  "Artifacts",
  "Enchantments",
  "Battles",
  "Lands",
  "Other",
] as const;

export const COLOR_GROUP_ORDER = [
  "White",
  "Blue",
  "Black",
  "Red",
  "Green",
  "Multicolor",
  "Colorless",
  "Lands",
] as const;

export type TypeGroup = (typeof TYPE_GROUP_ORDER)[number];
export type ColorGroup = (typeof COLOR_GROUP_ORDER)[number];
/** A main-deck section, spelled as its i18n sub-path under `deckList.` / `stack.`. */
export type DeckGroup = `group.${TypeGroup}` | `colorGroup.${ColorGroup}`;

export interface ScryfallCardLite {
  type_line: string;
  color_identity: string[];
}

const COLOR_NAMES: Record<string, ColorGroup> = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
};

/** First-match precedence: land-before-creature; MDFC `"//"` type lines
 *  classify by the first matching face (React's documented behavior). */
export function classifyByType(card: ScryfallCardLite | undefined): TypeGroup {
  const typeLine = card?.type_line.toLowerCase() ?? "";
  if (typeLine.includes("land")) return "Lands";
  if (typeLine.includes("creature")) return "Creatures";
  if (typeLine.includes("planeswalker")) return "Planeswalkers";
  if (typeLine.includes("instant")) return "Instants";
  if (typeLine.includes("sorcery")) return "Sorceries";
  if (typeLine.includes("artifact")) return "Artifacts";
  if (typeLine.includes("enchantment")) return "Enchantments";
  if (typeLine.includes("battle")) return "Battles";
  return "Other";
}

export function classifyByColor(card: ScryfallCardLite | undefined): ColorGroup {
  if (!card) return "Colorless";
  if (card.type_line.toLowerCase().includes("land")) return "Lands";
  const ci = card.color_identity;
  if (ci.length === 0) return "Colorless";
  if (ci.length > 1) return "Multicolor";
  return COLOR_NAMES[ci[0]] ?? "Colorless";
}

export function groupKey(mode: GroupMode, card: ScryfallCardLite | undefined): DeckGroup {
  return mode === "type"
    ? `group.${classifyByType(card)}`
    : `colorGroup.${classifyByColor(card)}`;
}

const TYPE_GROUPS: readonly DeckGroup[] = TYPE_GROUP_ORDER.map((g) => `group.${g}` as DeckGroup);
const COLOR_GROUPS: readonly DeckGroup[] = COLOR_GROUP_ORDER.map(
  (g) => `colorGroup.${g}` as DeckGroup,
);

export function groupOrder(mode: GroupMode): readonly DeckGroup[] {
  return mode === "type" ? TYPE_GROUPS : COLOR_GROUPS;
}

export interface GroupAccent {
  bar: string;
  text: string;
}

const GROUP_ACCENTS: Record<string, GroupAccent> = {
  // Color mode (WUBRG mirror ManaCurve's colors, lightened for contrast).
  White: { bar: "bg-amber-200", text: "text-amber-200" },
  Blue: { bar: "bg-blue-500", text: "text-blue-300" },
  Black: { bar: "bg-zinc-400", text: "text-zinc-300" },
  Red: { bar: "bg-red-500", text: "text-red-300" },
  Green: { bar: "bg-green-500", text: "text-green-300" },
  Multicolor: { bar: "bg-amber-400", text: "text-amber-300" },
  Colorless: { bar: "bg-slate-400", text: "text-slate-300" },
  // Type mode.
  Creatures: { bar: "bg-emerald-500", text: "text-emerald-300" },
  Planeswalkers: { bar: "bg-fuchsia-500", text: "text-fuchsia-300" },
  Instants: { bar: "bg-sky-500", text: "text-sky-300" },
  Sorceries: { bar: "bg-indigo-500", text: "text-indigo-300" },
  Artifacts: { bar: "bg-slate-400", text: "text-slate-300" },
  Enchantments: { bar: "bg-amber-300", text: "text-amber-200" },
  Battles: { bar: "bg-orange-500", text: "text-orange-300" },
  Other: { bar: "bg-gray-500", text: "text-gray-400" },
  // Shared by both modes.
  Lands: { bar: "bg-stone-500", text: "text-stone-300" },
};

const NEUTRAL_ACCENT: GroupAccent = { bar: "bg-white/15", text: "text-slate-400" };

/** Resolve a header accent from a title sub-path ("colorGroup.White" /
 *  "group.Lands" / "sideboardGroup"). */
export function groupAccent(key: string): GroupAccent {
  const raw = key.includes(".") ? key.slice(key.lastIndexOf(".") + 1) : key;
  return GROUP_ACCENTS[raw] ?? NEUTRAL_ACCENT;
}

export function repeatedEntryNames(entries: { name: string }[]): Set<string> {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const { name } of entries) {
    if (seen.has(name)) repeated.add(name);
    seen.add(name);
  }
  return repeated;
}

/** Printing/finish suffix shown on same-name rows. Without printing metadata
 *  (feed decks, plain imports) this is undefined and the row stays bare — the
 *  same as React's rows for the same data. */
export function printingLabel(
  entry: { name: string },
  _repeatedNames: ReadonlySet<string>,
): string | undefined {
  void entry;
  return undefined;
}
