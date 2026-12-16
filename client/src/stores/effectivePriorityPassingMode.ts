import type { PriorityPassingMode } from "../adapter/types";
import { usePlayerId } from "../hooks/usePlayerId";
import { useGameStore } from "./gameStore";
import { usePreferencesStore } from "./preferencesStore";
export * from "./effectivePriorityPassingModeCore";

/** React form of {@link effectivePriorityPassingMode}. */
export function useEffectivePriorityPassingMode(): PriorityPassingMode {
  const playerId = usePlayerId();
  const requested = useGameStore((s) =>
    s.priorityModeRequest && s.priorityModeRequest.generation === s.gameSessionGeneration
      ? s.priorityModeRequest.mode
      : null,
  );
  const engineAutoPass = useGameStore(
    (s) => s.gameState?.priority_passing_modes?.[playerId] === "AutoPass",
  );
  const preference = usePreferencesStore((s) => s.priorityPassingMode);
  return requested ?? (engineAutoPass ? "AutoPass" : preference);
}
