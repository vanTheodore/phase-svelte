import { useStore } from "zustand";
import { appNotificationStore, type AppNotificationState } from "./appToastStoreCore";

export type { AppNotification, AppNotificationAnchor } from "./appToastStoreCore";

// Preserve the upstream bound-hook API and its imperative methods while both
// frameworks observe the same vanilla store instance.
function useNotification(): AppNotificationState;
function useNotification<T>(selector: (state: AppNotificationState) => T): T;
function useNotification<T>(selector?: (state: AppNotificationState) => T): AppNotificationState | T {
  return useStore(appNotificationStore, (state): AppNotificationState | T => selector ? selector(state) : state);
}

export const useAppNotificationStore = Object.assign(useNotification, appNotificationStore);
