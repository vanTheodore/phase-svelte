import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EngineAdapter, GameAction, GameState, InteractionSubmission, SubmitResult } from "../../adapter/types";
import { AdapterError, AdapterErrorCode, nextSnapshotSeq } from "../../adapter/types";
import { useAppNotificationStore } from "../../stores/appToastStore";
import { useGameStore } from "../../stores/gameStore";
import { usePreferencesStore } from "../../stores/preferencesStore";
import { buildEngineAdapterMock } from "../../test/factories/engineAdapterFactory";
import {
  buildLegalActionsResult,
  buildStackEntry,
  gameStateFactory,
} from "../../test/factories/gameStateFactory";
import { isAutomaticPassHeld } from "../automaticPassHold";
import { abandonPendingDispatches, dispatchAction, dispatchActionWithOutcome, dispatchPassTurnInteraction, subscribeDispatchBusy } from "../dispatch";
import { dispatchPassTurn } from "../passTurnRequest";

// A "Fewer stops" Pass turn over the real dispatch pipeline: the press sends the
// engine's own submission captured at the press, unchanged, and nothing else.
vi.mock("idb-keyval", () => ({
  createStore: vi.fn(() => ({})),
  del: vi.fn().mockResolvedValue(undefined),
  get: vi.fn().mockResolvedValue(undefined),
  set: vi.fn().mockResolvedValue(undefined),
}));

function offer(choice: string): InteractionSubmission {
  return {
    interactionId: "pass-turn.0.1" as InteractionSubmission["interactionId"],
    response: { type: "choose", data: { choiceId: choice } },
  } as InteractionSubmission;
}

const OFFER = offer("pass-turn.0.1.pass-turn");
const LATER = offer("pass-turn.0.2.pass-turn");
const base = gameStateFactory.withPlayers(0, 1).priority(0).onTurn(3).build();
const clicked: GameState = { ...base, derived: { ...base.derived, pass_turn_submission: OFFER } };
const legal = buildLegalActionsResult({ actions: [{ type: "PassPriority" }] });

/** A newer decision than the one pressed on, with the engine's newer offer. */
function newerBoard(change: Partial<GameState>): GameState {
  return { ...clicked, ...change, derived: { ...clicked.derived, ...change.derived, pass_turn_submission: LATER } };
}

/** The engine's refusal of a submission whose decision has moved on. */
const STALE = new AdapterError(AdapterErrorCode.STALE_ACTION, "stale interaction", false);

/**
 * An adapter whose interaction submissions wait for `release` (when held) and
 * then answer, or are refused with `refuse`, recording every submission and
 * action it is sent. Snapshots serve `after()`.
 */
function seed(
  pressed: GameState = clicked,
  { held = false, refuse, after = () => pressed }: { held?: boolean; refuse?: unknown; after?: () => GameState } = {},
) {
  let release!: () => void;
  const gate = held ? new Promise<void>((resolve) => { release = resolve; }) : Promise.resolve();
  const interactions: InteractionSubmission[] = [];
  const actions: GameAction[] = [];
  const adapter = buildEngineAdapterMock(pressed, {
    submitAction: vi.fn(async (action: GameAction) => {
      actions.push(action);
      return { events: [] };
    }) as unknown as EngineAdapter["submitAction"],
    submitInteraction: vi.fn(async (submission: InteractionSubmission): Promise<SubmitResult> => {
      interactions.push(submission);
      await gate;
      if (refuse !== undefined) throw refuse;
      return { events: [] } as unknown as SubmitResult;
    }),
    getSnapshot: vi.fn(async () => ({ state: after(), legalResult: legal, seq: nextSnapshotSeq() })),
  });
  useGameStore.setState({
    adapter, gameId: null, gameMode: "ai", gameState: pressed,
    waitingFor: pressed.waiting_for, legalActions: legal.actions,
    lastCommittedSeq: 0, pendingUndoId: null, aiSeatIds: [],
    stateHistory: [], turnCheckpoints: [], events: [], eventHistory: [], logHistory: [], nextLogSeq: 0,
  });
  return { adapter, interactions, actions, release: () => release?.() };
}

async function flush() {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

const initialMode = usePreferencesStore.getState().priorityPassingMode;
const initialSpeed = usePreferencesStore.getState().animationSpeedMultiplier;

beforeEach(() => {
  abandonPendingDispatches();
  useGameStore.getState().reset();
  useAppNotificationStore.setState({ notification: null, expiresAt: 0 });
  usePreferencesStore.setState({ priorityPassingMode: "SkipLowUseWindows", animationSpeedMultiplier: 0 });
});

afterEach(() => {
  abandonPendingDispatches();
  useGameStore.getState().reset();
  useAppNotificationStore.setState({ notification: null, expiresAt: 0 });
  usePreferencesStore.setState({ priorityPassingMode: initialMode, animationSpeedMultiplier: initialSpeed });
});

describe("dispatchPassTurn on Fewer stops", () => {
  it("sends the engine's own Pass turn submission once, with no mode write and no raw request", async () => {
    const { interactions, actions } = seed();
    await dispatchPassTurn();
    expect(interactions).toEqual([OFFER]);
    expect(actions).toEqual([]);
  });

  it("does not send an engine-issued offer as the wrong authorized actor", async () => {
    const { interactions, actions } = seed();
    await dispatchPassTurnInteraction(OFFER, 1);
    expect(interactions).toEqual([]);
    expect(actions).toEqual([]);
  });

  it("sends nothing when the engine publishes no Pass turn: no raw-request fallback", async () => {
    const { interactions, actions } = seed(base);
    await dispatchPassTurn();
    expect(interactions).toEqual([]);
    expect(actions).toEqual([]);
    expect(isAutomaticPassHeld()).toBe(false);
  });

  it("echoes the submission captured at the press, not one published later", async () => {
    const { interactions, release } = seed(clicked, { held: true });
    const sent = dispatchPassTurn();
    useGameStore.setState({ gameState: { ...clicked, derived: { ...clicked.derived, pass_turn_submission: LATER } } });
    await flush();
    release();
    await sent;
    expect(interactions).toEqual([OFFER]);
  });

  it("holds a simultaneous automatic pass while the engine-issued turn press is in flight", async () => {
    const { adapter, interactions, actions } = seed();
    useGameStore.setState({ autoPassRecommended: true });
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitInteraction!).mockImplementation(async submission => {
      interactions.push(submission); entered(); await gate; return { events: [] } as unknown as SubmitResult;
    });
    const press = dispatchPassTurn();
    await started;
    await dispatchAction({ type: "PassPriority" }, 0, { automated: true });
    expect(actions).toEqual([]);
    expect(interactions).toEqual([OFFER]);
    release(); await press;
    expect(isAutomaticPassHeld()).toBe(false);
  });

  it("holds the automatic pass from the press until the submission settles", async () => {
    const { release } = seed(clicked, { held: true });
    expect(isAutomaticPassHeld()).toBe(false);
    const sent = dispatchPassTurn();
    await flush();
    expect(isAutomaticPassHeld()).toBe(true);

    release();
    await sent;
    expect(isAutomaticPassHeld()).toBe(false);
  });

  it("releases the automatic pass when the press is abandoned before it settles", async () => {
    const { adapter, interactions } = seed();
    vi.mocked(adapter.submitInteraction!).mockImplementation(async (submission) => {
      interactions.push(submission);
      return new Promise<never>(() => {});
    });

    void dispatchPassTurn();
    await vi.waitFor(() => expect(interactions).toEqual([OFFER]));
    expect(isAutomaticPassHeld()).toBe(true);

    abandonPendingDispatches({ cause: "undo" });
    expect(isAutomaticPassHeld()).toBe(false);
  });

  it("sends nothing while an undo is taking the pressed board back", async () => {
    const { interactions, actions } = seed();
    useGameStore.setState({ pendingUndoId: 1 });
    await dispatchPassTurn();
    expect(interactions).toEqual([]);
    expect(actions).toEqual([]);
  });

  it("commits nothing when the game session is replaced while the submission is on its way", async () => {
    const { adapter, interactions, release } = seed(clicked, { held: true });
    const sent = dispatchPassTurn();
    await flush();
    expect(interactions).toEqual([OFFER]);

    useGameStore.setState({ gameSessionGeneration: useGameStore.getState().gameSessionGeneration + 1 });
    release();
    await sent;
    expect(adapter.getSnapshot).not.toHaveBeenCalled();
  });

  it("commits and sends nothing more when an undo, restore or new game abandons the press on its way", async () => {
    const { adapter, interactions, actions, release } = seed(clicked, { held: true });
    const sent = dispatchPassTurn();
    await flush();
    expect(interactions).toEqual([OFFER]);

    abandonPendingDispatches({ cause: "undo" });
    release();
    await sent;
    expect(interactions).toEqual([OFFER]);
    expect(actions).toEqual([]);
    expect(adapter.getSnapshot).not.toHaveBeenCalled();
  });

  // The press answers one decision. When the decision on screen moves on
  // before the engine admits it, the press still sends only the submission
  // captured on the old decision; the engine refuses it as stale, and the
  // client neither commits it, rebinds it to the newer offer, nor falls back
  // to a raw request. The press is fire-and-forget, so the refusal resolves it
  // rather than surfacing as an unhandled rejection.
  async function pressAcrossAChange(change: GameState) {
    const seeded = seed(clicked, { held: true, refuse: STALE });
    const sent = dispatchPassTurn();
    await flush();
    useGameStore.setState({ gameState: change, waitingFor: change.waiting_for });
    seeded.release();
    await expect(sent).resolves.toBeUndefined();
    // A stale refusal is benign: nothing is reported.
    expect(useAppNotificationStore.getState().notification).toBeNull();
    return seeded;
  }

  it("does not apply the press when the decision on screen is no longer the one pressed on", async () => {
    const change = newerBoard({ stack: [buildStackEntry({ id: 50 })] });
    const { adapter, interactions, actions } = await pressAcrossAChange(change);
    expect(interactions).toEqual([OFFER]);
    expect(actions).toEqual([]);
    expect(adapter.getSnapshot).not.toHaveBeenCalled();
    expect(useGameStore.getState().gameState).toBe(change);
    expect(isAutomaticPassHeld()).toBe(false);
  });

  // CR 117.3c: a Foretell special action, or a Two-Headed Giant teammate's pass
  // (CR 805.5b), leaves the holder, turn, phase and stack alone; only the
  // engine's window count moves.
  it("does not apply the press when the engine has opened a new window for the same seat", async () => {
    const change = newerBoard({ derived: { priority_window_identity: 7 } });
    const { adapter, interactions, actions } = await pressAcrossAChange(change);
    expect(interactions).toEqual([OFFER]);
    expect(actions).toEqual([]);
    expect(adapter.getSnapshot).not.toHaveBeenCalled();
    expect(useGameStore.getState().gameState?.derived?.priority_window_identity).toBe(7);
  });

  it("drops a queued engine offer if the engine withdraws it", async () => {
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    const changed: GameState = { ...clicked, priority_player: 1, waiting_for: { type: "Priority", data: { player: 1 } }, derived: { ...clicked.derived, pass_turn_submission: null } };
    const { adapter, interactions, actions } = seed(clicked, { after: () => changed });
    vi.mocked(adapter.submitAction).mockImplementation(async action => { actions.push(action); entered(); await gate; return { events: [] }; });
    const first = dispatchAction({ type: "SetPhaseStops", data: { stops: [] } });
    await started;
    const press = dispatchPassTurn();
    release(); await Promise.all([first, press]);
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
    expect(interactions).toEqual([]);
  });

  it("does not rebind the press to a new window that an action queued ahead of its admission opens", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const change = newerBoard({ derived: { priority_window_identity: 3 } });
    const { adapter, interactions, actions } = seed(clicked, { after: () => change });
    vi.mocked(adapter.submitAction).mockImplementation(async (action) => {
      actions.push(action);
      await gate;
      return { events: [] };
    });
    const preference = dispatchAction({ type: "SetPhaseStops", data: { stops: [] } });
    const sent = dispatchPassTurn();
    await flush();
    expect(interactions).toEqual([]);
    release();
    await preference;
    await expect(sent).resolves.toBeUndefined();

    expect(actions.map((action) => action.type)).toEqual(["SetPhaseStops"]);
    expect(interactions).toEqual([]);
    expect(useGameStore.getState().gameState?.derived?.priority_window_identity).toBe(3);
    expect(useAppNotificationStore.getState().notification).toBeNull();
    expect(isAutomaticPassHeld()).toBe(false);
  });

  it("sends no plain request when the bound submission is refused", async () => {
    const refused = new Error("refused");
    const { adapter, interactions, actions, release } = seed(clicked, { held: true, refuse: refused });
    const sent = dispatchPassTurn();
    await flush();
    release();
    await expect(sent).resolves.toBeUndefined();

    // A non-stale refusal is reported by the queued dispatch, not swallowed.
    expect(useAppNotificationStore.getState().notification).toMatchObject({ description: "refused" });
    expect(useGameStore.getState().gameState).toBe(clicked);
    expect(interactions).toEqual([OFFER]);
    expect(actions).toEqual([]);
    expect(adapter.getSnapshot).not.toHaveBeenCalled();
    expect(isAutomaticPassHeld()).toBe(false);
  });
});

describe("dispatchPassTurn on every other mode", () => {
  it.each(["Standard", "FullControl", "AutoPass"] as const)("%s sends the unchanged raw request", async (mode) => {
    // Auto-pass lives in the engine; the base mode saved under it must not decide.
    usePreferencesStore.setState({
      priorityPassingMode: mode === "AutoPass" ? "SkipLowUseWindows" : mode,
    });
    const { interactions, actions } = seed(
      mode === "AutoPass" ? { ...clicked, priority_passing_modes: { 0: mode } } : clicked,
    );
    await dispatchPassTurn();
    expect(actions).toEqual([{ type: "SetAutoPass", data: { mode: { type: "UntilTurnBoundary", until: "EndOfCurrentTurn" } } }]);
    expect(interactions).toEqual([]);
  });
});


describe("Pass turn at declaration prompts", () => {
  it.each(["DeclareAttackers", "DeclareBlockers"] as const)("preserves the engine-issued offer at %s", async kind => {
    const state = { ...clicked, waiting_for: { type: kind, data: { player: 0 } } } as unknown as GameState;
    const { interactions } = seed(state);
    await dispatchPassTurn();
    expect(interactions).toEqual([OFFER]);
  });
  it.each(["DeclareAttackers", "DeclareBlockers"] as const)("keeps the queued raw request for the same %s offer", async kind => {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const state = { ...clicked, waiting_for: { type: kind, data: { player: 0 } } } as unknown as GameState;
    const { adapter, actions } = seed(state);
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => { actions.push(action); if (action.type === "SetPhaseStops") { entered(); await gate; } return { events: [] }; });
    const first = dispatchAction({ type: "SetPhaseStops", data: { stops: [] } });
    await started;
    const press = dispatchPassTurn();
    release(); await Promise.all([first, press]);
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops", "SetAutoPass"]);
  });
  it.each(["DeclareAttackers", "DeclareBlockers"] as const)("preserves a raw Pass turn at %s", async kind => {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const state = { ...clicked, waiting_for: { type: kind, data: { player: 0 } } } as unknown as GameState;
    const { actions } = seed(state);
    await dispatchPassTurn();
    expect(actions.map(action => action.type)).toEqual(["SetAutoPass"]);
  });
});

describe("queued actor preference session identity", () => {
  it.each([
    { type: "SetPriorityYield", data: { op: { type: "ClearAll" } } },
    { type: "SetTriggerOrderTemplate", data: { op: { type: "ClearAll" } } },
  ] as GameAction[])("does not send an old $type clear into a replacement legacy session", async clear => {
    const { adapter, actions } = seed(clicked);
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => {
      actions.push(action);
      if (action.type === "SetPhaseStops") { entered(); await gate; }
      return { events: [] };
    });
    const first = dispatchActionWithOutcome({ type: "SetPhaseStops", data: { stops: [] } }, 0);
    await started;
    const queued = dispatchActionWithOutcome(clear, 0);
    const oldGeneration = useGameStore.getState().gameSessionGeneration;
    useGameStore.setState({ gameSessionGeneration: oldGeneration + 1, gameState: clicked, waitingFor: clicked.waiting_for });
    release();
    await first;
    await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
  });
});

describe("queued hand reorder game identity", () => {
  it("does not reorder the next game even if its hand IDs coincide", async () => {
    const firstBoard: GameState = { ...clicked, game_number: 1,
      players: clicked.players.map(player => player.id === 0 ? { ...player, hand: [41, 42, 43] } : player),
    };
    const nextBoard: GameState = { ...firstBoard, game_number: 2 };
    const order = [...firstBoard.players[0].hand].reverse();
    expect(order).toEqual([43, 42, 41]);
    let published = firstBoard;
    const { adapter, actions } = seed(firstBoard, { after: () => published });
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => {
      actions.push(action);
      if (action.type === "SetPhaseStops") { entered(); await gate; }
      return { events: [] };
    });
    const first = dispatchActionWithOutcome({ type: "SetPhaseStops", data: { stops: [] } }, 0);
    await started;
    const queued = dispatchActionWithOutcome({ type: "ReorderHand", data: { order } }, 0);
    published = nextBoard;
    release();
    await first;
    await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
  });
});

describe("queued yield Add game identity", () => {
  it.each(["ThisObject", "AllCopies"] as const)("does not target matching IDs in the next game of the same session (%s)", async scope => {
    const stack = [buildStackEntry({ id: 41, source_id: 7, kind: {
      type: "TriggeredAbility", data: { source_id: 7, ability: { targets: [] } },
    } })];
    const firstBoard: GameState = { ...clicked, game_number: 1, stack };
    const nextBoard: GameState = { ...clicked, game_number: 2, stack };
    let published = firstBoard;
    const { adapter, actions } = seed(firstBoard, { after: () => published });
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => {
      actions.push(action);
      if (action.type === "SetPhaseStops") { entered(); await gate; }
      return { events: [] };
    });
    const first = dispatchActionWithOutcome({ type: "SetPhaseStops", data: { stops: [] } }, 0);
    await started;
    const queued = dispatchActionWithOutcome({ type: "SetPriorityYield", data: { op: {
      type: "Add", data: { source_id: 7, scope },
    } } }, 0);
    published = nextBoard;
    release();
    await first;
    await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
  });
});

describe("queued yield Add session identity", () => {
  it("does not send to a successor session even when its source and stack entry IDs coincide", async () => {
    // Simulated legacy adapter: there is no typed local installation binding.
    const stack = [buildStackEntry({ id: 41, source_id: 7, kind: {
      type: "TriggeredAbility", data: { source_id: 7, ability: { targets: [] } },
    } })];
    const board: GameState = { ...clicked, stack };
    const { adapter, actions } = seed(board);
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => {
      actions.push(action);
      if (action.type === "SetPhaseStops") { entered(); await gate; }
      return { events: [] };
    });
    const first = dispatchActionWithOutcome({ type: "SetPhaseStops", data: { stops: [] } }, 0);
    await started;
    const add: GameAction = { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: 7, scope: "ThisObject" } } } };
    const queued = dispatchActionWithOutcome(add, 0);
    const oldGeneration = useGameStore.getState().gameSessionGeneration;
    // The replacement publishes identical numeric stack IDs on the same adapter.
    useGameStore.setState({ gameSessionGeneration: oldGeneration + 1, gameState: board, waitingFor: board.waiting_for });
    release();
    await first;
    await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
  });
});

describe("dispatch mutex observation", () => {
  it("reports in-flight work and releases once after it settles", async () => {
    const { adapter } = seed();
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async () => { await gate; return { events: [] }; });
    const values: boolean[] = [];
    const unsubscribe = subscribeDispatchBusy(value => values.push(value));
    const work = dispatchAction({ type: "SetAutoPass", data: { mode: { type: "UntilTurnBoundary", until: "EndOfCurrentTurn" } } });
    await vi.waitFor(() => expect(adapter.submitAction).toHaveBeenCalled());
    expect(values).toEqual([false, true]);
    release(); await work;
    expect(values).toEqual([false, true, false]);
    unsubscribe();
  });
  it("releases on abandonment even if the old adapter never answers", async () => {
    const { adapter } = seed();
    vi.mocked(adapter.submitAction).mockImplementation(() => new Promise<never>(() => {}));
    const values: boolean[] = [];
    const unsubscribe = subscribeDispatchBusy(value => values.push(value));
    void dispatchAction({ type: "SetAutoPass", data: { mode: { type: "UntilTurnBoundary", until: "EndOfCurrentTurn" } } });
    await vi.waitFor(() => expect(adapter.submitAction).toHaveBeenCalled());
    abandonPendingDispatches();
    expect(values).toEqual([false, true, false]);
    unsubscribe();
  });
});

/** Explicit barriers put the command behind an in-flight action. No scheduler
 * timing, sleeps, or retry counts are involved in selecting the interleaving. */
describe("raw Pass turn decision binding", () => {
  const request: GameAction = { type: "SetAutoPass", data: { mode: { type: "UntilTurnBoundary", until: "EndOfCurrentTurn" } } };
  async function queuedAfter(change: GameState) {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const { adapter, actions } = seed(clicked, { after: () => change });
    let release!: () => void;
    let entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => {
      actions.push(action);
      if (action.type === "SetPhaseStops") { entered(); await gate; }
      return { events: [] };
    });
    // Keep the raw request legal in the replacement state: legal-action equality
    // must not allow a previous window's request to start on a later window.
    vi.mocked(adapter.getSnapshot).mockImplementation(async () => ({
      state: change, legalResult: buildLegalActionsResult({ actions: [request, { type: "PassPriority" }] }), seq: nextSnapshotSeq(),
    }));
    const first = dispatchAction({ type: "SetPhaseStops", data: { stops: [] } });
    await started;
    const second = dispatchPassTurn();
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
    release();
    await Promise.all([first, second]);
    return actions;
  }
  it("refuses a raw request by a non-authorized actor at admission", async () => {
    const { actions } = seed(clicked);
    await expect(dispatchActionWithOutcome(request, 1)).resolves.toMatchObject({ status: "superseded" });
    expect(actions).toEqual([]);
  });

  it("honors an engine-published turn-control binding at admission", async () => {
    const controlled = { ...clicked, priority_player: 1, derived: { ...clicked.derived, priority_decision_bindings: [{ semantic_owner: 1, authorized_actor: 0 }] } };
    const { actions } = seed(controlled);
    await dispatchActionWithOutcome(request, 0);
    expect(actions).toEqual([request]);
  });

  it("keeps a queued request when the engine still publishes the same decision", async () => {
    expect((await queuedAfter({ ...clicked })).map(action => action.type)).toEqual(["SetPhaseStops", "SetAutoPass"]);
  });
  it.each([
    ["priority changed to another player", newerBoard({ priority_player: 1, waiting_for: { type: "Priority", data: { player: 1 } } })],
    ["turn changed with the same actor", newerBoard({ turn_number: clicked.turn_number + 1 })],
    ["a different window opened for the same actor", newerBoard({ derived: { priority_window_identity: 7 } })],
  ])("does not apply a queued request when %s", async (_label, changed) => {
    expect((await queuedAfter(changed)).map(action => action.type)).toEqual(["SetPhaseStops"]);
  });

  it("does not guess across a newer legacy snapshot without a decision offer", async () => {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const pressed = { ...base, derived: { ...base.derived, pass_turn_submission: undefined } };
    const { adapter, actions } = seed(pressed);
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => { actions.push(action); if (action.type === "SetPhaseStops") { entered(); await gate; } return { events: [] }; });
    vi.mocked(adapter.getSnapshot).mockImplementation(async () => ({ state: { ...pressed }, legalResult: buildLegalActionsResult({ actions: [request] }), seq: nextSnapshotSeq() }));
    const first = dispatchAction({ type: "SetPhaseStops", data: { stops: [] } });
    await started;
    const second = dispatchPassTurn();
    release(); await Promise.all([first, second]);
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
  });

  it("does not send a queued raw request after the game session changes", async () => {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const { adapter, actions } = seed(clicked);
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => { actions.push(action); if (action.type === "SetPhaseStops") { entered(); await gate; } return { events: [] }; });
    const first = dispatchAction({ type: "SetPhaseStops", data: { stops: [] } });
    await started;
    const press = dispatchPassTurn();
    useGameStore.setState({ gameSessionGeneration: useGameStore.getState().gameSessionGeneration + 1 });
    release(); await Promise.all([first, press]);
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
  });

  it("does not publish an in-flight raw request's result into a replacement session", async () => {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const { adapter, actions } = seed(clicked);
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => { actions.push(action); entered(); await gate; return { events: [] }; });
    const press = dispatchPassTurn();
    await started;
    useGameStore.setState({ gameSessionGeneration: useGameStore.getState().gameSessionGeneration + 1 });
    release(); await press;
    expect(actions).toEqual([request]);
    expect(adapter.getSnapshot).not.toHaveBeenCalled();
  });

  it("serializes two identical presses and a later cancellation without losing the cancellation", async () => {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const { adapter, actions } = seed(clicked);
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => { actions.push(action); if (action.type === "SetPhaseStops") { entered(); await gate; } return { events: [] }; });
    const first = dispatchAction({ type: "SetPhaseStops", data: { stops: [] } });
    await started;
    const press = dispatchPassTurn();
    const duplicate = dispatchPassTurn();
    const cancel = dispatchAction({ type: "CancelAutoPass" });
    release(); await Promise.all([first, press, duplicate, cancel]);
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops", "SetAutoPass", "CancelAutoPass"]);
  });

  it("drops a raw press behind an automatic pass when that pass changes priority", async () => {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const changed = newerBoard({ priority_player: 1, waiting_for: { type: "Priority", data: { player: 1 } } });
    const { adapter, actions } = seed(clicked, { after: () => changed });
    useGameStore.setState({ autoPassRecommended: true });
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => {
      actions.push(action); if (action.type === "PassPriority") { entered(); await gate; } return { events: [] };
    });
    const auto = dispatchAction({ type: "PassPriority" }, 0, { automated: true });
    await started;
    const press = dispatchPassTurn();
    expect(actions.map(action => action.type)).toEqual(["PassPriority"]);
    release(); await Promise.all([auto, press]);
    expect(actions.map(action => action.type)).toEqual(["PassPriority"]);
  });

  it("keeps the viewer's offer even if ordinary priority bindings omit that seat", async () => {
    const changed = { ...clicked, derived: { ...clicked.derived, priority_decision_bindings: [{ semantic_owner: 1, authorized_actor: 1 }] } };
    expect((await queuedAfter(changed)).map(action => action.type)).toEqual(["SetPhaseStops", "SetAutoPass"]);
  });

  it.each(["undo", "abandoned"] as const)("drops a queued press after %s", async cause => {
    usePreferencesStore.setState({ priorityPassingMode: "Standard" });
    const { adapter, actions } = seed(clicked);
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    vi.mocked(adapter.submitAction).mockImplementation(async action => { actions.push(action); entered(); await gate; return { events: [] }; });
    const first = dispatchAction({ type: "SetPhaseStops", data: { stops: [] } });
    await started;
    const press = dispatchPassTurn();
    abandonPendingDispatches({ cause });
    release(); await Promise.all([first, press]);
    expect(actions.map(action => action.type)).toEqual(["SetPhaseStops"]);
    expect(adapter.getSnapshot).not.toHaveBeenCalled();
  });
});
