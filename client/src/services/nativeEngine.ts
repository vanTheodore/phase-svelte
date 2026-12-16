import { useSyncExternalStore } from "react";
import { getNativeEngineProvisioning, subscribeNativeEngineProvisioning } from "./nativeEngineCore";

export * from "./nativeEngineCore";
/** True while any ensureNativeEngine call is still unsettled. */
export function useNativeEngineProvisioning(): boolean {
  return useSyncExternalStore(subscribeNativeEngineProvisioning, getNativeEngineProvisioning);
}
