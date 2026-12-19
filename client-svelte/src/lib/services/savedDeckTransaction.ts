/**
 * Saved-deck transactions (port of `services/savedDeckTransaction.ts` touch
 * surface). The deck subsystem is not migrated: there is no deck record to
 * touch, so the setup page's "last played" bump is a no-op — the same result
 * React's guard `isRandomDeckSelection` path takes for the Random selection.
 */
export async function touchDeckPlayed(_deckName: string): Promise<void> {
  /* no deck storage yet — nothing to stamp */
}
