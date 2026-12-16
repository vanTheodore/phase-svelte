import type { PlayerId } from "../adapter/types.ts";
import { useAnimationStore } from "../stores/animationStore.ts";
import { useGameStore } from "../stores/gameStore.ts";
import { displayedLifeReadout, type LifeReadout } from "./displayedLifeCore.ts";
export * from "./displayedLifeCore.ts";

/**
 * The life readout to render for a player right now.
 *
 * The committed snapshot remains the authority: a finite readout only substitutes an
 * engine-reported total from a hit that has already landed on screen but whose snapshot has not
 * been committed yet, which is the whole animation window of a multi-hit combat. Every life
 * readout goes through here so they all tick on the same beat.
 */
export function useDisplayedLife(playerId: PlayerId): LifeReadout {
  const gameState = useGameStore((state) => state.gameState);
  const displayedLife = useAnimationStore((state) => state.displayedLife);
  const engineCommitEpoch = useGameStore((state) => state.engineCommitEpoch);

  return displayedLifeReadout(gameState, playerId, displayedLife, engineCommitEpoch);
}
