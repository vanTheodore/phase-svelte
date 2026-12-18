import { useStore } from "zustand";
import { useLlmStore as core } from "./llmStoreCore";
export * from "./llmStoreCore";
type State = ReturnType<typeof core.getState>;
function useBound(): State;
function useBound<T>(selector: (state: State) => T): T;
function useBound<T>(selector?: (state: State) => T): State | T {
  return useStore(core, (state): State | T => selector ? selector(state) : state);
}
export const useLlmStore = Object.assign(useBound, core);
