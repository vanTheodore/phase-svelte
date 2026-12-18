import type { AnimationImageSnapshot } from "../../components/animation/animationImageSnapshot.ts";
import { visibleAnimationImageSnapshot } from "../../components/animation/animationImageSnapshot.ts";
import { useAnimationStore } from "../../stores/animationStoreCore.ts";
import { useGameStore } from "../../stores/gameStoreCore.ts";

export function visiblePreEventSnapshot(objectId: number): AnimationImageSnapshot | null {
  return visibleAnimationImageSnapshot(
    useGameStore.getState().gameState?.objects[objectId],
  );
}

export function visiblePostEventSnapshot(objectId: number): AnimationImageSnapshot | null {
  return visibleAnimationImageSnapshot(
    useAnimationStore.getState().animationNewState?.objects[objectId],
  );
}
