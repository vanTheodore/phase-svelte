/** Random-deck selection sentinel (port of `constants/storage.ts` slice). */

/** Literal sentinel for "any deck" in deck selection. */
export const RANDOM_DECK_SELECTION = "Random" as const;

export function isRandomDeckSelection(
  deckName: string | null | undefined,
): deckName is typeof RANDOM_DECK_SELECTION {
  return deckName === RANDOM_DECK_SELECTION;
}
