/**
 * Native-engine availability (port of `services/nativeEngine.ts`). The Svelte
 * port runs the DemoEngine only, so a fresh AI session always takes the
 * non-native route — React's `canAttemptNativeEngine(false)` path.
 */
export function canAttemptNativeEngine(_nativeEngineEnabled: boolean): boolean {
  return false;
}
