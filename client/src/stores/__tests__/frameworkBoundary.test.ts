import { describe, expect, it } from "vitest";
import { useAnimationStore } from "../animationStore";
import { useAnimationStore as animationCore } from "../animationStoreCore";
import { useUiStore } from "../uiStore";
import { useUiStore as uiCore } from "../uiStoreCore";
import { useUnActionFxStore } from "../unActionFxStore";
import { useUnActionFxStore as unCore } from "../unActionFxStoreCore";
import { useConnectivityStore } from "../connectivityStore";
import { connectivityStore } from "../connectivityStoreCore";
import { useGameSleeveImage } from "../../services/gameSleeves";
import { useGameSleeveImage as sleevesCore } from "../../services/gameSleevesCore";

import { useGameStore } from "../gameStore";
import { useGameStore as gameCore } from "../gameStoreCore";
import { useMultiplayerStore } from "../multiplayerStore";
import { useMultiplayerStore as multiplayerCore } from "../multiplayerStoreCore";
import { useLlmStore } from "../llmStore";
import { useLlmStore as llmCore } from "../llmStoreCore";

describe("framework-independent store boundaries", () => {
  it("shares one state instance and imperative subscription in both directions", () => {
    function verify<T>(wrapper: { getState(): T; setState(partial: Partial<T>): unknown }, core: { getState(): T; subscribe(listener: () => void): () => void }) {
      expect(wrapper.getState()).toBe(core.getState());
      let notifications = 0;
      const stop = core.subscribe(() => { notifications++; });
      wrapper.setState({});
      expect(notifications).toBe(1);
      expect(wrapper.getState()).toBe(core.getState());
      stop();
      wrapper.setState({});
      expect(notifications).toBe(1);
    }
    verify(useAnimationStore, animationCore);
    verify(useUiStore, uiCore);
    verify(useUnActionFxStore, unCore);
    verify(useConnectivityStore, connectivityStore);
    verify(useGameSleeveImage, sleevesCore);
    verify(useGameStore, gameCore);
    verify(useMultiplayerStore, multiplayerCore);
    verify(useLlmStore, llmCore);
  });
});
