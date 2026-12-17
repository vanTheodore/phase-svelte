import "fake-indexeddb/auto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import init, { clear_game_state, export_game_state_json, initialize_game, submit_action, submit_interaction_js } from "@wasm/engine";
import { WasmAdapter } from "../../adapter/wasm-adapter";
import { formatMetadata } from "../../data/formatRegistry";
import type { GameAction, LocalMutationResult, TrustedGameStateEnvelope } from "../../adapter/types";
import * as gameStoreModule from "../../stores/gameStoreCore";
import { getLocalGameBinding, submitLocalMutation, useGameStore } from "../../stores/gameStore";
import { attemptStateRehydrate } from "../engineRecovery";
import { usePreferencesStore } from "../../stores/preferencesStore";
import { readIntegrationCards } from "../../test/helpers/integrationCards";
import { abandonPendingDispatches, dispatchActionForGameSession, dispatchActionWithOutcome, isDispatchIdle } from "../dispatch";

// The typed local path: a real engine behind `mutateLocal`, so a pass is
// submitted as the engine's own interaction and published as a typed pair.
const pass: GameAction = { type: "PassPriority" };
const keep: GameAction = { type: "MulliganDecision", data: { choice: { type: "Keep" } } };
let adapter: WasmAdapter;
let checkpoint: TrustedGameStateEnvelope;
let mulliganCheckpoint: TrustedGameStateEnvelope;
let mainCheckpoint: TrustedGameStateEnvelope;
let endCheckpoint: TrustedGameStateEnvelope;

function defer<T>() {
  let resolveValue!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolveValue = done; });
  return { promise, resolve: resolveValue };
}

beforeAll(async () => {
  const bytes = await readFile(resolve(__dirname, "../../wasm/engine_wasm_bg.wasm"));
  await init({ module_or_path: await WebAssembly.compile(bytes) });
  const faces = await readIntegrationCards();
  const cards = JSON.stringify({ forest: faces["forest"], island: faces["island"], "elvish visionary": faces["elvish visionary"], "soul warden": faces["soul warden"], "midnight guard": faces["midnight guard"], memnite: faces["memnite"] });
  vi.stubGlobal("Worker", undefined);
  vi.stubGlobal("fetch", async () => new Response(cards));
  adapter = new WasmAdapter();
  await adapter.initialize();
  await adapter.warmCardDatabase();
  const deck = { main_deck: Array<string>(60).fill("Forest"), sideboard: ["Island"], commander: [] };
  initialize_game({ player: deck, opponent: deck, ai_decks: [] }, 7, null, { match_type: "Bo3" }, 2, 0);
  mulliganCheckpoint = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  for (const actor of [0, 1]) {
    const outcome = submit_action(actor, keep);
    if (outcome.status !== "applied") throw new Error(JSON.stringify(outcome));
  }
  checkpoint = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  for (let i = 0; i < 30; i++) {
    const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
    if (state.phase === "PreCombatMain" && state.waiting_for.type === "Priority" && state.waiting_for.data.player === 0) break;
    if (state.waiting_for.type !== "Priority") throw new Error(`Unexpected prompt: ${state.waiting_for.type}`);
    const outcome = submit_action(state.waiting_for.data.player, pass);
    if (outcome.status !== "applied") throw new Error(JSON.stringify(outcome));
  }
  mainCheckpoint = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  expect(mainCheckpoint.state).toMatchObject({ phase: "PreCombatMain", waiting_for: { type: "Priority", data: { player: 0 } } });
  // P1 chooses to auto-pass until the end of P0's turn. P0 can then take
  // the final end-step priority action that drives the actual turn change.
  if (submit_action(0, pass).status !== "applied") throw new Error("Could not hand priority to P1");
  const auto = submit_action(1, { type: "SetAutoPass", data: { mode: { type: "UntilTurnBoundary", until: "EndOfCurrentTurn" } } });
  if (auto.status !== "applied") throw new Error(JSON.stringify(auto));
  for (let i = 0; i < 40; i++) {
    const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
    if (state.phase === "End" && state.waiting_for.type === "Priority" && state.waiting_for.data.player === 0) break;
    if (state.waiting_for.type !== "Priority") throw new Error(`Unexpected prompt: ${state.waiting_for.type}`);
    const outcome = submit_action(state.waiting_for.data.player, pass);
    if (outcome.status !== "applied") throw new Error(JSON.stringify(outcome));
  }
  endCheckpoint = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  expect(endCheckpoint.state).toMatchObject({ phase: "End", waiting_for: { type: "Priority", data: { player: 0 } } });
}, 120_000);

afterEach(() => {
  abandonPendingDispatches();
  vi.restoreAllMocks();
  useGameStore.setState({ adapter: null });
  useGameStore.getState().reset();
  clear_game_state();
});

afterAll(() => {
  adapter?.dispose();
  vi.unstubAllGlobals();
});

async function seed(gameId: string, from = checkpoint, prompt = "Priority"): Promise<void> {
  usePreferencesStore.setState({ animationSpeedMultiplier: 0 });
  useGameStore.setState({ gameMode: "local" });
  await expect(useGameStore.getState().resumeGame(gameId, adapter, from)).resolves.toBe("installed");
  expect(useGameStore.getState().waitingFor?.type).toBe(prompt);
}

/** Hold the engine's answer after the real reducer applied the action. */
function holdMutation() {
  const submit = adapter.mutateLocal.bind(adapter);
  const reached = defer<void>();
  const release = defer<void>();
  const held = vi.spyOn(adapter, "mutateLocal").mockImplementationOnce(async (request, admit) => {
    const result: LocalMutationResult = await submit(request, admit);
    reached.resolve();
    await release.promise;
    return result;
  });
  return { held, reached, release };
}

const rawPassTurn: GameAction = { type: "SetAutoPass", data: { mode: { type: "UntilTurnBoundary", until: "EndOfCurrentTurn" } } };

/** Materialize the printed creature through the existing debug API; the ETB
 * trigger and its stack entry are created by the real reducer. */
function triggerCheckpoint(firstPlayer = 0): { checkpoint: TrustedGameStateEnvelope; source: number } {
  const deck = { main_deck: Array<string>(60).fill("Forest") };
  const config = { ...formatMetadata("Freeform")!.default_config, allow_debug_actions: true };
  initialize_game({ player: deck, opponent: deck }, 42, config, null, 2, firstPlayer);
  for (const actor of [firstPlayer, 1 - firstPlayer]) expect(submit_action(actor, keep).status).toBe("applied");
  const create: GameAction = { type: "Debug", data: { type: "CreateCard", data: {
    card_name: "Elvish Visionary", owner: firstPlayer, zone: "Battlefield", run_etb: true,
    nonlegendary: false, creation_kind: "Card", count: 1,
  } } };
  expect(submit_action(firstPlayer, create).status).toBe("applied");
  const checkpoint = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  const trigger = checkpoint.state.stack.find(entry => entry.kind.type === "TriggeredAbility");
  if (!trigger) throw new Error(`Expected ETB trigger on the real stack: ${JSON.stringify(checkpoint.state.waiting_for)}`);
  expect(checkpoint.state.waiting_for).toEqual({ type: "Priority", data: { player: firstPlayer } });
  return { checkpoint, source: trigger.source_id };
}

it("clears a real existing yield after priority changes, without touching the other actor's yield", async () => {
  const { source } = triggerCheckpoint();
  const add: GameAction = { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: source, scope: "ThisObject" } } } };
  expect(submit_action(0, add).status).toBe("applied");
  expect(submit_action(1, add).status).toBe("applied");
  const withYields = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  expect(withYields.state.priority_yields?.map(y => y.player).sort()).toEqual([0, 1]);
  await seed("priority-clear-real-existing-yields", withYields);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const afterPass = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(afterPass.waiting_for).not.toEqual(withYields.state.waiting_for);
  const clear = dispatchActionWithOutcome({ type: "SetPriorityYield", data: { op: { type: "ClearAll" } } }, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(clear).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  const after = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(after.priority_yields?.map(y => y.player)).toEqual([1]);
});

it("clears a real saved trigger-order template after priority changes", async () => {
  const deck = { main_deck: Array<string>(60).fill("Forest") };
  const config = { ...formatMetadata("Freeform")!.default_config, allow_debug_actions: true };
  initialize_game({ player: deck, opponent: deck }, 42, config, null, 2, 0);
  for (const actor of [0, 1]) expect(submit_action(actor, keep).status).toBe("applied");
  for (const card_name of ["Soul Warden", "Midnight Guard", "Elvish Visionary"]) {
    const create: GameAction = { type: "Debug", data: { type: "CreateCard", data: {
      card_name, owner: 0, zone: "Battlefield", run_etb: card_name === "Elvish Visionary",
      nonlegendary: false, creation_kind: "Card", count: 1,
    } } };
    expect(submit_action(0, create).status).toBe("applied");
  }
  const ordered = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  if (ordered.state.waiting_for.type !== "OrderTriggers") throw new Error(`Expected real ordering: ${JSON.stringify(ordered.state.waiting_for)}`);
  const length = ordered.state.waiting_for.data.triggers.length;
  expect(length).toBeGreaterThan(1);
  expect(submit_action(0, { type: "OrderTriggers", data: { order: Array.from({ length }, (_, i) => length - i - 1) } }).status).toBe("applied");
  const saved = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  const templates = (state: TrustedGameStateEnvelope["state"]) => (state as unknown as { decision_templates?: { owner: number }[] }).decision_templates ?? [];
  expect(templates(saved.state).some(template => template.owner === 0)).toBe(true);
  await seed("priority-clear-real-template", saved);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const afterPass = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(afterPass.waiting_for).not.toEqual(saved.state.waiting_for);
  expect(templates(afterPass).some(template => template.owner === 0)).toBe(true);
  const clear = dispatchActionWithOutcome({ type: "SetTriggerOrderTemplate", data: { op: { type: "ClearAll" } } }, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(clear).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  expect(templates((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state).some(template => template.owner === 0)).toBe(false);
});

it.each(["ThisObject", "AllCopies"] as const)("retains yield Add %s when the exact triggered stack entry survives a priority change", async scope => {
  const { checkpoint, source } = triggerCheckpoint();
  await seed("priority-yield-same-trigger", checkpoint);
  const priorEntry = checkpoint.state.stack.find(entry => entry.source_id === source && entry.kind.type === "TriggeredAbility")!;
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const add: GameAction = { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: source, scope } } } };
  const queued = dispatchActionWithOutcome(add, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(state.waiting_for).toEqual({ type: "Priority", data: { player: 1 } });
  expect(state.stack.some(entry => entry.id === priorEntry.id && entry.kind.type === "TriggeredAbility")).toBe(true);
  expect(state.priority_yields?.some(y => y.player === 0)).toBe(true);
});

it.each(["ThisObject", "AllCopies"] as const)("does not retarget queued yield Add %s to a newer trigger from the same real source", async scope => {
  const deck = { main_deck: Array<string>(60).fill("Forest") };
  const config = { ...formatMetadata("Freeform")!.default_config, allow_debug_actions: true };
  initialize_game({ player: deck, opponent: deck }, 42, config, null, 2, 0);
  for (const actor of [0, 1]) expect(submit_action(actor, keep).status).toBe("applied");
  const create = (card_name: string, run_etb: boolean): GameAction => ({ type: "Debug", data: { type: "CreateCard", data: {
    card_name, owner: 0, zone: "Battlefield", run_etb, nonlegendary: false, creation_kind: "Card", count: 1,
  } } });
  expect(submit_action(0, create("Soul Warden", false)).status).toBe("applied");
  expect(submit_action(0, create("Memnite", true)).status).toBe("applied");
  const prior = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  const old = prior.state.stack.find(entry => entry.kind.type === "TriggeredAbility");
  if (!old) throw new Error("Expected the first Soul Warden trigger");
  await seed("priority-yield-newer-same-source", prior);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(create("Memnite", true), 0);
  await reached.promise;
  const afterFirst = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  const matches = afterFirst.stack.filter(entry => entry.kind.type === "TriggeredAbility" && entry.source_id === old.source_id);
  expect(matches).toHaveLength(2);
  expect(matches[0].id).toBe(old.id);
  expect(matches[1].id).not.toBe(old.id);
  const add: GameAction = { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: old.source_id, scope } } } };
  const queued = dispatchActionWithOutcome(add, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  expect(held).toHaveBeenCalledOnce();
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.priority_yields ?? []).toEqual([]);
});

it.each(["ThisObject", "AllCopies"] as const)("does not add yield %s for an actual trigger after it resolves", async scope => {
  const { source } = triggerCheckpoint(1);
  expect(submit_action(1, pass).status).toBe("applied");
  const checkpoint = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  expect(checkpoint.state.waiting_for).toEqual({ type: "Priority", data: { player: 0 } });
  expect(checkpoint.state.stack.some(entry => entry.source_id === source && entry.kind.type === "TriggeredAbility")).toBe(true);
  await seed("priority-yield-trigger-resolved", checkpoint);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const add: GameAction = { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: source, scope } } } };
  const queued = dispatchActionWithOutcome(add, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  expect(held).toHaveBeenCalledOnce();
  const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(state.stack.some(entry => entry.source_id === source && entry.kind.type === "TriggeredAbility")).toBe(false);
  expect(state.priority_yields ?? []).toEqual([]);
});

it("rebuilds game-two yield storage while preserving the real match and its phase stops", () => {
  const deck = { main_deck: Array<string>(60).fill("Forest"), sideboard: ["Island"] };
  const config = { ...formatMetadata("Freeform")!.default_config, allow_debug_actions: true };
  initialize_game({ player: deck, opponent: deck }, 42, config, { match_type: "Bo3" }, 2, 0);
  for (const actor of [0, 1]) expect(submit_action(actor, keep).status).toBe("applied");
  expect(submit_action(0, { type: "Debug", data: { type: "CreateCard", data: {
    card_name: "Elvish Visionary", owner: 0, zone: "Battlefield", run_etb: true,
    nonlegendary: false, creation_kind: "Card", count: 1,
  } } }).status).toBe("applied");
  const first = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  const entry = first.stack.find(item => item.kind.type === "TriggeredAbility");
  if (!entry) throw new Error("Expected a real trigger");
  expect(submit_action(0, { type: "SetPriorityYield", data: { op: { type: "Add", data: {
    source_id: entry.source_id, scope: "ThisObject",
  } } } }).status).toBe("applied");
  const stops = [{ phase: "End", scope: "AllTurns" }] as const;
  expect(submit_action(0, { type: "SetPhaseStops", data: { stops: [...stops] } }).status).toBe("applied");
  const before = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(before.priority_yields?.some(item => item.player === 0)).toBe(true);
  expect(before.phase_stops?.[0]).toEqual(stops);
  expect(submit_action(1, { type: "Concede", data: { player_id: 1 } }).status).toBe("applied");
  const between = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(between.waiting_for.type).toBe("BetweenGamesSideboard");
  const sideboard: GameAction = { type: "SubmitSideboard", data: {
    main: [{ name: "Forest", count: 60 }], sideboard: [{ name: "Island", count: 1 }],
  } };
  for (const actor of [0, 1]) expect(submit_action(actor, sideboard).status).toBe("applied");
  const chooser = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.waiting_for;
  if (chooser.type !== "BetweenGamesChoosePlayDraw") throw new Error(`Expected play/draw: ${chooser.type}`);
  expect(submit_action(chooser.data.player, { type: "ChoosePlayDraw", data: { play_first: true } }).status).toBe("applied");
  const next = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(next.game_number).toBe(2);
  expect(next.match_score?.p0_wins).toBe(1);
  expect(next.priority_yields ?? []).toEqual([]);
  expect(next.phase_stops).toEqual(before.phase_stops);
  for (const actor of [chooser.data.player, 1 - chooser.data.player]) {
    expect(submit_action(actor, keep).status).toBe("applied");
  }
  expect(submit_action(0, { type: "Debug", data: { type: "CreateCard", data: {
    card_name: "Elvish Visionary", owner: 0, zone: "Battlefield", run_etb: true,
    nonlegendary: false, creation_kind: "Card", count: 1,
  } } }).status).toBe("applied");
  const newTrigger = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.stack
    .find(item => item.kind.type === "TriggeredAbility");
  expect(newTrigger).toBeDefined();
  expect({ source: newTrigger!.source_id, id: newTrigger!.id }).toEqual({ source: entry.source_id, id: entry.id });
});

it.each(["ThisObject", "AllCopies"] as const)("rejects an old queued yield across a real match restart with reused IDs, then accepts the new one (%s)", async scope => {
  const deck = { main_deck: Array<string>(60).fill("Forest"), sideboard: ["Island"] };
  const config = { ...formatMetadata("Freeform")!.default_config, allow_debug_actions: true };
  initialize_game({ player: deck, opponent: deck }, 42, config, { match_type: "Bo3" }, 2, 0);
  for (const actor of [0, 1]) expect(submit_action(actor, keep).status).toBe("applied");
  const create: GameAction = { type: "Debug", data: { type: "CreateCard", data: {
    card_name: "Elvish Visionary", owner: 0, zone: "Battlefield", run_etb: true,
    nonlegendary: false, creation_kind: "Card", count: 1,
  } } };
  expect(submit_action(0, create).status).toBe("applied");
  const oldCheckpoint = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  const oldEntry = oldCheckpoint.state.stack.find(item => item.kind.type === "TriggeredAbility");
  if (!oldEntry) throw new Error("Expected the first game's real trigger");
  await seed(`yield-queued-match-restart-${scope}`, oldCheckpoint);
  const binding = getLocalGameBinding()!;
  const generation = useGameStore.getState().gameSessionGeneration;
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome({ type: "SetPhaseStops", data: { stops: [] } }, 0);
  await reached.promise;
  const add: GameAction = { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: oldEntry.source_id, scope } } } };
  const queued = dispatchActionWithOutcome(add, 0);
  // These are real typed adapter mutations, deliberately interleaved behind the
  // held dispatch receipt as an external producer. They bypass dispatch's mutex,
  // not the engine, binding, delivery ledger, or snapshot publication.
  async function advance(actor: number, action: GameAction) {
    const result = await submitLocalMutation(binding, { kind: "action", actor, action });
    expect(result).toMatchObject({ kind: "completed", outcome: { status: "applied" } });
  }
  try {
    await advance(1, { type: "Concede", data: { player_id: 1 } });
    const sideboard: GameAction = { type: "SubmitSideboard", data: {
      main: [{ name: "Forest", count: 60 }], sideboard: [{ name: "Island", count: 1 }],
    } };
    await advance(0, sideboard);
    await advance(1, sideboard);
    const chooser = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.waiting_for;
    if (chooser.type !== "BetweenGamesChoosePlayDraw") throw new Error(`Expected play/draw: ${chooser.type}`);
    await advance(chooser.data.player, { type: "ChoosePlayDraw", data: { play_first: true } });
    for (const actor of [chooser.data.player, 1 - chooser.data.player]) await advance(actor, keep);
    await advance(0, create);
    const newState = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
    const newEntry = newState.stack.find(item => item.kind.type === "TriggeredAbility");
    expect(newState.game_number).toBe(2);
    expect(newEntry).toBeDefined();
    expect({ id: newEntry!.id, source: newEntry!.source_id }).toEqual({ id: oldEntry.id, source: oldEntry.source_id });
    // Publish the real receipt chain through the existing recovery readback.
    await expect(attemptStateRehydrate(binding)).resolves.toMatchObject({ kind: "current" });
    expect(useGameStore.getState().gameState?.game_number).toBe(2);
    expect(useGameStore.getState().gameSessionGeneration).toBe(generation);
    expect(getLocalGameBinding()).toBe(binding);
    const beforeRelease = held.mock.calls.length;
    release.resolve();
    await first;
    await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
    expect(held).toHaveBeenCalledTimes(beforeRelease);
    expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.priority_yields ?? []).toEqual([]);
    await expect(dispatchActionWithOutcome(add, 0)).resolves.toEqual({ status: "applied" });
    expect(held).toHaveBeenCalledTimes(beforeRelease + 1);
    expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.priority_yields?.some(y => y.player === 0)).toBe(true);
  } finally {
    release.resolve();
    await first;
  }
}, 30_000);

it("retains a player's concession when real priority changes before its turn in the queue", async () => {
  await seed("priority-queued-concession", mainCheckpoint);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const concession = dispatchActionWithOutcome({ type: "Concede", data: { player_id: 0 } }, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(concession).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.match_score?.p1_wins).toBe(1);
});

it("does not carry a queued concession into the next game after a real opponent concession", async () => {
  await seed("priority-concession-game-boundary", mainCheckpoint);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome({ type: "Concede", data: { player_id: 1 } }, 1);
  await reached.promise;
  const queued = dispatchActionWithOutcome({ type: "Concede", data: { player_id: 0 } }, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  expect(held).toHaveBeenCalledOnce();
  const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(state.waiting_for.type).toBe("BetweenGamesSideboard");
  expect(state.match_score?.p0_wins).toBe(1);
  expect(state.match_score?.p1_wins).toBe(0);
});

it.each(["ThisObject", "AllCopies", "Concede"] as const)("does not carry a queued %s across a reset and real replacement game", async kind => {
  const { checkpoint: triggered, source } = triggerCheckpoint();
  await seed(`lifecycle-old-${kind}`, triggered);
  const action: GameAction = kind === "Concede"
    ? { type: "Concede", data: { player_id: 0 } }
    : { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: source, scope: kind } } } };
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const queued = dispatchActionWithOutcome(action, 0);
  try {
    useGameStore.getState().reset();
    release.resolve();
    await first;
    await seed(`lifecycle-new-${kind}`, triggered);
    await expect(queued).resolves.toMatchObject({ status: "superseded" });
    expect(held).toHaveBeenCalledOnce();
    const replacement = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
    expect(replacement.waiting_for).toEqual({ type: "Priority", data: { player: 0 } });
    expect(replacement.stack.some(entry => entry.kind.type === "TriggeredAbility" && entry.source_id === source)).toBe(true);
    expect(replacement.priority_yields ?? []).toEqual([]);
    expect(replacement.match_score?.p1_wins ?? 0).toBe(0);
    if (kind !== "Concede") {
      // A fresh request in the replacement session may legitimately reuse both IDs.
      await expect(dispatchActionWithOutcome(action, 0)).resolves.toEqual({ status: "applied" });
      expect(held).toHaveBeenCalledTimes(2);
      expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.priority_yields?.some(item => item.player === 0)).toBe(true);
    }
  } finally {
    release.resolve();
    await first;
  }
});

it("retains a real hand reorder when priority changes without changing the hand", async () => {
  await seed("priority-real-reorder-retained", mainCheckpoint);
  const hand = useGameStore.getState().gameState!.players[0].hand;
  expect(hand.length).toBeGreaterThan(1);
  const reorder: GameAction = { type: "ReorderHand", data: { order: [...hand].reverse() } };
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const queued = dispatchActionWithOutcome(reorder, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(state.players[0].hand).toEqual(reorder.data.order);
  expect(state.waiting_for).toEqual({ type: "Priority", data: { player: 1 } });
});

it("preserves a later hand reorder after another real reorder of the same cards", async () => {
  await seed("priority-real-two-reorders", mainCheckpoint);
  const hand = useGameStore.getState().gameState!.players[0].hand;
  expect(hand.length).toBeGreaterThan(2);
  const firstOrder: GameAction = { type: "ReorderHand", data: { order: [...hand].reverse() } };
  const nextOrder: GameAction = { type: "ReorderHand", data: { order: [...hand.slice(1), hand[0]] } };
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(firstOrder, 0);
  await reached.promise;
  const queued = dispatchActionWithOutcome(nextOrder, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.players[0].hand).toEqual(nextOrder.data.order);
});

it("drops a queued hand reorder if a real land play changes the hand", async () => {
  await seed("priority-real-reorder-stale-hand", mainCheckpoint);
  const hand = useGameStore.getState().gameState!.players[0].hand;
  const play = useGameStore.getState().legalActions.find(action => action.type === "PlayLand");
  if (!play) throw new Error("Expected a legal land play");
  const reorder: GameAction = { type: "ReorderHand", data: { order: [...hand].reverse() } };
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(play, 0);
  await reached.promise;
  const queued = dispatchActionWithOutcome(reorder, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  expect(held).toHaveBeenCalledOnce();
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.players[0].hand).not.toEqual(hand);
});

it("retains a still-valid land play across a real standing-preference position change", async () => {
  await seed("priority-real-valid-land", mainCheckpoint);
  const chosen = useGameStore.getState().legalActions.find(action => action.type === "PlayLand");
  expect(chosen?.type).toBe("PlayLand");
  const oldPosition = useGameStore.getState().localPosition?.position;
  const { held, reached, release } = holdMutation();
  const preference = dispatchActionWithOutcome({ type: "SetPhaseStops", data: { stops: [] } }, 0);
  await reached.promise;
  const play = dispatchActionWithOutcome(chosen!, 0);
  release.resolve();
  await expect(preference).resolves.toEqual({ status: "applied" });
  await expect(play).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  expect(held.mock.calls[1][0].command).toEqual({ kind: "action", actor: 0, action: chosen });
  expect(held.mock.calls[1][0].expectedPosition).not.toBe(oldPosition);
  const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  if (!chosen || chosen.type !== "PlayLand") throw new Error("Expected the land selection");
  expect(state.players[0].hand).not.toContain(chosen.data.object_id);
});

it.each([
  { type: "SetPriorityYield", data: { op: { type: "ClearAll" } } },
  { type: "SetTriggerOrderTemplate", data: { op: { type: "ClearAll" } } },
] as GameAction[])("keeps a queued $type clear after real priority changes", async clear => {
  await seed(`priority-real-clear-${clear.type}`, mainCheckpoint);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const second = dispatchActionWithOutcome(clear, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(second).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  expect(held.mock.calls[1][0].command).toEqual({ kind: "action", actor: 0, action: clear });
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.waiting_for)
    .toEqual({ type: "Priority", data: { player: 1 } });
});

const standingClears: GameAction[] = [
  { type: "SetPriorityYield", data: { op: { type: "ClearAll" } } },
  { type: "SetTriggerOrderTemplate", data: { op: { type: "ClearAll" } } },
];

it.each(standingClears)("keeps $type clear across an actual turn boundary in the same game", async clear => {
  await seed(`priority-clear-turn-${clear.type}`, endCheckpoint);
  const before = useGameStore.getState().gameState!.turn_number;
  const { held, reached, release } = holdMutation();
  const passAtEnd = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const queued = dispatchActionWithOutcome(clear, 0);
  release.resolve();
  await expect(passAtEnd).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  expect(held.mock.calls[1][0].command).toEqual({ kind: "action", actor: 0, action: clear });
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.turn_number).toBeGreaterThan(before);
});

it.each(standingClears)("does not send an old $type clear into a replacement session", async clear => {
  await seed(`priority-clear-old-${clear.type}`, mainCheckpoint);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const queued = dispatchActionWithOutcome(clear, 0);
  try {
    useGameStore.getState().reset();
    release.resolve();
    await first;
    await seed(`priority-clear-new-${clear.type}`, mainCheckpoint);
    await expect(queued).resolves.toMatchObject({ status: "superseded" });
    expect(held).toHaveBeenCalledOnce();
    expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.waiting_for)
      .toEqual({ type: "Priority", data: { player: 0 } });
  } finally {
    release.resolve();
    await first;
  }
});

it.each(["ThisObject", "AllCopies"] as const)("does not extend the clear exemption to a queued yield Add (%s)", async scope => {
  await seed(`priority-yield-add-${scope}`, mainCheckpoint);
  // This fixture has no triggered ability from this source. The engine admits
  // Add as a no-op, but it must not inherit ClearAll's queue exemption.
  const add: GameAction = { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: 999, scope } } } };
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const queued = dispatchActionWithOutcome(add, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  expect(held).toHaveBeenCalledOnce();
  expect(submit_action(0, add).status).toBe("applied");
  expect(((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.priority_yields ?? []))
    .not.toContainEqual(expect.objectContaining({ player: 0 }));
});

it.each(standingClears)("fences a queued $type clear during a real state-loss recovery", async clear => {
  await seed(`priority-clear-recovery-${clear.type}`, mainCheckpoint);
  const mutate = adapter.mutateLocal.bind(adapter);
  const reached = defer<void>();
  const release = defer<void>();
  const calls = vi.spyOn(adapter, "mutateLocal").mockImplementationOnce(async (request, admit) => {
    reached.resolve();
    await release.promise;
    return mutate(request, admit);
  });
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const queued = dispatchActionWithOutcome(clear, 0);
  clear_game_state();
  release.resolve();
  await expect(queued).resolves.toEqual({ status: "superseded", cause: "recovery" });
  await first;
  expect(calls.mock.calls.every(([request]) => request.command.kind !== "action" || request.command.action.type !== clear.type)).toBe(true);
  expect(getLocalGameBinding()).toBeTruthy();
});

it.each(["ThisObject", "AllCopies"] as const)("fences queued yield across real recovery, while a new request can use the restored trigger (%s)", async scope => {
  const { checkpoint: triggered, source } = triggerCheckpoint();
  const entry = triggered.state.stack.find(item => item.kind.type === "TriggeredAbility")!;
  await seed(`yield-recovery-${scope}`, triggered);
  const originalBinding = getLocalGameBinding()!;
  const generation = useGameStore.getState().gameSessionGeneration;
  const mutate = adapter.mutateLocal.bind(adapter);
  const reached = defer<void>();
  const release = defer<void>();
  const calls = vi.spyOn(adapter, "mutateLocal").mockImplementationOnce(async (request, admit) => {
    reached.resolve();
    await release.promise;
    return mutate(request, admit);
  });
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const add: GameAction = { type: "SetPriorityYield", data: { op: { type: "Add", data: { source_id: source, scope } } } };
  const queued = dispatchActionWithOutcome(add, 0);
  try {
    clear_game_state();
    release.resolve();
    await expect(queued).resolves.toEqual({ status: "superseded", cause: "recovery" });
    await first;
    await vi.waitFor(() => expect(isDispatchIdle()).toBe(true));
    expect(calls.mock.calls.every(([request]) => request.command.kind !== "action" || request.command.action.type !== "SetPriorityYield")).toBe(true);
    expect(getLocalGameBinding()).toBeTruthy();
    expect(getLocalGameBinding()).not.toBe(originalBinding);
    expect(useGameStore.getState().gameSessionGeneration).not.toBe(generation);
    const restored = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
    expect(restored.game_number ?? 1).toBe(triggered.state.game_number ?? 1);
    expect(restored.stack.some(item => item.kind.type === "TriggeredAbility" && item.id === entry.id && item.source_id === source)).toBe(true);
    await expect(dispatchActionWithOutcome(add, 0)).resolves.toEqual({ status: "applied" });
    expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.priority_yields?.some(item => item.player === 0)).toBe(true);
  } finally {
    release.resolve();
    await first;
  }
}, 30_000);

it("does not treat identical standing preferences as duplicate decision responses", async () => {
  await seed("priority-real-repeat-preference", mainCheckpoint);
  const preference: GameAction = { type: "SetPhaseStops", data: { stops: [{ phase: "End", scope: "AllTurns" }] } };
  expect(submit_action(0, preference).status).toBe("applied");
  expect(submit_action(0, preference).status).toBe("applied");
  const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(state.phase_stops?.[0]).toEqual([{ phase: "End", scope: "AllTurns" }]);
});

it("rejects a duplicate old pass interaction after the real engine changes its decision", async () => {
  await seed("priority-real-duplicate-interaction", mainCheckpoint);
  const old = useGameStore.getState().gameState?.derived?.pass_submission;
  expect(old).toBeTruthy();
  const first = submit_interaction_js(0, old);
  expect(first.status).toBe("applied");
  const afterFirst = JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope;
  expect(afterFirst.state.waiting_for).toEqual({ type: "Priority", data: { player: 1 } });
  const duplicate = submit_interaction_js(0, old);
  expect(duplicate.status).toBe("rejected");
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state).toEqual(afterFirst.state);
});

it("rejects a queued raw Pass turn when the real engine crosses the turn boundary", async () => {
  await seed("priority-real-turn-boundary", endCheckpoint);
  const prior = useGameStore.getState().gameState!;
  expect(prior.derived?.pass_turn_submission).toBeTruthy();
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const oldPress = dispatchActionWithOutcome(rawPassTurn, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(oldPress).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  expect(held).toHaveBeenCalledOnce();
  const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(state.turn_number).toBeGreaterThan(prior.turn_number);
  expect(state.auto_pass?.[0]).toBeUndefined();
});

it("keeps a queued cancellation standing across the real install's priority change", async () => {
  await seed("priority-real-cancel", mainCheckpoint);
  const { held, reached, release } = holdMutation();
  const install = dispatchActionWithOutcome(rawPassTurn, 0);
  await reached.promise;
  // The reducer has installed P0's request and handed priority to P1, but the
  // client still displays P0's original position until the held receipt lands.
  const afterInstall = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(afterInstall.waiting_for).toEqual({ type: "Priority", data: { player: 1 } });
  expect(afterInstall.auto_pass?.[0]).toBeTruthy();
  const cancel = dispatchActionWithOutcome({ type: "CancelAutoPass" }, 0);
  release.resolve();
  await expect(install).resolves.toEqual({ status: "applied" });
  await expect(cancel).resolves.toEqual({ status: "applied" });
  expect(held).toHaveBeenCalledTimes(2);
  expect(held.mock.calls[1][0].command).toEqual({ kind: "action", actor: 0, action: { type: "CancelAutoPass" } });
  const state = (JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state;
  expect(state.waiting_for).toEqual({ type: "Priority", data: { player: 1 } });
  expect(state.auto_pass?.[0]).toBeUndefined();
});

it("rejects an old raw Pass turn after a real engine priority change", async () => {
  await seed("priority-real-holder", mainCheckpoint);
  expect(useGameStore.getState().gameState?.derived?.pass_turn_submission).toBeTruthy();
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const oldPress = dispatchActionWithOutcome(rawPassTurn, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(oldPress).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  expect(held).toHaveBeenCalledOnce();
  expect(useGameStore.getState().waitingFor).toMatchObject({ type: "Priority", data: { player: 1 } });
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.auto_pass?.[0]).toBeUndefined();
});

it("rejects the old raw Pass turn after a real new window even though it is still legal", async () => {
  await seed("priority-real-window", mainCheckpoint);
  const prior = useGameStore.getState().gameState!;
  const land = useGameStore.getState().legalActions.find(action => action.type === "PlayLand");
  expect(land).toBeDefined();
  const oldOffer = prior.derived?.pass_turn_submission;
  expect(oldOffer).toBeTruthy();
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(land!, 0);
  await reached.promise;
  const oldPress = dispatchActionWithOutcome(rawPassTurn, 0);
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(oldPress).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  expect(held).toHaveBeenCalledOnce();
  const live = useGameStore.getState().gameState!;
  expect(live.waiting_for).toEqual(prior.waiting_for);
  expect(live.turn_number).toBe(prior.turn_number);
  expect(live.derived?.priority_window_identity).not.toBe(prior.derived?.priority_window_identity);
  expect(live.derived?.pass_turn_submission).toBeTruthy();
  expect(live.derived?.pass_turn_submission).not.toEqual(oldOffer);
  expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.auto_pass?.[0]).toBeUndefined();
  // A *new* request at the new position is accepted by the real reducer.
  expect(submit_action(0, rawPassTurn).status).toBe("applied");
});

it("does not carry a queued raw Pass turn into another real game session", async () => {
  await seed("priority-real-old-session", mainCheckpoint);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  const oldPress = dispatchActionWithOutcome(rawPassTurn, 0);
  try {
    // The real reset fences the old dispatch before the replacement install.
    useGameStore.getState().reset();
    release.resolve();
    await first;
    await seed("priority-real-new-session", mainCheckpoint);
    await expect(oldPress).resolves.toMatchObject({ status: "superseded" });
    expect(held).toHaveBeenCalledOnce();
    expect((JSON.parse(export_game_state_json()) as TrustedGameStateEnvelope).state.auto_pass?.[0]).toBeUndefined();
    expect(useGameStore.getState().gameState?.derived?.pass_turn_submission).toBeTruthy();
  } finally {
    release.resolve();
    await first;
  }
});

it("reports applied for a pass the typed local path published", async () => {
  await seed("outcome-local-applied");
  const before = useGameStore.getState().localPosition?.position;
  await expect(dispatchActionWithOutcome(pass, 0)).resolves.toEqual({ status: "applied" });
  expect(useGameStore.getState().localPosition?.position).not.toBe(before);
  expect(isDispatchIdle()).toBe(true);
});

it("settles a typed dispatch caller at an undo boundary, with the undo as its cause", async () => {
  await seed("outcome-local-undo");
  const { reached, release } = holdMutation();
  const settled = vi.fn();
  const result = dispatchActionWithOutcome(pass, 0).then((outcome) => {
    settled(outcome);
    return outcome;
  });
  await reached.promise;
  expect(settled).not.toHaveBeenCalled();

  abandonPendingDispatches({ cause: "undo" });
  await expect(result).resolves.toEqual({ status: "superseded", cause: "undo" });
  release.resolve();
  await vi.waitFor(() => expect(isDispatchIdle()).toBe(true));
  expect(settled).toHaveBeenCalledExactlyOnceWith({ status: "superseded", cause: "undo" });
});

it("drops a queued typed dispatch whose prompt moved on, and settles a duplicate separately", async () => {
  await seed("outcome-local-queue");
  const { reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(pass, 0);
  await reached.promise;
  await expect(dispatchActionWithOutcome(pass, 0)).resolves.toEqual({ status: "superseded", cause: "duplicate" });
  release.resolve();
  await expect(first).resolves.toEqual({ status: "applied" });
});

it("reports applied for a pass the store accepted, even when a subscriber queues a clear as it sees the new position", async () => {
  await seed("outcome-local-accepted-then-cleared");
  const before = useGameStore.getState().localPosition?.position;
  const unsubscribe = useGameStore.subscribe((state) => {
    if (state.localPosition?.position === before) return;
    unsubscribe();
    // The clear runs before the dispatch resumes from its publication promise.
    queueMicrotask(() => abandonPendingDispatches());
  });
  await expect(dispatchActionWithOutcome(pass, 0)).resolves.toEqual({ status: "applied" });
  expect(useGameStore.getState().localPosition?.position).not.toBe(before);
});

it("tells the preference sender its preference was taken when a clear lands between the store's acceptance and the dispatch's resume", async () => {
  await seed("outcome-local-preference-accepted");
  const generation = useGameStore.getState().gameSessionGeneration;
  const epoch = useGameStore.getState().engineCommitEpoch;
  const unsubscribe = useGameStore.subscribe((state) => {
    if (state.engineCommitEpoch === epoch) return;
    unsubscribe();
    queueMicrotask(() => abandonPendingDispatches());
  });
  await expect(dispatchActionForGameSession({ type: "SetPhaseStops", data: { stops: [] } }, adapter, generation, 0))
    .resolves.toBe(true);
  expect(useGameStore.getState().engineCommitEpoch).not.toBe(epoch);
});

it("drops a queued typed choice that was legal when chosen, once the first choice moved the prompt on", async () => {
  await seed("outcome-local-dequeue", mulliganCheckpoint, "MulliganDecision");
  const promptBefore = useGameStore.getState().waitingFor as { data: { player: number } };
  const actor = promptBefore.data.player;
  const mulligan: GameAction = { type: "MulliganDecision", data: { choice: { type: "Mulligan" } } };
  // Both choices are offered on the prompt they were chosen from, so only the dequeue revalidation can refuse the second.
  expect(useGameStore.getState().legalActions).toContainEqual(keep);
  expect(useGameStore.getState().legalActions).toContainEqual(mulligan);
  const { held, reached, release } = holdMutation();
  const first = dispatchActionWithOutcome(keep, actor);
  await reached.promise;
  const queued = dispatchActionWithOutcome(mulligan, actor);
  release.resolve();

  await expect(first).resolves.toEqual({ status: "applied" });
  await expect(queued).resolves.toEqual({ status: "superseded", cause: "queue-dropped" });
  // It never reached the engine, and the first choice really did move the prompt on.
  expect(held).toHaveBeenCalledOnce();
  expect(useGameStore.getState().waitingFor).not.toEqual(promptBefore);
});

/** The engine applies the pass, but its pair is reported unreadable on the very receipt the store tracks. */
function failPairOnTheTrackedReceipt() {
  const submit = adapter.mutateLocal.bind(adapter);
  vi.spyOn(adapter, "mutateLocal").mockImplementationOnce(async (request, admit) => {
    const result: LocalMutationResult = await submit(request, admit);
    // The receipt object itself is changed, not copied: the store matches receipts by identity.
    (result as { pair: unknown }).pair = { kind: "failed", message: "pair unreadable" };
    return result;
  });
}

describe("a typed pass whose pair was unreadable", () => {
  it("is published by the fallback readback of the same receipt, and reports applied", async () => {
    await seed("outcome-local-fallback-published");
    const before = useGameStore.getState().localPosition?.position;
    failPairOnTheTrackedReceipt();
    const readback = vi.spyOn(adapter, "getSnapshot");

    await expect(dispatchActionWithOutcome(pass, 0)).resolves.toEqual({ status: "applied" });

    expect(readback).toHaveBeenCalled();
    expect(useGameStore.getState().localPosition?.position).not.toBe(before);
  });

  it("reports a fallback publication the store refused, while the dispatch still owns its binding", async () => {
    await seed("outcome-local-refused");
    const binding = getLocalGameBinding()!;
    const before = useGameStore.getState().localPosition?.position;
    failPairOnTheTrackedReceipt();
    // The fallback read answers with a board that names no installation, so the store must refuse it.
    const read = adapter.getSnapshot.bind(adapter);
    const readback = vi.spyOn(adapter, "getSnapshot").mockImplementation(async () => ({ ...(await read()), localPosition: undefined }));

    await expect(dispatchActionWithOutcome(pass, 0)).resolves.toEqual({ status: "superseded", cause: "stale-commit" });

    // The same failed-pair receipt reached the fallback: the readback was attempted and refused.
    expect(readback).toHaveBeenCalled();
    expect(getLocalGameBinding()).toBe(binding);
    expect(useGameStore.getState().localPosition?.position).toBe(before);
  });
});

describe("a typed pass whose board was accepted only as part of a later receipt's", () => {
  /**
   * The pass is held after the engine applied it, a later preference is applied, and recovery publishes
   * the later receipt's board while it waits. Where it waits decides which store branch settles it:
   * `adapter-return` holds `mutateLocal`'s return, so the publication happens before the dispatch registers
   * its watcher (the already-delivered branch); `after-registration` holds the first await after the watcher
   * is registered (a pass has nothing to animate), so the batch commit's own acceptance callback settles it.
   */
  async function publishLaterReceiptOnly(gameId: string, pausePoint: "adapter-return" | "after-registration") {
    await seed(gameId);
    const binding = getLocalGameBinding()!;
    let reached: Promise<void>;
    let release: () => void;
    if (pausePoint === "adapter-return") {
      const held = holdMutation();
      reached = held.reached.promise;
      release = held.release.resolve;
    } else {
      const hold = defer<void>();
      const at = defer<void>();
      const capture = gameStoreModule.captureLocalMutation;
      vi.spyOn(gameStoreModule, "captureLocalMutation").mockImplementationOnce(async (...args) => {
        at.resolve();
        await hold.promise;
        return capture(...args);
      });
      reached = at.promise;
      release = hold.resolve;
    }
    const pending = dispatchActionWithOutcome(pass, 0);
    await Promise.race([reached, pending.then(() => { throw new Error("The pass finished without pausing"); })]);
    // Which branch the later publication will meet: no acceptor before the watcher, one after it.
    expect(binding.publicationAcceptors.size).toBe(pausePoint === "adapter-return" ? 0 : 1);
    const later = await submitLocalMutation(binding, {
      kind: "action", actor: 0, action: { type: "SetPhaseStops", data: { stops: [{ phase: "End", scope: "AllTurns" }] } },
    });
    if (later.kind !== "completed" || !later.after) throw new Error("Expected a real preference receipt");
    // Recovery publishes the engine's current board: the later receipt's position.
    await expect(attemptStateRehydrate(binding)).resolves.toMatchObject({ kind: "current" });
    expect(useGameStore.getState().localPosition).toEqual(later.after);
    return { pending, release };
  }

  it.each(["adapter-return", "after-registration"] as const)(
    "resolves the earlier dispatch as superseded, not applied (paused at %s)",
    async (pausePoint) => {
      const { pending, release } = await publishLaterReceiptOnly(`outcome-local-batched-${pausePoint}`, pausePoint);
      release();
      await expect(pending).resolves.toEqual({ status: "superseded", cause: "stale-commit" });
    },
  );
});

it("reports applied for a typed pass when a subscriber clears the generation synchronously on the new board", async () => {
  await seed("outcome-local-sync-clear");
  const before = useGameStore.getState().localPosition?.position;
  const unsubscribe = useGameStore.subscribe((state) => {
    if (state.localPosition?.position === before) return;
    unsubscribe();
    abandonPendingDispatches();
  });
  await expect(dispatchActionWithOutcome(pass, 0)).resolves.toEqual({ status: "applied" });
  expect(useGameStore.getState().localPosition?.position).not.toBe(before);
});

it("tells the preference sender true when a subscriber clears the generation synchronously on the new board", async () => {
  await seed("outcome-local-sync-clear-preference");
  const generation = useGameStore.getState().gameSessionGeneration;
  const epoch = useGameStore.getState().engineCommitEpoch;
  const unsubscribe = useGameStore.subscribe((state) => {
    if (state.engineCommitEpoch === epoch) return;
    unsubscribe();
    abandonPendingDispatches();
  });
  await expect(dispatchActionForGameSession({ type: "SetPhaseStops", data: { stops: [] } }, adapter, generation, 0))
    .resolves.toBe(true);
  expect(useGameStore.getState().engineCommitEpoch).not.toBe(epoch);
});
