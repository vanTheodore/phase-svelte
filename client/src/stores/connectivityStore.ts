import { useStore } from "zustand";
import { connectivityStore, selectEffectiveOffline } from "./connectivityStoreCore";

export * from "./connectivityStoreCore";
type State = ReturnType<typeof connectivityStore.getState>;
function useConnectivity(): State;
function useConnectivity<T>(selector: (state: State) => T): T;
function useConnectivity<T>(selector?: (state: State) => T): State | T {
  return useStore(connectivityStore, (state): State | T => selector ? selector(state) : state);
}
export const useConnectivityStore = Object.assign(useConnectivity, connectivityStore);
export function useEffectiveOffline(): boolean {
  return useConnectivityStore(selectEffectiveOffline);
}
