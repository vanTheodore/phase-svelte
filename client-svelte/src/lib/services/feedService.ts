/**
 * Feed service (port of `services/feedService.ts` slice): fetch/validate/
 * normalize bundled feeds, auto-subscribe them on boot (`initializeFeeds`),
 * sync their decks into the saved-deck library with feed origins, and list
 * subscriptions.
 *
 * Port divergences (documented): the saved-deck library lock
 * (`withSavedDeckLibrary`) and the cloud-sync replacement generations are not
 * migrated — writes go straight to localStorage (single-tab boot is
 * equivalent), and `subscribe`/`unsubscribe`/Feed Manager land with the feed
 * management UI.
 */

import { isCommanderEntryArray, repairParsedDeck, type ParsedDeck } from "../deckParser";
import { normalizeCardName } from "../scryfall";
import {
  loadDeckOrigins,
  loadFeedSubscriptions,
  removeDeckMeta,
  removeSavedDeckData,
  saveDeckOrigins,
  saveFeedSubscriptions,
  stampDeckMeta,
  writeSavedDeckData,
  ACTIVE_DECK_KEY,
} from "./storage";
import { feedCacheStore, getCachedFeed, hydrateFeedCache, setCachedFeed } from "./feedPersistence.svelte";
import { FEED_REGISTRY } from "./feedRegistry";
import type { Feed, FeedDeck, FeedSubscription } from "./feedTypes";

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isValidFeedDeck(value: unknown): value is FeedDeck {
  if (!isObject(value)) return false;
  if (!isNonEmptyString(value.name)) return false;
  if (!Array.isArray(value.colors)) return false;
  if (!Array.isArray(value.main) || value.main.length === 0) return false;
  return value.main.every(
    (entry: unknown) =>
      isObject(entry) && typeof entry.count === "number" && isNonEmptyString(entry.name),
  );
}

export function validateFeed(data: unknown): Feed | null {
  if (!isObject(data)) return null;
  if (!isNonEmptyString(data.id)) return null;
  if (!isNonEmptyString(data.name)) return null;
  if (typeof data.version !== "number") return null;
  if (!isNonEmptyString(data.updated)) return null;
  if (!Array.isArray(data.decks)) return null;
  if (data.decks.length === 0) return null;
  if (!data.decks.every(isValidFeedDeck)) return null;
  return data as unknown as Feed;
}

/** Translation keys for client-authored feed errors. */
export const FEED_ERROR_KEYS = {
  offline: "feedManager.offlineUnavailable",
} as const;

function normalizeFeedDeckEntries(deck: FeedDeck): FeedDeck {
  return {
    ...deck,
    main: deck.main.map((entry) => ({ ...entry, name: normalizeCardName(entry.name) })),
    sideboard: deck.sideboard.map((entry) => ({ ...entry, name: normalizeCardName(entry.name) })),
    commander: isCommanderEntryArray(deck.commander)
      ? deck.commander.map((entry) =>
          typeof entry === "string"
            ? normalizeCardName(entry)
            : { ...entry, name: normalizeCardName(entry.name) },
        )
      : undefined,
    companion: deck.companion ? normalizeCardName(deck.companion) : undefined,
  };
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException("Feed initialization aborted", "AbortError");
}

async function fetchFeed(url: string, signal?: AbortSignal): Promise<Feed> {
  throwIfAborted(signal);
  const response = await fetch(url, { signal });
  throwIfAborted(signal);
  if (!response.ok) {
    throw new Error(`Failed to fetch feed: ${response.status} ${response.statusText}`);
  }
  const data: unknown = await response.json();
  throwIfAborted(signal);
  const feed = validateFeed(data);
  if (!feed) {
    throw new Error("Invalid feed format: missing required fields or malformed deck entries");
  }
  return normalizeFeed(feed);
}

/** For commander-format feeds, MTGGoldfish-style decks store `commander: null`
 *  with the convention that the deck NAME is the commander (and is included in
 *  `main`). */
function normalizeFeed(feed: Feed): Feed {
  const normalizedDecks = feed.decks.map(normalizeFeedDeckEntries);
  if (feed.format !== "commander") return { ...feed, decks: normalizedDecks };
  return {
    ...feed,
    decks: normalizedDecks.map((deck) => {
      if (!deck.main.some((entry) => entry.name === deck.name)) return deck;
      const parsed = repairParsedDeck({
        main: deck.main,
        sideboard: deck.sideboard,
        commander: deck.commander?.length ? deck.commander : [deck.name],
        companion: deck.companion,
      });
      return { ...deck, ...parsed };
    }),
  };
}

export function feedDeckToParsedDeck(deck: FeedDeck): ParsedDeck {
  const normalized = normalizeFeedDeckEntries(deck);
  return repairParsedDeck({
    main: normalized.main,
    sideboard: normalized.sideboard,
    commander: normalized.commander?.length
      ? normalized.commander
      : normalized.main.some((entry) => entry.name === normalized.name)
        ? [normalized.name]
        : undefined,
    companion: normalized.companion,
  });
}

/** Sync a feed's decks into the saved-deck library (feed is authoritative for
 *  its own origin; user decks with colliding names are never touched). */
function syncFeedDecksToStorage(feed: Feed): void {
  const origins = loadDeckOrigins();

  for (const deck of feed.decks) {
    const key = "phase-deck:" + deck.name;
    const existingOrigin = origins[deck.name];

    if (existingOrigin === feed.id) {
      writeSavedDeckData(deck.name, JSON.stringify(feedDeckToParsedDeck(deck)));
    } else if (existingOrigin) {
      continue;
    } else if (localStorage.getItem(key)) {
      continue;
    } else {
      writeSavedDeckData(deck.name, JSON.stringify(feedDeckToParsedDeck(deck)));
      stampDeckMeta(deck.name, 0);
    }
    origins[deck.name] = feed.id;
  }

  // Remove stale decks that are no longer in the feed.
  const feedDeckNames = new Set(feed.decks.map((d) => d.name));
  for (const [deckName, feedId] of Object.entries(origins)) {
    if (feedId === feed.id && !feedDeckNames.has(deckName)) {
      removeSavedDeckData(deckName);
      removeDeckMeta(deckName);
      delete origins[deckName];
      if (localStorage.getItem(ACTIVE_DECK_KEY) === deckName) {
        localStorage.removeItem(ACTIVE_DECK_KEY);
      }
    }
  }

  saveDeckOrigins(origins);
}

function recordSubscription(feed: Feed, url: string, type: FeedSubscription["type"]): void {
  const subs = loadFeedSubscriptions();
  const existing = subs.find((s) => s.sourceId === feed.id);
  if (existing) {
    existing.lastRefreshedAt = Date.now();
    existing.lastVersion = feed.version;
    existing.error = undefined;
  } else {
    subs.push({
      sourceId: feed.id,
      url,
      type,
      subscribedAt: Date.now(),
      lastRefreshedAt: Date.now(),
      lastVersion: feed.version,
    });
  }
  saveFeedSubscriptions(subs);
}

export function listSubscriptions(): FeedSubscription[] {
  return loadFeedSubscriptions();
}

export function getDeckFeedOrigin(deckName: string): string | null {
  return loadDeckOrigins()[deckName] ?? null;
}

export interface InitializeFeedsOptions {
  /** Refresh/auto-subscribe (false = offline: publish cached feeds only). */
  allowRefresh?: boolean;
  signal?: AbortSignal;
}

/** Boot bootstrap (React: `useFeedInitialization` in App.tsx): hydrate the
 *  cache, then auto-subscribe every bundled feed not yet subscribed. */
export async function initializeFeeds({
  allowRefresh = true,
  signal,
}: InitializeFeedsOptions = {}): Promise<void> {
  await hydrateFeedCache();
  throwIfAborted(signal);

  const subs = loadFeedSubscriptions();

  if (!allowRefresh) {
    for (const sub of subs) {
      const cached = getCachedFeed(sub.sourceId);
      if (!cached) continue;
      throwIfAborted(signal);
      syncFeedDecksToStorage(cached);
    }
    return;
  }

  const subscribedIds = new Set(subs.map((s) => s.sourceId));

  for (const source of FEED_REGISTRY) {
    if (source.type !== "bundled") continue;
    if (subscribedIds.has(source.id)) continue;
    try {
      const feed = await fetchFeed(source.url, signal);
      throwIfAborted(signal);
      // Use the registry ID as the canonical key — the subscription sourceId
      // always matches the cache key even if the fetched feed.id differs.
      const feedId = source.id;
      const normalizedFeed = { ...feed, id: feedId, format: source.format ?? feed.format };
      await setCachedFeed(feedId, normalizedFeed);
      syncFeedDecksToStorage(normalizedFeed);
      recordSubscription(normalizedFeed, source.url, source.type);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      console.warn(`[initializeFeeds] feed "${source.id}" failed:`, err);
    }
  }
}

/** Re-fetch every subscription (Refresh All on the Subscriptions tab). */
export async function refreshAllFeeds(): Promise<Map<string, Feed | Error>> {
  const results = new Map<string, Feed | Error>();
  for (const sub of loadFeedSubscriptions()) {
    try {
      const feed = await fetchFeed(sub.url);
      const normalizedFeed = {
        ...feed,
        id: sub.sourceId,
        format: FEED_REGISTRY.find((s) => s.id === sub.sourceId)?.format ?? feed.format,
      };
      await setCachedFeed(sub.sourceId, normalizedFeed);
      syncFeedDecksToStorage(normalizedFeed);
      recordSubscription(normalizedFeed, sub.url, sub.type);
      results.set(sub.sourceId, normalizedFeed);
    } catch (err) {
      results.set(sub.sourceId, err instanceof Error ? err : new Error(String(err)));
    }
  }
  return results;
}

/** Reactive read helper for render paths (the $state cache is the authority). */
export function feedCacheSnapshot(): Record<string, Feed> {
  return feedCacheStore.cache;
}
