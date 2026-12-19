/**
 * Scryfall-facing helpers (port of `services/scryfall.ts` slice): card-name
 * normalization and the complete mana-symbol shard catalog with the
 * authoritative card-symbol SVG URLs. The glyph rendering itself lives in
 * `components/mana/ManaSymbol.svelte`.
 */

/** Strip markup-ish decorations the feeds occasionally carry in names. */
export function normalizeCardName(name: string): string {
  return name
    .replace(/\s*(?:<[^>]*>|\[[^\]]*\]|\(F\))\s*/g, " ")
    .trim();
}

const SINGLE_MANA_SYMBOL_SHARDS = [
  "W", "U", "B", "R", "G", "C", "S", "T", "Q", "E", "P", "X", "Y", "Z", "A", "∞", "½", "CHAOS",
  "H", "HW", "HR", "L", "D", "PW", "TK",
] as const;
const COMPOSITE_MANA_SYMBOL_SHARDS = [
  "W/U", "W/B", "U/B", "U/R", "B/R", "B/G", "R/W", "R/G", "G/W", "G/U",
  "2/W", "2/U", "2/B", "2/R", "2/G",
  "W/P", "U/P", "B/P", "R/P", "G/P",
  "W/U/P", "W/B/P", "U/B/P", "U/R/P", "B/R/P", "B/G/P", "R/W/P", "R/G/P", "G/W/P", "G/U/P",
  "C/W", "C/U", "C/B", "C/R", "C/G",
  "C/P",
] as const;
const FINITE_NUMERIC_MANA_SYMBOL_SHARDS: readonly string[] = [
  ...Array.from({ length: 21 }, (_, value) => String(value)),
  "100",
  "1000000",
];
const MANA_SYMBOL_SHARD_SET = new Set<string>([
  ...SINGLE_MANA_SYMBOL_SHARDS,
  ...COMPOSITE_MANA_SYMBOL_SHARDS,
  ...FINITE_NUMERIC_MANA_SYMBOL_SHARDS,
]);

/** True when `shard` has a corresponding Scryfall card-symbol SVG. */
export function isManaSymbolShard(shard: string): boolean {
  return MANA_SYMBOL_SHARD_SET.has(shard);
}

/** The URL- and asset-key-safe code for an admitted mana shard. */
export function manaSymbolCode(shard: string): string {
  return shard === "∞"
    ? "INFINITY"
    : shard === "½"
      ? "HALF"
      : shard.replace(/\//g, "");
}

/** Build the authoritative Scryfall source URL for an admitted mana shard. */
export function manaSymbolSourceUrl(shard: string): string {
  return `https://svgs.scryfall.io/card-symbols/${encodeURIComponent(manaSymbolCode(shard))}.svg`;
}
