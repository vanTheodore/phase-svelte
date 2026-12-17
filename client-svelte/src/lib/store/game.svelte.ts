import { DemoEngine } from "../engine/demo-engine";
import type {
  EngineAdapter,
  EngineSnapshot,
  GameAction,
  GameLogEntry,
} from "../engine/types";

/** Humanizing delay before the demo AI answers its window (React parity:
 *  AI_BASE_DELAY_MS + variance in client/src/constants/game.ts). */
const AI_MOVE_DELAY_MS = 700;

function createGameStore() {
  let adapter = $state<EngineAdapter | null>(null);
  let snapshot = $state<EngineSnapshot | null>(null);
  let log = $state<GameLogEntry[]>([]);
  let started = $state(false);
  let busy = $state(false);
  let aiPending = $state(false);
  let error = $state<string | null>(null);
  /** UI: the docked game-log drawer. */
  let logOpen = $state(false);

  let aiTimer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();

  function cancelAi() {
    if (aiTimer !== null) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    aiPending = false;
  }

  async function refresh() {
    if (!adapter) return;
    const next = await adapter.getSnapshot();
    const prev = snapshot;
    // Commit authority: never regress to an older stamp (mirrors the React
    // store's gate on EngineSnapshot.seq).
    if (!prev || next.seq >= prev.seq) {
      snapshot = next;
      log = adapter.getLog?.() ?? log;
    }
  }

  function scheduleAi() {
    cancelAi();
    if (!adapter) return;
    const snap = snapshot;
    if (!snap) return;
    const wf = snap.state.waiting_for;
    if (wf.type === "GameOver") return;

    let aiShouldMove = false;
    if (wf.type === "MulliganDecision") {
      const pending = (wf.data as { pending: { player: number }[] }).pending;
      aiShouldMove = pending.some((p) => p.player === 1);
    } else {
      const data = wf.data as { player?: number } | undefined;
      aiShouldMove = typeof data?.player === "number" && data.player !== 0;
    }
    if (!aiShouldMove) return;

    aiPending = true;
    aiTimer = setTimeout(() => {
      aiTimer = null;
      void runAi();
    }, AI_MOVE_DELAY_MS);
  }

  async function runAi() {
    if (!adapter) return;
    const engine = adapter as DemoEngine;
    const action = engine.suggestAiAction?.();
    if (!action) {
      aiPending = false;
      return;
    }
    await adapter.submitAction(action, 1);
    await refresh();
    scheduleAi();
  }

  /** Queue a human action; the chain keeps submits strictly ordered. */
  function dispatch(action: GameAction) {
    if (!adapter || busy) return;
    busy = true;
    cancelAi();
    chain = chain
      .then(async () => {
        if (!adapter) return;
        await adapter.submitAction(action, 0);
        await refresh();
      })
      .catch((e: unknown) => {
        error = e instanceof Error ? e.message : String(e);
      })
      .finally(() => {
        busy = false;
        scheduleAi();
      });
  }

  return {
    get started() {
      return started;
    },
    get snapshot() {
      return snapshot;
    },
    get log() {
      return log;
    },
    get busy() {
      return busy;
    },
    get aiPending() {
      return aiPending;
    },
    get error() {
      return error;
    },
    get logOpen() {
      return logOpen;
    },

    toggleLog() {
      logOpen = !logOpen;
    },

    async start() {
      cancelAi();
      error = null;
      adapter?.dispose();
      const engine = new DemoEngine();
      await engine.initialize();
      await engine.initializeGame();
      adapter = engine;
      snapshot = null;
      log = [];
      started = true;
      await refresh();
      scheduleAi();
    },

    reset() {
      cancelAi();
      adapter?.dispose();
      adapter = null;
      snapshot = null;
      log = [];
      started = false;
      error = null;
    },

    dispatch,
  };
}

/** App-wide game store (Svelte 5 runes). */
export const game = createGameStore();
