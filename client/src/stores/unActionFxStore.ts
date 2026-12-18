import { useStore } from "zustand";
import { useUnActionFxStore as core } from "./unActionFxStoreCore";
export * from "./unActionFxStoreCore";
type State = ReturnType<typeof core.getState>;
function useBound(): State;
function useBound<T>(selector: (state: State) => T): T;
function useBound<T>(selector?: (state: State) => T): State | T {
  return useStore(core, (state): State | T => selector ? selector(state) : state);
}
export const useUnActionFxStore = Object.assign(useBound, core);
