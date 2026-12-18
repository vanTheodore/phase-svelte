import { useStore } from "zustand";
import { useGameSleeveImage as core } from "./gameSleevesCore";
export * from "./gameSleevesCore";
type State = ReturnType<typeof core.getState>;
function useBound(): State;
function useBound<T>(selector: (state: State) => T): T;
function useBound<T>(selector?: (state: State) => T): State | T {
  return useStore(core, (state): State | T => selector ? selector(state) : state);
}
export const useGameSleeveImage = Object.assign(useBound, core);
