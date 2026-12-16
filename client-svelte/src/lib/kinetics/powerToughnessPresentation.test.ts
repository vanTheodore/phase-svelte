import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const store = (initial: any) => {
    let state = initial;
    const listeners = new Set<(next: any, previous: any) => void>();
    return {
      getState: () => state,
      subscribe: (listener: (next: any, previous: any) => void) => { listeners.add(listener); return () => listeners.delete(listener); },
      update: (patch: any) => { const previous = state; state = { ...state, ...patch }; listeners.forEach(listener => listener(state, previous)); },
      size: () => listeners.size,
    };
  };
  return {
    animation: store({ activeStep: null, activeGeneration: 0, presentationCancellationGeneration: 0, abandonedSnapshotSeq: 0, pace: 0.5 }),
    game: store({ pendingUndoId: null, rewindCount: 0, gameSessionGeneration: 0 }),
    preferences: { getState: () => ({ animationSpeedMultiplier: 1, vfxQuality: 'full' }) },
    present: vi.fn(),
  };
});
vi.mock('../../../../client/src/animation/choreography/powerToughnessChanged', () => ({ presentPowerToughnessChanged: mocks.present }));
vi.mock('../../../../client/src/stores/animationStoreCore', () => ({ useAnimationStore: mocks.animation }));
vi.mock('../../../../client/src/stores/gameStoreCore', () => ({ useGameStore: mocks.game }));
vi.mock('../../../../client/src/stores/preferencesStoreCore', () => ({ preferencesStore: mocks.preferences }));
import { mountPowerToughnessPresentation } from './powerToughnessPresentation';

afterEach(() => { vi.unstubAllGlobals(); mocks.present.mockClear(); });
describe('shared P/T choreography lifecycle', () => {
  it('honours reduced motion, presents once per generation and aborts on cancellation, undo and unmount', () => {
    vi.stubGlobal('window', { matchMedia: vi.fn(() => ({ matches: true })) });
    const dispose = mountPowerToughnessPresentation();
    const effect = { event: { type: 'PowerToughnessChanged' }, duration: 150 };
    const step = { effects: [effect], duration: 150 };
    mocks.animation.update({ activeStep: step, activeGeneration: 1 });
    expect(mocks.present).toHaveBeenCalledTimes(1);
    const first = mocks.present.mock.calls[0][1];
    expect(first).toMatchObject({ stepEffects: step.effects, owningStepMs: 150, pace: 0.5, reduceMotion: true });
    expect(first.presentationLifetime.aborted).toBe(false);
    mocks.animation.update({ pace: 2 });
    expect(mocks.present).toHaveBeenCalledTimes(1);
    mocks.animation.update({ presentationCancellationGeneration: 1, activeStep: null, activeGeneration: 2 });
    expect(first.presentationLifetime.aborted).toBe(true);
    mocks.animation.update({ activeStep: step, activeGeneration: 3 });
    const second = mocks.present.mock.calls[1][1];
    mocks.game.update({ pendingUndoId: 1 });
    expect(second.presentationLifetime.aborted).toBe(true);
    mocks.animation.update({ activeStep: step, activeGeneration: 4 });
    const third = mocks.present.mock.calls[2][1];
    dispose();
    expect(third.presentationLifetime.aborted).toBe(true);
    expect(mocks.animation.size()).toBe(0);
    expect(mocks.game.size()).toBe(0);
  });
});
