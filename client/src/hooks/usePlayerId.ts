import type { PlayerId } from "../adapter/types";
import { PLAYER_ID } from "../constants/game";
import { useGameStore } from "../stores/gameStore";
import { useMultiplayerStore } from "../stores/multiplayerStore";
import { resolveLocalSeat, consentAnswerIssued, schemaOpportunityIssued, priorityIssued, canActForWaitingState } from "./playerIdCore";
export * from "./playerIdCore";

/** React hook: the seat this client occupies. Solo modes are seat 0 by
 *  construction; every mode that takes its seat off a wire reads the assignment
 *  the server, P2P host, or draft pod delivered. */
export function usePlayerId(): PlayerId {
  const gameMode = useGameStore((s) => s.gameMode);
  const activePlayerId = useMultiplayerStore((s) => s.activePlayerId);

  return resolveLocalSeat(gameMode, activePlayerId, PLAYER_ID);
}

export function usePerspectivePlayerId(): PlayerId {
  const playerId = usePlayerId();
  const gameState = useGameStore((s) => s.gameState);
  if (!gameState) return playerId;
  return gameState.turn_decision_controller === playerId ? gameState.active_player : playerId;
}

export function useCanActForWaitingState(): boolean {
  const gameMode = useGameStore((s) => s.gameMode);
  const isSpectator = useMultiplayerStore((s) => s.isSpectator);
  const playerId = usePlayerId();
  const gameState = useGameStore((s) => s.gameState);
  const waitingFor = useGameStore((s) => s.waitingFor);
  const answerIssued = useGameStore((s) => consentAnswerIssued(s.waitingFor, s.legalActions));
  const arrangementIssued = useGameStore((s) =>
    schemaOpportunityIssued(s.viewerInteraction, "libraryTopArrangement"),
  );

  const priorityAnswer = useGameStore((s) => priorityIssued(s.viewerInteraction, s.waitingFor));

  return canActForWaitingState(
    gameMode,
    isSpectator,
    playerId,
    gameState,
    waitingFor,
    answerIssued,
    arrangementIssued,
    priorityAnswer,
  );
}
