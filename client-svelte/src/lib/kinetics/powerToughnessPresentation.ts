import { presentPowerToughnessChanged } from '../../../../client/src/animation/choreography/powerToughnessChanged';
import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
import { useGameStore } from '../../../../client/src/stores/gameStoreCore';
import { preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';

/**
 * Present only the original P/T choreography. The shared Director retains its
 * clock; this partial presenter does not attach as a full overlay, which would
 * make unrelated damage landings wait for presenters not yet ported.
 */
export function mountPowerToughnessPresentation(): () => void {
  let lifetime = new AbortController();
  const cancel = () => { lifetime.abort(); lifetime = new AbortController(); };
  const present = (state: ReturnType<typeof useAnimationStore.getState>) => {
    const step = state.activeStep;
    if (!step) return;
    const preferences = preferencesStore.getState();
    const context = {
      presentationLifetime: lifetime.signal,
      stepEffects: step.effects,
      owningStepMs: step.duration,
      pace: state.pace ?? preferences.animationSpeedMultiplier,
      reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      vfxQuality: preferences.vfxQuality,
    };
    for (const effect of step.effects) presentPowerToughnessChanged(effect, context);
  };
  const stopAnimation = useAnimationStore.subscribe((next, previous) => {
    if (next.presentationCancellationGeneration !== previous.presentationCancellationGeneration || next.abandonedSnapshotSeq !== previous.abandonedSnapshotSeq) cancel();
    if (next.activeGeneration !== previous.activeGeneration) present(next);
  });
  const stopGame = useGameStore.subscribe((next, previous) => {
    if (next.pendingUndoId !== previous.pendingUndoId || next.rewindCount !== previous.rewindCount || next.gameSessionGeneration !== previous.gameSessionGeneration) cancel();
  });
  present(useAnimationStore.getState());
  return () => { stopAnimation(); stopGame(); lifetime.abort(); };
}
