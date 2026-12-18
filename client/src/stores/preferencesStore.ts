import { useStore } from "zustand";
import { preferencesStore } from "./preferencesStoreCore";

export * from "./preferencesStoreCore";

type State = ReturnType<typeof preferencesStore.getState>;

// Keep the existing bound hook and imperative/persist API, backed by the same
// store used by non-React consumers. No second hydration or storage instance.
function usePreferences(): State;
function usePreferences<T>(selector: (state: State) => T): T;
function usePreferences<T>(selector?: (state: State) => T): State | T {
  return useStore(preferencesStore, (state): State | T => selector ? selector(state) : state);
}

export const usePreferencesStore = Object.assign(usePreferences, preferencesStore);
