import { useStore } from "zustand";
import { useGameStore as core } from "./gameStoreCore";
export * from "./gameStoreCore";
type State = ReturnType<typeof core.getState>;
function useBound(): State;
function useBound<T>(selector: (state: State) => T): T;
function useBound<T>(selector?: (state: State) => T): State | T {
  return useStore(core, (state): State | T => selector ? selector(state) : state);
}
export const useGameStore = Object.assign(useBound, core);
