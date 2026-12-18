import { DemoEngine } from "../engine/demo-engine";
import type {
  EngineAdapter,
  EngineSnapshot,
  GameAction,
  GameLogEntry,
  PersistedGameState,
  Phase,
  PhaseStop,
  PhaseStopScope,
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
  /** UI: object id under the cursor, driving the side card preview. */
  let inspectedId = $state<number | null>(null);
  /** UI: What's New modal (shell-owned, as in AppShell.tsx). */
  let whatsNewOpen = $state(false);
  let inspectClearTimer: ReturnType<typeof setTimeout> | null = null;

  // ---- Changelog ("What's New"), mirroring services/changelog.ts ----
  interface ChangelogEntry {
    id: number;
    date: string;
    title: string;
    tags: string[];
    body: string;
    discordUrl?: string;
  }

  const LAST_SEEN_KEY = "phase-changelog-last-seen";
  let changelogLatestId = $state<number | null>(null);
  let changelogLastSeenId = $state<number | null>(readLastSeen());
  let changelogEntries = $state<ChangelogEntry[]>([]);
  let changelogLoading = $state(false);
  let changelogFailed = $state(false);
  let changelogFetched = $state(false);
  const hasChangelogUnread = $derived(
    changelogLatestId != null &&
      changelogLastSeenId != null &&
      changelogLatestId > changelogLastSeenId,
  );

  function readLastSeen(): number | null {
    try {
      const raw = localStorage.getItem(LAST_SEEN_KEY);
      if (raw == null) return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    } catch {
      return null;
    }
  }

  function writeLastSeen(id: number) {
    changelogLastSeenId = id;
    try {
      localStorage.setItem(LAST_SEEN_KEY, String(id));
    } catch {
      /* private mode — the dot simply stays until the next visit */
    }
  }

  /** Tiny meta pointer fetched on app load; seeds first-run users silently. */
  async function loadChangelogMeta() {
    try {
      const res = await fetch("/changelog-meta.json");
      if (!res.ok) return;
      const data = (await res.json()) as { latestId?: number };
      if (typeof data.latestId !== "number") return;
      changelogLatestId = data.latestId;
      if (changelogLastSeenId == null) writeLastSeen(data.latestId);
    } catch {
      /* offline — no dot, never an error surfaced to the user */
    }
  }

  /** Full entry list, lazy on modal open; advances the watermark only on success. */
  async function loadChangelogEntries() {
    if (changelogFetched || changelogLoading) return;
    changelogLoading = true;
    changelogFailed = false;
    try {
      const res = await fetch("/changelog.json");
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { entries?: ChangelogEntry[] };
      changelogEntries = data.entries ?? [];
      changelogFetched = true;
      const newest = changelogEntries[0]?.id;
      if (newest != null && (changelogLastSeenId == null || newest > changelogLastSeenId)) {
        writeLastSeen(newest);
      }
    } catch {
      changelogFailed = true;
    } finally {
      changelogLoading = false;
    }
  }

  function openChangelog() {
    whatsNewOpen = true;
    void loadChangelogEntries();
  }

  let aiTimer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();

  // ---- Phase stops (auto-pass preferences; React preferencesStore) ----
  const PHASE_STOPS_KEY = "phase-phase-stops";

  function readPhaseStops(): PhaseStop[] {
    try {
      const raw = localStorage.getItem(PHASE_STOPS_KEY);
      if (raw == null) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (s): s is PhaseStop =>
          typeof s === "object" &&
          s !== null &&
          typeof (s as PhaseStop).phase === "string" &&
          ["AllTurns", "OwnTurn", "OpponentsTurns"].includes((s as PhaseStop).scope),
      );
    } catch {
      return [];
    }
  }

  let phaseStops = $state<PhaseStop[]>(readPhaseStops());

  function persistPhaseStops(stops: PhaseStop[]) {
    phaseStops = stops;
    try {
      localStorage.setItem(PHASE_STOPS_KEY, JSON.stringify(stops));
    } catch {
      /* private mode — stops live for the session only */
    }
    // Sync to the engine (React: useGameplayPreferencesSync → SetPhaseStops).
    // The demo engine accepts and ignores it; the real engine arms auto-pass.
    void adapter
      ?.submitAction({ type: "SetPhaseStops", data: { stops } }, 0)
      .catch(() => {});
  }

  /** off → AllTurns → OwnTurn → OpponentsTurns → off (usePhaseStopCycle). */
  function cyclePhaseStop(phase: Phase) {
    const stop = phaseStops.find((s) => s.phase === phase);
    if (stop === undefined) {
      persistPhaseStops([...phaseStops, { phase, scope: "AllTurns" }]);
      return;
    }
    const next: PhaseStopScope | null =
      stop.scope === "AllTurns"
        ? "OwnTurn"
        : stop.scope === "OwnTurn"
          ? "OpponentsTurns"
          : null; // OpponentsTurns → off
    persistPhaseStops(
      next === null
        ? phaseStops.filter((s) => s.phase !== phase)
        : phaseStops.map((s) => (s.phase === phase ? { phase, scope: next } : s)),
    );
  }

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
    // The legal-action catalog lives in $state, so dispatched actions can be
    // Svelte proxies — and the engine state must stay structuredClone-able
    // (getSnapshot clones it; proxies throw DataCloneError). JSON round-trip
    // strips the proxy layer; GameActions are JSON-safe by construction.
    const plain = JSON.parse(JSON.stringify(action)) as GameAction;
    chain = chain
      .then(async () => {
        if (!adapter) return;
        await adapter.submitAction(plain, 0);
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
    get inspectedId() {
      return inspectedId;
    },
    get whatsNewOpen() {
      return whatsNewOpen;
    },
    get hasChangelogUnread() {
      return hasChangelogUnread;
    },
    get changelogEntries() {
      return changelogEntries;
    },
    get changelogLoading() {
      return changelogLoading;
    },
    get changelogFailed() {
      return changelogFailed;
    },
    get phaseStops() {
      return phaseStops;
    },
    cyclePhaseStop,

    toggleLog() {
      logOpen = !logOpen;
    },

    toggleWhatsNew() {
      whatsNewOpen = !whatsNewOpen;
      if (whatsNewOpen) void loadChangelogEntries();
    },

    openChangelog,
    loadChangelogMeta,
    loadChangelogEntries,

    /** Pointer entered a card (immediate, so scrubbing stays responsive). */
    inspect(id: number) {
      if (inspectClearTimer !== null) {
        clearTimeout(inspectClearTimer);
        inspectClearTimer = null;
      }
      inspectedId = id;
    },

    /** Pointer left a card — debounced so card-to-card moves don't flicker. */
    uninspect() {
      if (inspectClearTimer !== null) clearTimeout(inspectClearTimer);
      inspectClearTimer = setTimeout(() => {
        inspectedId = null;
        inspectClearTimer = null;
      }, 90);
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
      // Seed the engine with this session's standing phase stops.
      if (phaseStops.length > 0) persistPhaseStops(phaseStops);
      scheduleAi();
    },

    /** Admit an external snapshot from Load Game State: hydrate a fresh
     *  DemoEngine around the imported GameState and enter the game view
     *  (React parity: adapter.restoreState + navigate to /game/:id). */
    async loadExternalState(persisted: PersistedGameState) {
      cancelAi();
      error = null;
      adapter?.dispose();
      const engine = new DemoEngine();
      await engine.initialize();
      await engine.restoreState(persisted, "external");
      adapter = engine;
      snapshot = null;
      log = [];
      started = true;
      inspectedId = null;
      whatsNewOpen = false;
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
      inspectedId = null;
      whatsNewOpen = false;
    },

    dispatch,
  };
}

/** App-wide game store (Svelte 5 runes). */
export const game = createGameStore();
