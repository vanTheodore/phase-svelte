import type { ParsedDeck } from "../../services/deckParser";
import type { DeckCopyLimit } from "../../services/engineRuntime";

/** The editor's increment gate counts the shared slots, not just the row being edited. */
export function combinedDeckCopyCounts(deck: ParsedDeck, commanders: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (name: string, n: number) => counts.set(name, (counts.get(name) ?? 0) + n);
  for (const entry of deck.main) add(entry.name, entry.count);
  for (const entry of deck.sideboard) add(entry.name, entry.count);
  for (const name of commanders) add(name, 1);
  for (const name of deck.signature_spell ?? []) add(name, 1);
  if (deck.companion) add(deck.companion, 1);
  return counts;
}

/** Missing answers leave editing open, as in the original editor; legality is checked separately. */
export function canIncrementDeckCopy(name: string, counts: ReadonlyMap<string, number>, limits: ReadonlyMap<string, DeckCopyLimit>): boolean {
  const limit = limits.get(name);
  return !limit || limit.type === "Unlimited" || (counts.get(name) ?? 0) < limit.data;
}
