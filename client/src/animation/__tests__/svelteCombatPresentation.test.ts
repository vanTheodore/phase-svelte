import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountCombatPresentation } from "../../../../client-svelte/src/lib/kinetics/combatPresentation";
import { director } from "../director";
import { useAnimationStore } from "../../stores/animationStoreCore";
import { useGameStore } from "../../stores/gameStoreCore";
import { preferencesStore } from "../../stores/preferencesStoreCore";
import { buildGameState } from "../../test/factories/gameStateFactory";
import { applyScreenShake } from "../../components/animation/ScreenShake";
import type { AnimationStep } from "../types";

const step: AnimationStep = {
  duration: 600,
  effects: [
    { event: { type: "DamageDealt", data: { source_id: 10, target: { Player: 1 }, amount: 1, is_combat: true } }, duration: 600 },
    { event: { type: "LifeChanged", data: { player_id: 1, amount: -1, new_total: { total: 19 } } }, duration: 600, sourceEventOrder: 1 },
  ],
};

describe("Svelte combat presenter", () => {
  let unmount: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as CanvasRenderingContext2D);
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(() => ({ cancel: vi.fn() }) as unknown as Animation);
    preferencesStore.setState({ animationSpeedMultiplier: 1, vfxQuality: "full" });
    useAnimationStore.getState().clearQueue();
    useGameStore.setState({ gameState: buildGameState(), engineCommitEpoch: 8 });
    unmount = mountCombatPresentation();
  });
  afterEach(() => {
    unmount(); director.abandon(); useAnimationStore.getState().clearQueue();
    document.body.replaceChildren(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers();
  });

  it("lands the engine total on the reduced-motion impact, not before", async () => {
    useAnimationStore.getState().enqueueSteps([step], 1);
    expect(useAnimationStore.getState().displayedLife).toBeNull();
    await vi.advanceTimersByTimeAsync(50);
    expect(useAnimationStore.getState().displayedLife).toBeNull();
    await vi.advanceTimersByTimeAsync(550);
    expect(useAnimationStore.getState().displayedLife?.totals.get(1)?.total).toBe(19);
    expect(document.querySelector('[data-combat-float]')?.textContent).toBe('-1');
  });

  it("cancels a pending impact on undo and removes the canvas on unmount", async () => {
    useAnimationStore.getState().enqueueSteps([step], 1);
    useGameStore.setState({ rewindCount: useGameStore.getState().rewindCount + 1 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(useAnimationStore.getState().displayedLife).toBeNull();
    expect(document.querySelector('[data-combat-float]')).toBeNull();
    unmount();
    expect(document.querySelector('[data-combat-particles]')).toBeNull();
    unmount = () => {};
  });
});

describe("screen shake cleanup", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("restores the prior transform on cancellation without clobbering later work", () => {
    let callback: FrameRequestCallback = () => {};
    vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => { callback = next; return 1; });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(performance, "now").mockReturnValue(0);
    const node = document.createElement("div"); node.style.transform = "scale(2)";
    const stop = applyScreenShake(node, "light", 1);
    callback(20); expect(node.style.transform).toContain("translate");
    stop(); expect(node.style.transform).toBe("scale(2)");
    node.style.transform = "rotate(5deg)"; stop();
    expect(node.style.transform).toBe("rotate(5deg)");
  });
});
