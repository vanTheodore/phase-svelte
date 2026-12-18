import { useStore } from "zustand";
import { useAnimationStore as core } from "./animationStoreCore";
export * from "./animationStoreCore";
type State = ReturnType<typeof core.getState>;
function useBound(): State;
function useBound<T>(selector: (state: State) => T): T;
function useBound<T>(selector?: (state: State) => T): State | T {
  return useStore(core, (state): State | T => selector ? selector(state) : state);
}
export const useAnimationStore = Object.assign(useBound, core);
