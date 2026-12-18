import type {
  AttackTarget,
  EngineAdapter,
  EngineSnapshot,
  FormatConfig,
  GameAction,
  GameLogEntry,
  GameState,
  GameObject,
  LegalActionsResult,
  ManaType,
  MatchConfig,
  ObjectId,
  Phase,
  PlayerId,
  SubmitResult,
  WaitingFor,
  PersistedGameState,
} from "./types";
import { PHASES } from "./types";
import { DEMO_CARDS, demoDeck, manaCostFor, type DemoCardDef } from "../cards/demoDeck";

/** The mana a basic land contributes when the demo auto-taps it for a cost. */
function demoLandColor(name: string): ManaType {
  if (name.includes("Plains")) return "White";
  if (name.includes("Island")) return "Blue";
  if (name.includes("Swamp")) return "Black";
  if (name.includes("Mountain")) return "Red";
  if (name.includes("Forest")) return "Green";
  return "Colorless";
}

/**
 * DemoEngine — a self-contained playable engine behind the `EngineAdapter`
 * contract, used by the Svelte port until the Rust/WASM engine is wired in
 * (this sandbox has no cargo/wasm-bindgen toolchain; see engine/README.md).
 *
 * Scope (deliberately simplified, documented here and in the README):
 * - Two players (0 = human, 1 = AI), 40-card vanilla creature decks.
 * - Mana payment auto-taps lands; no instants/sorceries/targeting.
 * - Combat attacks players only; the attacker's full power hits its first
 *   blocker and every blocker deals power back.
 * - Priority sits with the active player (no opponent responses outside
 *   the blockers window).
 * - London mulligan without bottoming (reshuffle + fresh seven).
 *
 * The real turn structure holds: untap/upkeep/draw entry effects, main and
 * combat phases, SBA damage deaths, cleanup discard to seven.
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface PendingMulligan {
  player: PlayerId;
  mulligan_count: number;
}

interface InternalState {
  state: GameState;
  /** Awaiting-decide mulligan records; empty once both kept. */
  mulligans: PendingMulligan[];
  log: GameLogEntry[];
  seq: number;
  stackId: number;
  /** Monotonic CR 118.3a pip ids stamped onto mana-pool units. */
  pipId: number;
  gameOver: boolean;
}

/** The seat that owns `wf`'s decision window, if it names one. */
function windowPlayer(wf: WaitingFor): PlayerId | null {
  const data = wf.data as { player?: PlayerId } | undefined;
  return data && typeof data.player === "number" ? data.player : null;
}

export class DemoEngine implements EngineAdapter {
  private internal: InternalState | null = null;
  private initialized = false;

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async initializeGame(
    _deckData?: unknown,
    _formatConfig?: FormatConfig,
    _playerCount?: number,
    _matchConfig?: MatchConfig,
    firstPlayer?: number,
  ): Promise<SubmitResult> {
    if (!this.initialized) await this.initialize();
    const seed = (Math.random() * 0xffffffff) >>> 0;
    const state = this.buildInitialState(seed, mulberry32(seed), firstPlayer ?? 0);
    this.internal = {
      state,
      mulligans: [
        { player: 0, mulligan_count: 0 },
        { player: 1, mulligan_count: 0 },
      ],
      log: [],
      seq: 1,
      stackId: 1,
      pipId: 1,
      gameOver: false,
    };
    // Opening hands exist before mulligan decisions are offered.
    for (const p of state.players) this.drawCards(this.internal, p.id, 7);
    state.waiting_for = {
      type: "MulliganDecision",
      data: { pending: state.players.map((p) => ({ player: p.id, mulligan_count: 0 })), free_first_mulligan: true },
    };
    this.pushLog(0, "Untap", "GameStarted", [
      { type: "Text", value: "Both players draw their opening hands of seven." },
    ]);
    return { events: [{ type: "GameStarted" }] };
  }

  /** Admit an external snapshot (Load Game State). The envelope is kept
   *  authoritative — we hydrate the runtime around it rather than rebuilding
   *  from a rendered view (React parity: `restoreState(state, "external")`). */
  async restoreState(persisted: PersistedGameState, _source: "external"): Promise<void> {
    if (!this.initialized) await this.initialize();
    const state: GameState =
      "state" in persisted
        ? (JSON.parse(JSON.stringify(persisted.state)) as GameState)
        : (JSON.parse(JSON.stringify(persisted)) as GameState);

    const mulligans = state.players.map((p) => ({ player: p.id, mulligan_count: 0 }));
    if (state.waiting_for.type === "MulliganDecision" && state.waiting_for.data) {
      for (const pending of state.waiting_for.data.pending) {
        const entry = mulligans.find((m) => m.player === pending.player);
        if (entry) entry.mulligan_count = pending.mulligan_count;
      }
    }
    const stackId = state.stack.reduce((max, e) => Math.max(max, e.id), 0) + 1;
    let pipId = 1;
    for (const p of state.players) {
      for (const pip of p.mana_pool?.mana ?? []) pipId = Math.max(pipId, pip.pip_id + 1);
    }

    this.internal = {
      state,
      mulligans,
      log: [],
      seq: 1,
      stackId,
      pipId,
      gameOver: state.waiting_for.type === "GameOver",
    };
    this.pushLog(0, "Untap", "GameStarted", [
      { type: "Text", value: "Game state restored from an external import." },
    ]);
  }

  // ── State construction ────────────────────────────────────────────────

  private buildInitialState(seed: number, rng: () => number, firstPlayer: number): GameState {
    let nextId = 1;
    const allObjects: GameObject[] = [];

    const makeObject = (def: DemoCardDef, owner: PlayerId): GameObject => {
      const id = nextId++;
      const isCreature = def.cardTypes.core_types.includes("Creature");
      const obj: GameObject = {
        id,
        card_id: id,
        owner,
        controller: owner,
        zone: "Library",
        tapped: false,
        face_down: false,
        flipped: false,
        transformed: false,
        damage_marked: 0,
        dealt_deathtouch_damage: false,
        attached_to: null,
        attachments: [],
        counters: {},
        name: def.name,
        power: isCreature ? def.power ?? null : null,
        toughness: isCreature ? def.toughness ?? null : null,
        loyalty: null,
        card_types: def.cardTypes,
        mana_cost: manaCostFor(def),
        keywords: [],
        abilities: [],
        trigger_definitions: [],
        replacement_definitions: [],
        static_definitions: [],
        color: [],
        base_power: isCreature ? def.power ?? null : null,
        base_toughness: isCreature ? def.toughness ?? null : null,
        base_keywords: [],
        base_color: [],
        timestamp: 0,
        entered_battlefield_turn: null,
      };
      allObjects.push(obj);
      return obj;
    };

    const players = [0, 1].map((pid) => {
      const deckNames = demoDeck();
      for (let i = deckNames.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [deckNames[i], deckNames[j]] = [deckNames[j], deckNames[i]];
      }
      const library = deckNames.map((n) => makeObject(DEMO_CARDS[n], pid).id);
      return {
        id: pid,
        life: 20,
        poison_counters: 0,
        mana_pool: { mana: [] },
        library,
        hand: [] as ObjectId[],
        graveyard: [] as ObjectId[],
        has_drawn_this_turn: false,
        lands_played_this_turn: 0,
        turns_taken: 0,
      };
    });

    const objects: Record<string, GameObject> = {};
    for (const o of allObjects) objects[String(o.id)] = o;

    return {
      steps_started_this_turn: {},
      turn_number: 0,
      active_player: firstPlayer,
      phase: "Untap",
      players,
      priority_player: firstPlayer,
      objects,
      next_object_id: nextId,
      battlefield: [],
      stack: [],
      exile: [],
      rng_seed: seed,
      combat: null,
      waiting_for: {
        type: "MulliganDecision",
        data: { pending: players.map((p) => ({ player: p.id, mulligan_count: 0 })), free_first_mulligan: true },
      },
      has_pending_cast: false,
      lands_played_this_turn: 0,
      max_lands_per_turn: 1,
      priority_pass_count: 0,
      pending_replacement: null,
      layers_dirty: false,
      next_timestamp: 0,
    };
  }

  // ── Reads ─────────────────────────────────────────────────────────────

  private requireState(): InternalState {
    if (!this.internal) throw new Error("DemoEngine: game not initialized");
    return this.internal;
  }

  async getState(): Promise<GameState> {
    return structuredClone(this.requireState().state);
  }

  async getLegalActions(): Promise<LegalActionsResult> {
    return this.legalForViewer();
  }

  async getSnapshot(): Promise<EngineSnapshot> {
    const internal = this.requireState();
    return {
      state: structuredClone(internal.state),
      legalResult: this.legalForViewer(),
      seq: internal.seq,
    };
  }

  /** Recent engine log for the UI (demo convenience; not on the wire). */
  getLog(): GameLogEntry[] {
    return this.internal ? structuredClone(this.internal.log.slice(-60)) : [];
  }

  /** Actions for whoever currently owns the decision window (human only). */
  private legalForViewer(): LegalActionsResult {
    const internal = this.requireState();
    const { state } = internal;
    const wf = state.waiting_for;

    if (wf.type === "GameOver") return { actions: [], autoPassRecommended: false };

    if (wf.type === "MulliganDecision") {
      const pending = (wf.data as { pending: PendingMulligan[] }).pending;
      if (!pending.some((p) => p.player === 0)) return { actions: [], autoPassRecommended: false };
      return {
        actions: [
          { type: "MulliganDecision", data: { choice: { type: "Keep" } } },
          { type: "MulliganDecision", data: { choice: { type: "Mulligan" } } },
        ],
        autoPassRecommended: false,
      };
    }

    if (windowPlayer(wf) !== 0) return { actions: [], autoPassRecommended: false };

    const actions: GameAction[] = [];
    const byObject: Record<string, GameAction[]> = {};

    switch (wf.type) {
      case "Priority": {
        const me = state.players[0];
        if (state.lands_played_this_turn < state.max_lands_per_turn) {
          for (const oid of me.hand) {
            const obj = state.objects[String(oid)];
            if (obj && obj.card_types.core_types.includes("Land")) {
              const act: GameAction = { type: "PlayLand", data: { object_id: oid, card_id: obj.card_id } };
              actions.push(act);
              byObject[String(oid)] = [act];
            }
          }
        }
        const untappedLands = this.untappedLands(state, 0);
        for (const oid of me.hand) {
          const obj = state.objects[String(oid)];
          if (!obj || !obj.card_types.core_types.includes("Creature")) continue;
          const cost = obj.mana_cost.type === "Cost" ? obj.mana_cost.generic : 0;
          if (untappedLands >= cost) {
            const act: GameAction = {
              type: "CastSpell",
              data: { object_id: oid, card_id: obj.card_id, targets: [] },
            };
            actions.push(act);
            byObject[String(oid)] = [act];
          }
        }
        actions.push({ type: "PassPriority" });
        break;
      }
      case "DeclareAttackers": {
        actions.push({ type: "DeclareAttackers", data: { attacks: [] } });
        const valid = (wf.data as { valid_attacker_ids?: ObjectId[] }).valid_attacker_ids ?? [];
        if (valid.length > 0) {
          const all: [ObjectId, AttackTarget][] = valid.map((oid) => [oid, { Player: 1 }]);
          actions.push({ type: "DeclareAttackers", data: { attacks: all } });
          for (const oid of valid) {
            byObject[String(oid)] = [
              { type: "DeclareAttackers", data: { attacks: [[oid, { Player: 1 }]] } },
            ];
          }
        }
        break;
      }
      case "DeclareBlockers": {
        actions.push({ type: "DeclareBlockers", data: { assignments: [] } });
        const wfData = wf.data as {
          valid_blocker_ids?: ObjectId[];
          valid_block_targets?: Record<string, ObjectId[]>;
        };
        const attackers = state.combat?.attackers.map((a) => a.object_id) ?? [];
        const blockers = wfData.valid_blocker_ids ?? [];
        if (blockers.length > 0 && attackers.length > 0) {
          const assignments: [ObjectId, ObjectId][] = [];
          for (let i = 0; i < blockers.length && i < attackers.length; i++) {
            assignments.push([blockers[i], attackers[i]]);
          }
          actions.push({ type: "DeclareBlockers", data: { assignments } });
        }
        break;
      }
      default:
        break;
    }

    return { actions, autoPassRecommended: false, legalActionsByObject: byObject };
  }

  // ── Writes ────────────────────────────────────────────────────────────

  async submitAction(action: GameAction, actor: PlayerId): Promise<SubmitResult> {
    const internal = this.requireState();
    this.apply(internal, action, actor);
    internal.seq += 1;
    return { events: [] };
  }

  /** AI decision suggestion for the current window (actor 1), or null. */
  suggestAiAction(): GameAction | null {
    const internal = this.requireState();
    if (internal.gameOver) return null;
    const { state } = internal;
    const wf = state.waiting_for;

    if (wf.type === "MulliganDecision") {
      const pending = (wf.data as { pending: PendingMulligan[] }).pending;
      return pending.some((p) => p.player === 1)
        ? { type: "MulliganDecision", data: { choice: { type: "Keep" } } }
        : null;
    }
    if (windowPlayer(wf) !== 1) return null;

    switch (wf.type) {
      case "Priority": {
        const me = state.players[1];
        // Develop first: play a land while under the per-turn cap…
        if (state.lands_played_this_turn < state.max_lands_per_turn) {
          const land = me.hand
            .map((oid) => state.objects[String(oid)])
            .find((o) => o && o.card_types.core_types.includes("Land"));
          if (land) {
            return { type: "PlayLand", data: { object_id: land.id, card_id: land.card_id } };
          }
        }
        // …then cast the cheapest creature the current mana base affords…
        const untapped = this.untappedLands(state, 1);
        const castable = me.hand
          .map((oid) => state.objects[String(oid)])
          .filter(
            (o) =>
              o &&
              o.card_types.core_types.includes("Creature") &&
              (o.mana_cost.type === "Cost" ? o.mana_cost.generic : 0) <= untapped,
          )
          .sort(
            (a, b) =>
              (a.mana_cost.type === "Cost" ? a.mana_cost.generic : 0) -
              (b.mana_cost.type === "Cost" ? b.mana_cost.generic : 0),
          );
        if (castable.length > 0) {
          const c = castable[0];
          return { type: "CastSpell", data: { object_id: c.id, card_id: c.card_id, targets: [] } };
        }
        // …else pass and let the turn move on.
        return { type: "PassPriority" };
      }
      case "DeclareAttackers": {
        const valid = (wf.data as { valid_attacker_ids?: ObjectId[] }).valid_attacker_ids ?? [];
        if (valid.length === 0) return { type: "DeclareAttackers", data: { attacks: [] } };
        return {
          type: "DeclareAttackers",
          data: { attacks: valid.map((oid) => [oid, { Player: 0 }] as [ObjectId, AttackTarget]) },
        };
      }
      case "DeclareBlockers": {
        const wfData = wf.data as { valid_blocker_ids?: ObjectId[] };
        const attackers = state.combat?.attackers.map((a) => a.object_id) ?? [];
        const blockers = wfData.valid_blocker_ids ?? [];
        const assignments: [ObjectId, ObjectId][] = [];
        for (let i = 0; i < blockers.length && i < attackers.length; i++) {
          assignments.push([blockers[i], attackers[i]]);
        }
        return { type: "DeclareBlockers", data: { assignments } };
      }
      default:
        return null;
    }
  }

  dispose(): void {
    this.internal = null;
    this.initialized = false;
  }

  // ── Action application ────────────────────────────────────────────────

  private apply(internal: InternalState, action: GameAction, actor: PlayerId): void {
    const { state } = internal;
    const wf = state.waiting_for;

    if (action.type === "Concede") {
      if (!internal.gameOver) this.declareWinner(internal, actor === 0 ? 1 : 0);
      return;
    }

    if (internal.gameOver) return;

    if (wf.type === "MulliganDecision") {
      if (action.type !== "MulliganDecision") return;
      const choice = (action.data as { choice: { type: string } }).choice;
      const pending = (wf.data as { pending: PendingMulligan[] }).pending;
      const mine = pending.find((p) => p.player === actor);
      if (!mine) return;
      if (choice.type === "Mulligan") {
        mine.mulligan_count += 1;
        this.redrawHand(internal, actor, mine.mulligan_count);
        this.pushLog(0, "Untap", "Mulligan", [
          {
            type: "Text",
            value: `${this.seatName(actor)} takes a mulligan (now ${mine.mulligan_count}).`,
          },
        ]);
        // The seat stays pending: it must decide again on the fresh hand.
        const again = pending.map((p) => ({ ...p }));
        internal.mulligans = again;
        state.waiting_for = {
          type: "MulliganDecision",
          data: { pending: again, free_first_mulligan: true },
        };
        return;
      }
      const remaining = pending.filter((p) => p.player !== actor);
      internal.mulligans = remaining;
      if (remaining.length === 0) {
        this.startGame(internal);
      } else {
        state.waiting_for = {
          type: "MulliganDecision",
          data: { pending: remaining, free_first_mulligan: true },
        };
      }
      return;
    }

    if (wf.type === "GameOver") return;

    const wfPlayer = windowPlayer(wf);
    if (wfPlayer !== null && wfPlayer !== actor) return;

    switch (action.type) {
      case "PassPriority":
        if (wf.type !== "Priority") return;
        state.priority_pass_count += 1;
        if (state.stack.length > 0) {
          this.resolveTop(internal);
        } else {
          this.advancePhase(internal);
        }
        break;
      case "PlayLand": {
        if (wf.type !== "Priority" || actor !== state.active_player) return;
        const data = action.data as { object_id: ObjectId };
        const obj = state.objects[String(data.object_id)];
        const me = state.players[actor];
        if (
          !obj ||
          obj.owner !== actor ||
          obj.zone !== "Hand" ||
          !obj.card_types.core_types.includes("Land") ||
          state.lands_played_this_turn >= state.max_lands_per_turn ||
          !me.hand.includes(obj.id)
        )
          return;
        me.hand = me.hand.filter((id) => id !== obj.id);
        obj.zone = "Battlefield";
        obj.display_visible_to_viewer = true;
        obj.entered_battlefield_turn = state.turn_number;
        state.battlefield.push(obj.id);
        state.lands_played_this_turn += 1;
        this.pushLog(state.turn_number, state.phase, "PlayLand", [
          { type: "Text", value: `${this.seatName(actor)} plays ` },
          { type: "CardName", value: { name: obj.name, object_id: obj.id } },
          { type: "Text", value: "." },
        ]);
        break;
      }
      case "CastSpell": {
        if (wf.type !== "Priority") return;
        const data = action.data as { object_id: ObjectId };
        const obj = state.objects[String(data.object_id)];
        const me = state.players[actor];
        if (!obj || obj.zone !== "Hand" || !me.hand.includes(obj.id)) return;
        const cost = obj.mana_cost.type === "Cost" ? obj.mana_cost.generic : 0;
        const untapped = this.untappedLandObjects(state, actor);
        if (untapped.length < cost) return;
        const landsTapped = untapped.slice(0, cost);
        for (const land of landsTapped) land.tapped = true;
        // Surface the payment in the mana pool so the HUD's ManaPoolSummary
        // has something to read: the units float for the rest of the step and
        // the pool empties when the step ends (advancePhase above).
        for (const land of landsTapped) {
          me.mana_pool.mana.push({
            color: demoLandColor(land.name),
            source_id: land.id,
            pip_id: internal.pipId++,
            snow: false,
            restrictions: [],
          });
        }
        me.hand = me.hand.filter((id) => id !== obj.id);
        obj.controller = actor;
        obj.zone = "Stack";
        state.stack.push({
          id: internal.stackId++,
          source_id: obj.id,
          controller: actor,
          kind: { type: "Spell", data: { card_id: obj.card_id } },
        });
        state.has_pending_cast = true;
        this.pushLog(state.turn_number, state.phase, "CastSpell", [
          { type: "Text", value: `${this.seatName(actor)} casts ` },
          { type: "CardName", value: { name: obj.name, object_id: obj.id } },
          { type: "Text", value: "." },
        ]);
        break;
      }
      case "DeclareAttackers": {
        if (wf.type !== "DeclareAttackers") return;
        const data = action.data as { attacks: [ObjectId, AttackTarget][] };
        const valid = new Set(
          (wf.data as { valid_attacker_ids?: ObjectId[] }).valid_attacker_ids ?? [],
        );
        const attackers = [];
        for (const [oid, target] of data.attacks) {
          if (!valid.has(oid)) continue;
          const defending = "Player" in target ? target.Player : 1;
          attackers.push({
            object_id: oid,
            defending_player: defending,
            attack_target: target,
          });
        }
        state.combat = {
          attackers,
          blocker_assignments: {},
          blocker_to_attacker: {},
          blockers_declared_by: [],
        };
        if (attackers.length > 0) {
          const defender = actor === 0 ? 1 : 0;
          state.phase = "DeclareBlockers";
          state.waiting_for = {
            type: "DeclareBlockers",
            data: {
              player: defender,
              valid_blocker_ids: this.blockerIds(state, defender),
              valid_block_targets: {},
            },
          };
        } else {
          this.pushLog(state.turn_number, state.phase, "Combat", [
            { type: "Text", value: `${this.seatName(state.active_player)} declares no attackers.` },
          ]);
          this.enterPhase(state, "EndCombat");
        }
        break;
      }
      case "DeclareBlockers": {
        if (wf.type !== "DeclareBlockers") return;
        const data = action.data as { assignments: [ObjectId, ObjectId][] };
        const validBlockers = new Set(
          (wf.data as { valid_blocker_ids?: ObjectId[] }).valid_blocker_ids ?? [],
        );
        const combat = state.combat;
        if (!combat) return;
        const blockerAssignments: Record<string, ObjectId[]> = {};
        const blockerToAttacker: Record<string, ObjectId[]> = {};
        for (const [blocker, attacker] of data.assignments) {
          if (!validBlockers.has(blocker)) continue;
          if (!combat.attackers.some((a) => a.object_id === attacker)) continue;
          (blockerAssignments[String(attacker)] ??= []).push(blocker);
          (blockerToAttacker[String(blocker)] ??= []).push(attacker);
        }
        combat.blocker_assignments = blockerAssignments;
        combat.blocker_to_attacker = blockerToAttacker;
        combat.blockers_declared_by = [actor];
        this.pushLog(state.turn_number, state.phase, "Combat", [
          {
            type: "Text",
            value:
              Object.keys(blockerAssignments).length > 0
                ? `${this.seatName(actor)} declares blockers.`
                : `${this.seatName(actor)} declares no blockers.`,
          },
        ]);
        this.beginCombatDamage(state);
        break;
      }
      default:
        break;
    }
  }

  // ── Turn machine ──────────────────────────────────────────────────────

  private startGame(internal: InternalState): void {
    const { state } = internal;
    state.turn_number = 1;
    state.active_player = 0;
    this.pushLog(1, "Untap", "TurnStarted", [
      { type: "Text", value: "The game begins. You are active." },
    ]);
    this.enterPhase(state, "Untap");
  }

  private advancePhase(internal: InternalState): void {
    const { state } = internal;
    // Leaving the CombatDamage step: apply the damage the window held back
    // (the block-assignment arcs stay rendered until the creatures die here).
    if (state.phase === "CombatDamage") {
      const ended = this.dealCombatDamage(state);
      if (ended) return;
    }
    const idx = PHASES.indexOf(state.phase);
    const next = PHASES[(idx + 1) % PHASES.length];
    if (next === "Untap") {
      // Turn wrapped (Cleanup → Untap).
      state.turn_number += 1;
      state.active_player = state.active_player === 0 ? 1 : 0;
      state.players[state.active_player].turns_taken += 1;
      state.lands_played_this_turn = 0;
      state.priority_pass_count = 0;
      state.steps_started_this_turn = {};
      for (const p of state.players) p.has_drawn_this_turn = false;
      this.pushLog(state.turn_number, "Untap", "TurnStarted", [
        {
          type: "Text",
          value: `Turn ${state.turn_number} — ${this.seatName(state.active_player)} is active.`,
        },
      ]);
    }
    // CR 505.3: the mana pool empties as the step ends.
    for (const p of state.players) p.mana_pool.mana = [];
    this.enterPhase(state, next);
  }

  private enterPhase(state: GameState, phase: Phase): void {
    state.phase = phase;
    // The engine's own tally of steps begun this turn — the phase bar's
    // "done" underline reads exactly this (CR 500.11: skipped steps don't
    // count, but this machine runs every step it enters).
    state.steps_started_this_turn = {
      ...state.steps_started_this_turn,
      [phase]: (state.steps_started_this_turn?.[phase] ?? 0) + 1,
    };
    switch (phase) {
      case "Untap": {
        for (const oid of state.battlefield) {
          const o = state.objects[String(oid)];
          if (o && o.controller === state.active_player) o.tapped = false;
        }
        state.combat = null;
        this.enterPhase(state, "Upkeep");
        break;
      }
      case "Upkeep":
        this.enterPhase(state, "Draw");
        break;
      case "Draw": {
        const active = state.players[state.active_player];
        if (state.turn_number > 1) {
          if (active.library.length === 0) {
            // CR 704.5b: a player who must draw from an empty library loses.
            this.declareWinner(this.requireState(), state.active_player === 0 ? 1 : 0);
            return;
          }
          this.drawCards(this.requireState(), state.active_player, 1);
          active.has_drawn_this_turn = true;
          this.pushLog(state.turn_number, phase, "Draw", [
            { type: "Text", value: `${this.seatName(state.active_player)} draws a card.` },
          ]);
        }
        this.enterPhase(state, "PreCombatMain");
        break;
      }
      case "PreCombatMain":
      case "PostCombatMain":
        state.priority_player = state.active_player;
        state.waiting_for = { type: "Priority", data: { player: state.active_player } };
        break;
      case "BeginCombat":
        this.enterPhase(state, "DeclareAttackers");
        break;
      case "DeclareAttackers":
        state.priority_player = state.active_player;
        state.waiting_for = {
          type: "DeclareAttackers",
          data: { player: state.active_player, valid_attacker_ids: this.attackerIds(state) },
        };
        break;
      case "DeclareBlockers":
        // Reached only via the DeclareAttackers hand-off, which opens the
        // window itself; nothing to do here.
        break;
      case "CombatDamage":
        // Open the step's priority window; damage lands when it passes.
        this.beginCombatDamage(state);
        break;
      case "EndCombat":
        this.enterPhase(state, "PostCombatMain");
        break;
      case "End":
        this.enterPhase(state, "Cleanup");
        break;
      case "Cleanup": {
        const active = state.players[state.active_player];
        if (active.hand.length > 7) {
          const discards = active.hand.splice(7);
          for (const id of discards) {
            const o = state.objects[String(id)];
            if (o) {
              o.zone = "Graveyard";
              active.graveyard.push(id);
            }
          }
          this.pushLog(state.turn_number, phase, "Cleanup", [
            {
              type: "Text",
              value: `${this.seatName(state.active_player)} discards ${discards.length} card(s) down to seven.`,
            },
          ]);
        }
        for (const oid of state.battlefield) {
          const o = state.objects[String(oid)];
          if (o) o.damage_marked = 0;
        }
        const internal = this.requireState();
        if (internal.log.length > 80) internal.log = internal.log.slice(-80);
        // Wrap the turn: Cleanup → advancePhase walks into "Untap".
        this.advancePhase(internal);
        return;
      }
    }
  }

  // ── Combat ────────────────────────────────────────────────────────────

  private attackerIds(state: GameState): ObjectId[] {
    return state.battlefield
      .map((oid) => state.objects[String(oid)])
      .filter(
        (o) =>
          o &&
          o.controller === state.active_player &&
          o.card_types.core_types.includes("Creature") &&
          o.power !== null &&
          (o.entered_battlefield_turn === null ||
            o.entered_battlefield_turn < state.turn_number),
      )
      .map((o) => o.id);
  }

  private blockerIds(state: GameState, defender: PlayerId): ObjectId[] {
    return state.battlefield
      .map((oid) => state.objects[String(oid)])
      .filter(
        (o) =>
          o &&
          o.controller === defender &&
          o.card_types.core_types.includes("Creature") &&
          o.power !== null,
      )
      .map((o) => o.id);
  }

  /** Returns true when the game ended during damage. */
  /** Open the CombatDamage step: phase + priority window, damage withheld
   *  until the window passes (parity with the real engine's step pacing —
   *  gives the UI a frame to render the block-assignment arcs). */
  private beginCombatDamage(state: GameState): void {
    state.phase = "CombatDamage";
    state.steps_started_this_turn = {
      ...state.steps_started_this_turn,
      CombatDamage: (state.steps_started_this_turn?.["CombatDamage"] ?? 0) + 1,
    };
    state.waiting_for = { type: "Priority", data: { player: state.active_player } };
  }

  private dealCombatDamage(state: GameState): boolean {
    const combat = state.combat;
    if (!combat || combat.attackers.length === 0) return false;
    const deaths: GameObject[] = [];
    const markDeath = (o: GameObject) => {
      if (o.toughness !== null && o.damage_marked >= o.toughness && !deaths.includes(o)) {
        deaths.push(o);
      }
    };

    for (const attacker of combat.attackers) {
      const a = state.objects[String(attacker.object_id)];
      if (!a || a.zone !== "Battlefield") continue;
      const power = a.power ?? 0;
      const blockers = combat.blocker_assignments[String(attacker.object_id)] ?? [];
      if (blockers.length > 0) {
        // Attacker's full power hits the first blocker (simplified
        // assignment); every blocker deals its power back.
        const first = state.objects[String(blockers[0])];
        if (first && first.zone === "Battlefield") {
          first.damage_marked += power;
          markDeath(first);
        }
        for (const bid of blockers) {
          const b = state.objects[String(bid)];
          if (!b || b.zone !== "Battlefield") continue;
          a.damage_marked += b.power ?? 0;
          markDeath(a);
        }
      } else {
        const defender = state.players[attacker.defending_player];
        if (defender) defender.life -= power;
      }
    }

    for (const d of deaths) {
      if (d.zone !== "Battlefield") continue;
      d.zone = "Graveyard";
      d.damage_marked = 0;
      d.tapped = false;
      state.players[d.owner].graveyard.push(d.id);
      state.battlefield = state.battlefield.filter((id) => id !== d.id);
      this.pushLog(state.turn_number, state.phase, "SBA", [
        { type: "CardName", value: { name: d.name, object_id: d.id } },
        { type: "Text", value: " dies." },
      ]);
    }

    this.pushLog(state.turn_number, state.phase, "Combat", [
      { type: "Text", value: "Combat damage is dealt." },
    ]);

    for (const p of state.players) {
      if (p.life <= 0) {
        this.declareWinner(this.requireState(), p.id === 0 ? 1 : 0);
        return true;
      }
    }
    return false;
  }

  private declareWinner(internal: InternalState, winner: PlayerId): void {
    internal.gameOver = true;
    internal.state.waiting_for = { type: "GameOver", data: { winner } };
    this.pushLog(internal.state.turn_number, internal.state.phase, "GameOver", [
      { type: "Text", value: `${this.seatName(winner)} wins the game.` },
    ]);
  }

  // ── Helpers ───────────────────────────────────────────────────────────

  private resolveTop(internal: InternalState): void {
    const { state } = internal;
    const entry = state.stack.pop();
    if (!entry) return;
    const obj = state.objects[String(entry.source_id)];
    if (obj && obj.zone === "Stack") {
      obj.zone = "Battlefield";
      obj.display_visible_to_viewer = true;
      obj.entered_battlefield_turn = state.turn_number;
      state.battlefield.push(obj.id);
      this.pushLog(state.turn_number, state.phase, "Resolve", [
        { type: "CardName", value: { name: obj.name, object_id: obj.id } },
        { type: "Text", value: " resolves." },
      ]);
    }
    state.has_pending_cast = state.stack.length > 0;
  }

  private untappedLandObjects(state: GameState, player: PlayerId): GameObject[] {
    return state.battlefield
      .map((oid) => state.objects[String(oid)])
      .filter(
        (o) =>
          o &&
          o.controller === player &&
          o.card_types.core_types.includes("Land") &&
          !o.tapped,
      );
  }

  private untappedLands(state: GameState, player: PlayerId): number {
    return this.untappedLandObjects(state, player).length;
  }

  private drawCards(internal: InternalState, player: PlayerId, count: number): void {
    const p = internal.state.players[player];
    for (let i = 0; i < count; i++) {
      if (p.library.length === 0) break;
      const id = p.library.pop()!;
      const o = internal.state.objects[String(id)];
      if (o) {
        o.zone = "Hand";
        o.display_visible_to_viewer = player === 0 ? true : false;
      }
      p.hand.push(id);
    }
  }

  private redrawHand(internal: InternalState, player: PlayerId, mulliganCount: number): void {
    const state = internal.state;
    const p = state.players[player];
    for (const id of p.hand) {
      const o = state.objects[String(id)];
      if (o) {
        o.zone = "Library";
        o.display_visible_to_viewer = undefined;
      }
      p.library.push(id);
    }
    p.hand = [];
    const rng = mulberry32((state.rng_seed + p.id * 9973 + mulliganCount) >>> 0);
    for (let i = p.library.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [p.library[i], p.library[j]] = [p.library[j], p.library[i]];
    }
    this.drawCards(internal, player, 7);
  }

  private seatName(pid: PlayerId): string {
    return pid === 0 ? "You" : "Opponent";
  }

  private pushLog(
    turn: number,
    phase: Phase,
    category: string,
    segments: GameLogEntry["segments"],
  ): void {
    const internal = this.internal;
    if (!internal) return;
    internal.log.push({ seq: internal.log.length + 1, turn, phase, category, segments });
  }
}
