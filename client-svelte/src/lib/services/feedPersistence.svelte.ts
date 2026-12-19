/**
 * Feed cache (port of `services/feedPersistence.ts`): the in-memory cache is
 * the render source of truth; IndexedDB ("phase-feed-cache") is the durable
 * mirror. React keeps this cache in zustand + `idb-keyval`; the port uses a
 * Svelte `$state` singleton and a minimal IDB wrapper with the same database
 * and store names (cache data is interchangeable with the React client).
 */

import type { Feed } from "./feedTypes";

export interface FeedCacheState {
  cache: Record<string, Feed>;
  hydrated: boolean;
}

class FeedCacheStore {
  cache = $state<Record<string, Feed>>({});
  hydrated = $state(false);
}

export const feedCacheStore = new FeedCacheStore();

// ── Minimal idb-keyval equivalent (same DB/store names as React) ─────────

const DB_NAME = "phase-feed-cache";
const STORE_NAME = "phase-feed-cache";

function openFeedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbSet(key: string, value: Feed): Promise<void> {
  const db = await openFeedDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function idbDel(key: string): Promise<void> {
  const db = await openFeedDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function idbEntries(): Promise<Array<[string, Feed]>> {
  const db = await openFeedDb();
  const rows = await new Promise<Array<[string, Feed]>>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).openCursor();
    const out: Array<[string, Feed]> = [];
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        out.push([String(cursor.key), cursor.value as Feed]);
        cursor.continue();
      } else {
        resolve(out);
      }
    };
    request.onerror = () => reject(request.error);
  });
  db.close();
  return rows;
}

// ── Sync access (for non-render callers) ────────────────────────────────

export function getCachedFeed(feedId: string): Feed | null {
  return feedCacheStore.cache[feedId] ?? null;
}

export async function setCachedFeed(feedId: string, feed: Feed): Promise<void> {
  feedCacheStore.cache[feedId] = feed;
  try {
    await idbSet(feedId, feed);
  } catch (err) {
    console.warn(`[setCachedFeed] IDB write failed for "${feedId}":`, err);
  }
}

export function removeCachedFeed(feedId: string): void {
  if (!(feedId in feedCacheStore.cache)) return;
  const next = { ...feedCacheStore.cache };
  delete next[feedId];
  feedCacheStore.cache = next;
  void idbDel(feedId).catch((err) => {
    console.warn(`[removeCachedFeed] IDB delete failed for "${feedId}":`, err);
  });
}

// ── Hydration + legacy migration ────────────────────────────────────────

const LEGACY_FEED_CACHE_PREFIX = "phase-feed:";

let hydrationPromise: Promise<void> | undefined;

async function migrateLegacyFeedCache(): Promise<Record<string, Feed>> {
  const collected: Record<string, Feed> = {};
  const legacyKeys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(LEGACY_FEED_CACHE_PREFIX)) legacyKeys.push(key);
  }
  for (const key of legacyKeys) {
    const raw = localStorage.getItem(key);
    if (raw) {
      try {
        collected[key.slice(LEGACY_FEED_CACHE_PREFIX.length)] = JSON.parse(raw) as Feed;
      } catch {
        /* skip malformed legacy entry */
      }
    }
    localStorage.removeItem(key);
  }
  for (const [id, feed] of Object.entries(collected)) {
    try {
      await idbSet(id, feed);
    } catch (err) {
      console.warn(`[migrateLegacyFeedCache] IDB write failed for "${id}":`, err);
    }
  }
  return collected;
}

export async function hydrateFeedCache(): Promise<void> {
  if (feedCacheStore.hydrated) return;
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    let fromIdb: Record<string, Feed> = {};
    try {
      fromIdb = Object.fromEntries(await idbEntries());
    } catch (err) {
      console.warn("[hydrateFeedCache] IDB read failed:", err);
    }
    const fromLegacy = await migrateLegacyFeedCache();
    const durable = { ...fromIdb, ...fromLegacy };
    // Local writes that raced hydration win over the durable snapshot.
    const cache: Record<string, Feed> = { ...durable, ...feedCacheStore.cache };
    feedCacheStore.cache = cache;
    feedCacheStore.hydrated = true;
  })();

  return hydrationPromise;
}
