import { useStore } from "zustand";
import { useMultiplayerStore as core } from "./multiplayerStoreCore";
export * from "./multiplayerStoreCore";
type State = ReturnType<typeof core.getState>;
function useBound(): State;
function useBound<T>(selector: (state: State) => T): T;
function useBound<T>(selector?: (state: State) => T): State | T {
  return useStore(core, (state): State | T => selector ? selector(state) : state);
}
export const useMultiplayerStore = Object.assign(useBound, core);
