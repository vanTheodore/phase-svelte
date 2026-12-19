/**
 * Storage constants + saved-deck library readers/writers (port slice of
 * `constants/storage.ts`). The saved-deck records live in localStorage under
 * `phase-deck:<name>`; feed sync, deck tiles and the setup select all read
 * through here.
 */

import type { ParsedDeck } from "../deckParser";
import type { FeedSubscription } from "./feedTypes";

/** Literal sentinel for "any deck" in deck selection. */
export const RANDOM_DECK_SELECTION = "Random" as const;

export function isRandomDeckSelection(
  deckName: string | null | undefined,
): deckName is typeof RANDOM_DECK_SELECTION {
  return deckName === RANDOM_DECK_SELECTION;
}

export const STORAGE_KEY_PREFIX = "phase-deck:";
export const ACTIVE_DECK_KEY = "phase-active-deck";
export const DECK_METADATA_KEY = "phase-deck-metadata";
export const FEED_SUBSCRIPTIONS_KEY = "phase-feed-subscriptions";
export const FEED_DECK_ORIGINS_KEY = "phase-feed-deck-origins";
export const FEEDS_INITIALIZED_KEY = "phase-feeds-initialized";

/** Fired so mounted views re-read library state after writes. */
export const DECKS_CHANGED_EVENT = "phase-decks-changed";

export function notifyDecksChanged(): void {
  try {
    window.dispatchEvent(new Event(DECKS_CHANGED_EVENT));
  } catch {
    /* non-browser contexts */
  }
}

export function listSavedDeckNames(): string[] {
  const names: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(STORAGE_KEY_PREFIX)) {
      names.push(key.slice(STORAGE_KEY_PREFIX.length));
    }
  }
  return names.sort();
}

export function loadSavedDeck(deckName: string): ParsedDeck | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + deckName);
    if (!raw) return null;
    return JSON.parse(raw) as ParsedDeck;
  } catch {
    return null;
  }
}

export function writeSavedDeckData(deckName: string, raw: string): void {
  localStorage.setItem(STORAGE_KEY_PREFIX + deckName, raw);
  notifyDecksChanged();
}

export function removeSavedDeckData(deckName: string): void {
  localStorage.removeItem(STORAGE_KEY_PREFIX + deckName);
  notifyDecksChanged();
}

/** Map of deck name → originating feed id (bundled/remote feed decks). */
export function loadDeckOrigins(): Record<string, string> {
  try {
    const raw = localStorage.getItem(FEED_DECK_ORIGINS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveDeckOrigins(origins: Record<string, string>): void {
  localStorage.setItem(FEED_DECK_ORIGINS_KEY, JSON.stringify(origins));
  notifyDecksChanged();
}

export function loadFeedSubscriptions(): FeedSubscription[] {
  try {
    const raw = localStorage.getItem(FEED_SUBSCRIPTIONS_KEY);
    return raw ? (JSON.parse(raw) as FeedSubscription[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedSubscriptions(subs: FeedSubscription[]): void {
  localStorage.setItem(FEED_SUBSCRIPTIONS_KEY, JSON.stringify(subs));
  notifyDecksChanged();
}

/** Per-deck metadata (added-at / last-played / star / folder). */
export interface DeckMeta {
  addedAt?: number;
  lastPlayedAt?: number;
  starred?: boolean;
  folderId?: string | null;
  autosaveSlot?: string;
}

export function loadMetadataStore(): Record<string, DeckMeta> {
  try {
    const raw = localStorage.getItem(DECK_METADATA_KEY);
    return raw ? (JSON.parse(raw) as Record<string, DeckMeta>) : {};
  } catch {
    return {};
  }
}

export function getDeckMeta(deckName: string): DeckMeta | null {
  return loadMetadataStore()[deckName] ?? null;
}

export function stampDeckMeta(deckName: string, addedAt?: number): void {
  const store = loadMetadataStore();
  store[deckName] = { ...store[deckName], addedAt: addedAt ?? Date.now() };
  localStorage.setItem(DECK_METADATA_KEY, JSON.stringify(store));
}

export function removeDeckMeta(deckName: string): void {
  const store = loadMetadataStore();
  delete store[deckName];
  localStorage.setItem(DECK_METADATA_KEY, JSON.stringify(store));
}
