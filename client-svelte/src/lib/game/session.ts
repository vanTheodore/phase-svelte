import { WasmAdapter } from '../../../../client/src/adapter/wasm-adapter';
import type { FormatConfig, GameAction, LoopDetectionMode } from '../../../../client/src/adapter/types';
import { createGameLoopController, type GameLoopController } from '../../../../client/src/game/controllers/gameLoopController';
import { dispatchActionWithOutcome } from '../../../../client/src/game/dispatch';
import { clearPromptOverlayState } from '../../../../client/src/game/sessionCleanup';
import { detectAndParseDeck, expandParsedDeck, type ParsedDeck } from '../../../../client/src/services/deckParser';
import { retireLocalInstallation, useGameStore, type LocalGameSetup } from '../../../../client/src/stores/gameStoreCore';
import { toReadable } from '../zustand-readable';
import type { AIDifficulty } from '../../../../client/src/constants/ai';

// This adapter observes the original store; it does not create a second game authority.
export const game = toReadable(useGameStore);

export class GameSession {
  private readonly setup: LocalGameSetup = {};
  private readonly adapter: WasmAdapter;
  private controller: GameLoopController | undefined;
  private closed = false;

  constructor(seed: number) {
    this.adapter = new WasmAdapter({ seed });
  }

  async start(playerText: string | ParsedDeck, opponentText: string | ParsedDeck, options?: { format: FormatConfig; difficulty: AIDifficulty; loopDetection: LoopDetectionMode; firstPlayer?: number }): Promise<void> {
    if (this.closed) throw new Error('This session is closed.');
    const player = expandParsedDeck(typeof playerText === 'string' ? detectAndParseDeck(playerText) : playerText);
    const opponent = expandParsedDeck(typeof opponentText === 'string' ? detectAndParseDeck(opponentText) : opponentText);
    if (!player.main_deck.length || !opponent.main_deck.length) throw new Error('Both decks must contain cards.');
    const difficulty = options?.difficulty ?? 'Medium';
    useGameStore.getState().setGameMode('ai');
    useGameStore.getState().setEngineMode('wasm');
    const result = await useGameStore.getState().initGame(
      'phase-svelte-first-contact', this.adapter,
      { player, opponent, ai_decks: [], ai_difficulties: [difficulty] },
      options?.format, 2, { match_type: 'Bo1', loop_detection: options?.loopDetection ?? { type: 'Off' } }, options ? options.firstPlayer : 0, 'best-effort', this.setup
    );
    if (this.closed || result !== 'installed') return;
    this.controller = createGameLoopController({ mode: 'ai', difficulty, playerCount: 2 });
    this.controller.start();
  }

  async act(action: GameAction): Promise<void> {
    if (this.closed) return;
    const outcome = await dispatchActionWithOutcome(action, 0);
    if (outcome.status === 'refused') throw outcome.error;
    if (outcome.status === 'superseded') throw new Error(`Action was superseded: ${outcome.cause}`);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.controller?.dispose();
    retireLocalInstallation(this.setup);
    if (useGameStore.getState().adapter === this.adapter) {
      clearPromptOverlayState();
      useGameStore.getState().reset();
    } else {
      this.adapter.dispose();
    }
  }
}
