import { useStore } from "zustand";
import { feedCacheStore } from "./feedPersistenceCore";
import type { Feed } from "../types/feed";
export * from "./feedPersistenceCore";
export function useCachedFeed(feedId: string): Feed | null {
  return useStore(feedCacheStore, (state) => state.cache[feedId] ?? null);
}
export function useFeedCacheSnapshot(): Record<string, Feed> {
  return useStore(feedCacheStore, (state) => state.cache);
}
export function useFeedCacheHydrated(): boolean {
  return useStore(feedCacheStore, (state) => state.hydrated);
}
