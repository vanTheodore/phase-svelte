/**
 * Deck record shape + light helpers (port of `services/deckParser.ts` slice —
 * the types, commander helpers, visual identity, and `repairParsedDeck`'s
 * user-visible normalization. The full parse/normalize pipeline (file
 * imports, printing selection, supplementary sections) lands with the deck
 * builder).
 */

export interface DeckEntry {
  count: number;
  name: string;
}

export type CommanderEntry = string | Omit<DeckEntry, "count">;

export interface ParsedDeck {
  main: DeckEntry[];
  sideboard: DeckEntry[];
  commander?: CommanderEntry[];
  companion?: string;
}

export interface DeckVisualIdentity {
  name: string;
}

/** The basic lands — first non-basic card is the representative visual. */
export const BASIC_LAND_NAMES: ReadonlySet<string> = new Set([
  "Plains",
  "Island",
  "Swamp",
  "Mountain",
  "Forest",
  "Wastes",
  "Snow-Covered Plains",
  "Snow-Covered Island",
  "Snow-Covered Swamp",
  "Snow-Covered Mountain",
  "Snow-Covered Forest",
]);

export function commanderName(entry: CommanderEntry): string {
  return typeof entry === "string" ? entry : entry.name;
}

export function commanderNames(entries: CommanderEntry[] | undefined): string[] {
  return entries?.map(commanderName) ?? [];
}

export function commanderDeckEntry(entry: CommanderEntry): DeckEntry {
  return typeof entry === "string" ? { count: 1, name: entry } : { ...entry, count: 1 };
}

export function isCommanderEntryArray(value: unknown): value is CommanderEntry[] {
  return Array.isArray(value) && value.every((entry: unknown) => {
    if (typeof entry === "string") return true;
    return Boolean(
      entry && typeof entry === "object" && "name" in entry && typeof entry.name === "string",
    );
  });
}

export function representativeDeckVisual(deck: ParsedDeck): DeckVisualIdentity | null {
  const commander = deck.commander?.[0];
  if (commander) {
    return { name: commanderDeckEntry(commander).name };
  }
  const entry = deck.main.find((card) => !BASIC_LAND_NAMES.has(card.name));
  if (!entry) return null;
  return { name: entry.name };
}

/** Merge duplicate entries and drop non-positive counts (the display-relevant
 *  half of `repairParsedDeck`/`normalizeParsedDeck`). */
function normalizeEntries(entries: DeckEntry[]): DeckEntry[] {
  const merged = new Map<string, DeckEntry>();
  for (const entry of entries) {
    const existing = merged.get(entry.name);
    if (existing) existing.count += entry.count;
    else merged.set(entry.name, { ...entry });
  }
  return [...merged.values()].filter((entry) => entry.count > 0);
}

export function repairParsedDeck(deck: ParsedDeck): ParsedDeck {
  return {
    ...deck,
    main: normalizeEntries(deck.main),
    sideboard: normalizeEntries(deck.sideboard),
    commander: deck.commander?.map((entry) =>
      typeof entry === "string" ? entry : { name: entry.name },
    ),
  };
}
