/**
 * Saved-deck readers shared by the setup select and the deck library (port of
 * `components/menu/deckHelpers.ts`). Feed-derived identities resolve through
 * the feed cache; deck records read from the saved-deck library.
 */

import { isCommanderBracket, type CommanderBracket } from "../bracket";
import { commanderNames, representativeDeckVisual, type DeckVisualIdentity } from "../deckParser";
import {
  ACTIVE_DECK_KEY,
  STORAGE_KEY_PREFIX,
  loadSavedDeck,
  isRandomDeckSelection,
} from "./storage";
import { getDeckFeedOrigin } from "./feedService";
import { getCachedFeed } from "./feedPersistence.svelte";

export { ACTIVE_DECK_KEY };

/** The active deck remembered from the last session (localStorage). */
export function loadActiveDeckName(): string | null {
  try {
    return localStorage.getItem(ACTIVE_DECK_KEY);
  } catch {
    return null;
  }
}

export function saveActiveDeckName(name: string): void {
  try {
    localStorage.setItem(ACTIVE_DECK_KEY, name);
  } catch {
    /* storage unavailable — the selection lives for this session only */
  }
}

/** Bracket sidecar of a saved deck; null when absent/untagged/missing. */
export function loadSavedDeckBracket(deckName: string): CommanderBracket | null {
  if (isRandomDeckSelection(deckName)) return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + deckName);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { bracket?: unknown };
    return isCommanderBracket(parsed.bracket) ? parsed.bracket : null;
  } catch {
    return null;
  }
}

/** Color-identity pips for the deck preview; null when the deck is unknown. */
export function getDeckColorIdentityPips(colors: string[] | null): string[] | null {
  if (colors === null) return null;
  return colors.length > 0 ? colors : ["C"];
}

/** Feed-deck colors resolve from the cached feed (React deckHelpers, verbatim). */
export function getDeckColorIdentity(deckName: string): string[] | null {
  const feedId = getDeckFeedOrigin(deckName);
  if (feedId) {
    const feed = getCachedFeed(feedId);
    const feedDeck = feed?.decks.find((d) => d.name === deckName);
    if (feedDeck) return feedDeck.colors;
  }
  return null;
}

/** Card count of a saved deck; 0 when it does not exist. */
export function getDeckCardCount(deckName: string): number {
  const deck = loadSavedDeck(deckName);
  if (!deck) return 0;
  const mainCount = deck.main.reduce((sum, entry) => sum + entry.count, 0);
  const commanders = commanderNames(deck.commander);
  const representedInMain = commanders.filter((name) =>
    deck.main.some((entry) => entry.name.toLowerCase() === name.toLowerCase()),
  ).length;
  return mainCount + (commanders.length - representedInMain);
}

/** Representative card art identity for the deck preview; null when unknown. */
export function getRepresentativeDeckVisual(deckName: string): DeckVisualIdentity | null {
  const deck = loadSavedDeck(deckName);
  if (!deck) return null;
  return representativeDeckVisual(deck);
}

/** Bundled decks are exactly those with a feed origin (React deckHelpers). */
export function isBundledDeck(deckName: string): boolean {
  return getDeckFeedOrigin(deckName) !== null;
}
