/**
 * Engine wire types — ported subset of `client/src/adapter/types.ts`.
 *
 * The React client carries a 7469-line types file; this port keeps the
 * surface the display layer actually reads so the Svelte app typechecks
 * against the same wire contract the Rust engine emits. When the real WASM
 * engine is wired in (see engine/README.md), widen these from the original
 * file rather than inventing fields.
 */

// ── Identifiers ──────────────────────────────────────────────────────────

export type ObjectId = number;
export type CardId = number;
export type PlayerId = number;

export const HIDDEN_CARD_NAME = "Hidden Card";

// ── Phases / zones ───────────────────────────────────────────────────────

export type Phase =
  | "Untap"
  | "Upkeep"
  | "Draw"
  | "PreCombatMain"
  | "BeginCombat"
  | "DeclareAttackers"
  | "DeclareBlockers"
  | "CombatDamage"
  | "EndCombat"
  | "PostCombatMain"
  | "End"
  | "Cleanup";

export const PHASES: Phase[] = [
  "Untap",
  "Upkeep",
  "Draw",
  "PreCombatMain",
  "BeginCombat",
  "DeclareAttackers",
  "DeclareBlockers",
  "CombatDamage",
  "EndCombat",
  "PostCombatMain",
  "End",
  "Cleanup",
];

export type Zone =
  | "Library"
  | "Hand"
  | "Battlefield"
  | "Graveyard"
  | "Stack"
  | "Exile"
  | "Command";

// ── Mana ─────────────────────────────────────────────────────────────────

export type ManaColor = "White" | "Blue" | "Black" | "Red" | "Green";
export type ManaType = "White" | "Blue" | "Black" | "Red" | "Green" | "Colorless";

// Mirrors `crate::types::mana::ManaRestriction` (externally-tagged serde:
// unit variants serialize as bare strings, data variants as
// `{ VariantName: payload }`). `KeywordKind` is the engine's large unit-only
// keyword enum — serialized as a bare keyword string (e.g. "Flashback").
export type KeywordKind = string;

export type Comparator = "GT" | "LT" | "GE" | "LE" | "EQ" | "NE";

export type AbilityActivationScope = "OfSpellType" | "Any" | "AnyNonSpellPayment";

export type AbilityTag = {
  type:
    | "Boast"
    | "Evolve"
    | "Exhaust"
    | "Outlast"
    | "Cycling"
    | "Backup"
    | "PowerUp"
    | "Equip"
    | "Augment";
};

export type ZoneSpendPolarity = "From" | "NotFrom";

export type ZoneSpend = Zone | { zone: Zone; polarity?: ZoneSpendPolarity };

export type SpellCostCriterion =
  | { ManaValue: { comparator: Comparator; value: number } }
  | "HasXInCost";

export type SpecialAction =
  | "CompanionToHand"
  | "UnlockDoor"
  | "Plot"
  | "TurnFaceUp"
  | "RollPlanarDie"
  | "EndContinuousEffect"
  | "Foretell"
  | "Suspend";

// CR 106.6: a static property of the spell a restricted mana may be spent on.
export type SpellProperty =
  | "Commander"
  | "NotOwnedByCaster"
  | "NoAbilities"
  | "WithoutXInManaCost";

export type ManaRestriction =
  | "OnlyForSpell"
  | { OnlyForSpellType: string }
  | { OnlyForCreatureType: string }
  | {
      OnlyForTypeSpellsOrAbilities: {
        spell_type: string;
        ability: AbilityActivationScope;
      };
    }
  | { OnlyForTaggedActivation: AbilityTag }
  | { OnlyForSpellWithKeywordKind: KeywordKind }
  | { OnlyForSpellWithKeywordKindFromZone: [KeywordKind, Zone] }
  | { OnlyForSpellWithManaValue: { comparator: Comparator; value: number } }
  | {
      OnlyForSpellMatchingCostCriteria: {
        spell_type?: string;
        criteria: SpellCostCriterion[];
      };
    }
  | { OnlyForSpellWithColorCount: { comparator: Comparator; count: number } }
  | { OnlyForSpellColor: ManaColor }
  | { OnlyForSpellFromZone: ZoneSpend }
  | { CannotCastSpellFromZone: Zone }
  | "OnlyForFaceDownSpell"
  | { OnlyForSpellProperty: SpellProperty }
  | "OnlyForActivation"
  | "OnlyForXCosts"
  | { OnlyForAny: ManaRestriction[] }
  | { OnlyForSpecialAction: SpecialAction }
  | "Impossible"
  // Internal convoke-tap marker — never surfaced to the player.
  | "ConvokePayment";

// CR 106.6: properties this mana grants to the spell it is spent on.
// `keyword` is the engine's bare serialized keyword string.
export type ManaSpellGrant =
  | "CantBeCountered"
  | {
      AddKeywordUntilEndOfTurn: {
        keyword: string;
        restriction?: ManaRestriction | null;
      };
    };

export interface ManaUnit {
  color: ManaType;
  source_id: ObjectId;
  // CR 118.3a: stable per-unit id used to pin which pool unit pays a cost.
  // `0` is the unstamped sentinel (convoke markers / detached preview pools).
  pip_id: number;
  snow: boolean;
  restrictions: ManaRestriction[];
  // Absent when empty (serde default).
  grants?: ManaSpellGrant[];
}

export interface ManaPool {
  mana: ManaUnit[];
}

// ── Phase stops (auto-pass preferences) ────────────────────────────────

/** Turn-direction scope for a phase stop (mirrors engine `PhaseStopScope`). */
export type PhaseStopScope = "AllTurns" | "OwnTurn" | "OpponentsTurns";

/** A standing auto-pass preference for one step (mirrors engine `PhaseStop`). */
export interface PhaseStop {
  phase: Phase;
  scope: PhaseStopScope;
}

export type ManaCostShard = string;

export type ManaCost =
  | { type: "NoCost" }
  | { type: "Cost"; shards: ManaCostShard[]; generic: number }
  | { type: "SelfManaCost" }
  | { type: "SelfManaValue" }
  | { type: "SelfManaCostReduced"; reduction: number };

// ── Card typing ──────────────────────────────────────────────────────────

export interface CardType {
  supertypes: string[];
  core_types: string[];
  subtypes: string[];
}

export type CounterType = "P1P1" | "M1M1" | "loyalty" | "lore" | "stun" | (string & {});

export type AttachTarget =
  | { type: "Object"; data: ObjectId }
  | { type: "Player"; data: PlayerId };

export type PhaseStatus = "PhasedIn" | "PhasedOut" | (string & {});

// ── Objects ──────────────────────────────────────────────────────────────

export interface GameObject {
  id: ObjectId;
  card_id: CardId;
  owner: PlayerId;
  controller: PlayerId;
  zone: Zone;
  /** Engine-projected identity visibility for the current viewer. */
  display_visible_to_viewer?: boolean;
  tapped: boolean;
  face_down: boolean;
  face_down_cause?: string | null;
  flipped: boolean;
  transformed: boolean;
  damage_marked: number;
  dealt_deathtouch_damage: boolean;
  attached_to: AttachTarget | null;
  attachments: ObjectId[];
  paired_with?: ObjectId | null;
  counters: Partial<Record<CounterType, number>>;
  name: string;
  power: number | null;
  toughness: number | null;
  loyalty: number | null;
  card_types: CardType;
  mana_cost: ManaCost;
  keywords: string[];
  abilities: unknown[];
  trigger_definitions: unknown[];
  replacement_definitions: unknown[];
  static_definitions: unknown[];
  color: ManaColor[];
  base_power: number | null;
  base_toughness: number | null;
  base_keywords: string[];
  base_color: ManaColor[];
  timestamp: number;
  incarnation?: number;
  entered_battlefield_turn: number | null;
  is_token?: boolean;
  display_source?: "Card" | "Token";
  phase_status?: PhaseStatus;
  is_commander?: boolean;
  has_summoning_sickness?: boolean;
  token_rules_text?: string;
}

// ── Players ──────────────────────────────────────────────────────────────

export interface Player {
  id: PlayerId;
  life: number;
  has_no_life_total?: boolean;
  poison_counters: number;
  mana_pool: ManaPool;
  library: ObjectId[];
  hand: ObjectId[];
  graveyard: ObjectId[];
  has_drawn_this_turn: boolean;
  lands_played_this_turn: number;
  turns_taken: number;
  energy?: number;
}

// ── Stack / combat ───────────────────────────────────────────────────────

export type ResolvedAbility = Record<string, unknown>;

export type StackEntryKind =
  | { type: "Spell"; data: { card_id: CardId; ability?: ResolvedAbility } }
  | { type: "ActivatedAbility"; data: { source_id: ObjectId; ability: ResolvedAbility } }
  | { type: "TriggeredAbility"; data: { source_id: ObjectId; ability: ResolvedAbility; description?: string } }
  | { type: string; data?: Record<string, unknown> };

export interface StackEntry {
  id: ObjectId;
  source_id: ObjectId;
  controller: PlayerId;
  kind: StackEntryKind;
}

export type AttackTarget =
  | { Player: PlayerId }
  | { Object: ObjectId }
  | { type: string; data?: unknown };

export interface AttackerInfo {
  object_id: ObjectId;
  defending_player: PlayerId;
  attack_target: AttackTarget;
  band_id?: number | null;
}

export interface CombatState {
  attackers: AttackerInfo[];
  blocker_assignments: Record<string, ObjectId[]>;
  blocker_to_attacker: Record<string, ObjectId[]>;
  blockers_declared_by: PlayerId[];
}

// ── WaitingFor ───────────────────────────────────────────────────────────

export type WaitingFor =
  | { type: "Priority"; data: { player: PlayerId } }
  | { type: "MulliganDecision"; data: { pending: { player: PlayerId; mulligan_count: number }[]; free_first_mulligan: boolean } }
  | { type: "DeclareAttackers"; data: { player: PlayerId; valid_attacker_ids: ObjectId[]; valid_attack_targets?: AttackTarget[] } }
  | { type: "DeclareBlockers"; data: { player: PlayerId; valid_blocker_ids: ObjectId[]; valid_block_targets: Record<string, ObjectId[]> } }
  | { type: "TargetSelection"; data: { player: PlayerId; target_slots: unknown[] } }
  | { type: "GameOver"; data: { winner: PlayerId | null } }
  | { type: string; data?: Record<string, any> };

// ── Game log ─────────────────────────────────────────────────────────────

export type LogCategory = string;

export type LogSegment =
  | { type: "Text"; value: string }
  | { type: "CardName"; value: { name: string; object_id: ObjectId } }
  | { type: "PlayerName"; value: { name: string; player_id: PlayerId } }
  | { type: "Number"; value: number }
  | { type: "Mana"; value: string }
  | { type: "Zone"; value: Zone }
  | { type: "Keyword"; value: string };

export interface GameLogEntry {
  seq: number;
  game_number?: number;
  turn: number;
  phase: Phase;
  category: LogCategory;
  segments: LogSegment[];
}

// ── Game state ───────────────────────────────────────────────────────────

export interface GameState {
  /**
   * Engine tally of how many times each step began this turn — the one
   * progress authority the phase bar's "done" underline reads; omitted from
   * the wire while empty.
   */
  steps_started_this_turn?: Partial<Record<Phase, number>>;
  turn_number: number;
  active_player: PlayerId;
  phase: Phase;
  players: Player[];
  priority_player: PlayerId;
  objects: Record<string, GameObject>;
  next_object_id: number;
  battlefield: ObjectId[];
  stack: StackEntry[];
  exile: ObjectId[];
  rng_seed: number;
  combat: CombatState | null;
  waiting_for: WaitingFor;
  has_pending_cast: boolean;
  lands_played_this_turn: number;
  max_lands_per_turn: number;
  priority_pass_count: number;
  pending_replacement: unknown | null;
  layers_dirty: boolean;
  next_timestamp: number;
}

// ── Legal actions / snapshot ─────────────────────────────────────────────

export type GameAction =
  | { type: "PassPriority" }
  | { type: "PlayLand"; data: { object_id: ObjectId; card_id: CardId } }
  | { type: "CastSpell"; data: { object_id: ObjectId; card_id: CardId; targets: ObjectId[] } }
  | { type: "DeclareAttackers"; data: { attacks: [ObjectId, AttackTarget][] } }
  | { type: "DeclareBlockers"; data: { assignments: [ObjectId, ObjectId][] } }
  | { type: "MulliganDecision"; data: { choice: { type: "Keep" } | { type: "Mulligan"; data?: { bottom_count?: number } } } }
  | { type: "SetPhaseStops"; data: { stops: PhaseStop[] } }
  | { type: string; data?: Record<string, any> };

export interface LegalActionsResult {
  actions: GameAction[];
  autoPassRecommended: boolean;
  spellCosts?: Record<string, ManaCost>;
  legalActionsByObject?: Record<string, GameAction[]>;
}

export interface EngineSnapshot {
  state: GameState;
  legalResult: LegalActionsResult;
  seq: number;
}

export interface SubmitResult {
  events: GameEvent[];
  log_entries?: GameLogEntry[];
}

export type GameEvent =
  | { type: "GameStarted" }
  | { type: "TurnStarted"; data: { player_id: PlayerId; turn_number: number } }
  | { type: string; data?: any };

// ── Adapter contract ─────────────────────────────────────────────────────

export interface FormatConfig {
  format: string;
  starting_life: number;
  min_players: number;
  max_players: number;
  singleton: boolean;
  command_zone: boolean;
  commander_damage_threshold: number | null;
  team_based: boolean;
  uses_commander: boolean;
}

export interface MatchConfig {
  match_type: string;
}

/** Trusted persistence envelope emitted by the engine worker (React parity:
 *  `TrustedGameStateEnvelope` in adapter/types.ts). */
export interface TrustedGameStateEnvelope {
  state: GameState;
  precast_shortcut_runtime?: unknown;
}

/** A legacy raw save or the trusted envelope — the shape external imports
 *  (Load Game State) admit. */
export type PersistedGameState = GameState | TrustedGameStateEnvelope;

export interface EngineAdapter {
  initialize(): Promise<void>;
  initializeGame(
    deckData?: unknown,
    formatConfig?: FormatConfig,
    playerCount?: number,
    matchConfig?: MatchConfig,
    firstPlayer?: number,
  ): Promise<SubmitResult> | SubmitResult;
  /** Admit an external snapshot (Load Game State / Debug Panel). Optional:
   *  transports without a restore path omit it. */
  restoreState?(persisted: PersistedGameState, source: "external"): Promise<void> | void;
  submitAction(action: GameAction, actor: PlayerId): Promise<SubmitResult>;
  getState(): Promise<GameState>;
  getLegalActions(): Promise<LegalActionsResult>;
  getSnapshot(): Promise<EngineSnapshot>;
  /** Recent engine log entries for the HUD (optional; transports that only
   *  deliver logs via SubmitResult omit it). */
  getLog?(): GameLogEntry[];
  dispose(): void;
}

/** Default two-player free-for-all format used by the demo engine. */
export function defaultFormatConfig(): FormatConfig {
  return {
    format: "Standard",
    starting_life: 20,
    min_players: 2,
    max_players: 2,
    singleton: false,
    command_zone: false,
    commander_damage_threshold: null,
    team_based: false,
    uses_commander: false,
  };
}
