import { useStore } from "zustand";
import { useUiStore as core } from "./uiStoreCore";
export * from "./uiStoreCore";
type State = ReturnType<typeof core.getState>;
function useBound(): State;
function useBound<T>(selector: (state: State) => T): T;
function useBound<T>(selector?: (state: State) => T): State | T {
  return useStore(core, (state): State | T => selector ? selector(state) : state);
}
export const useUiStore = Object.assign(useBound, core);
