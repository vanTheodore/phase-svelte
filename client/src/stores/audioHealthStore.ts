import { useStore } from "zustand";
import { audioHealthStore as core } from "./audioHealthStoreCore";
export * from "./audioHealthStoreCore";
type State = ReturnType<typeof core.getState>;
function useBound(): State;
function useBound<T>(selector: (state: State) => T): T;
function useBound<T>(selector?: (state: State) => T): State | T {
  return useStore(core, (state): State | T => selector ? selector(state) : state);
}
export const useAudioHealthStore = Object.assign(useBound, core);
