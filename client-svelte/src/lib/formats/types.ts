/**
 * Format vocabulary for the setup surface (port of the relevant slices of
 * `adapter/types.ts`): the engine's registry shape, rendered synchronously
 * before any WASM module exists — same contract React's `data/formatRegistry.ts`
 * relies on. Structural superset of `lib/engine/types.ts`'s FormatConfig (the
 * demo engine ignores the extra fields).
 */

export type BuiltInGameFormat =
  | "Standard"
  | "Commander"
  | "Pioneer"
  | "Modern"
  | "Premodern"
  | "Legacy"
  | "Vintage"
  | "Historic"
  | "Timeless"
  | "Pauper"
  | "PauperCommander"
  | "DuelCommander"
  | "TinyLeaders"
  | "Oathbreaker"
  | "Brawl"
  | "HistoricBrawl"
  | "FreeForAll"
  | "TwoHeadedGiant"
  | "TwoHeadedGiantCommander"
  | "Archenemy"
  | "ArchenemyCommander"
  | "Planechase"
  | "PlanechaseCommander"
  | "Limited"
  | "Momir"
  | "Horde"
  | "CommanderDraft"
  | "Freeform"
  | "FreeformCommander"
  | "Dandan";

/** Wire form of `GameFormat::Custom(CustomFormatId)` — the literal "Custom:5". */
export type CustomGameFormat = `Custom:${number}`;

export type GameFormat = BuiltInGameFormat | CustomGameFormat;

export type FormatGroup = "Constructed" | "Commander" | "Multiplayer" | "Limited";

export type MatchType = "Bo1" | "Bo3";

/** CR 732.2a combo (infinite-loop) detector opt-in; immutable once a game starts. */
export type LoopDetectionMode = { type: "Off" } | { type: "Interactive" };

/** The largest value an engine `u8` field holds. */
export const U8_MAX = 255;

export type SideboardPolicy =
  | { type: "Forbidden" }
  | { type: "Limited"; data: number }
  | { type: "Unlimited" };

export type DeckSizeRule =
  | { type: "Minimum"; data: number }
  | { type: "Exactly"; data: number };

export type DeckSizeOrigin = "Registry" | "DraftSession";

export type DeckCopyLimit =
  | { type: "Unlimited" }
  | { type: "UpTo"; data: number };

export interface RangeOfInfluenceConfig {
  default_range: number;
  player_overrides: Record<string, number>;
}

/** CR 702.139a companion slot (engine `CompanionSlot`). */
export type CompanionSlot =
  | { type: "SideboardOnly" }
  | { type: "CommanderFamily" }
  | { type: "LimitedPool" };

export interface FormatConfig {
  format: GameFormat;
  starting_life: number;
  min_players: number;
  max_players: number;
  deck_size: DeckSizeRule;
  deck_size_origin?: DeckSizeOrigin;
  singleton: boolean;
  command_zone: boolean;
  commander_damage_threshold: number | null;
  poison_counter_threshold: number | null;
  range_of_influence: RangeOfInfluenceConfig | null;
  team_based: boolean;
  sideboard_policy: SideboardPolicy;
  uses_commander: boolean;
  supplies_fixed_deck?: boolean;
  default_deck_copy_limit: DeckCopyLimit;
  /** Configured archenemy seat; absent outside Archenemy/Horde. */
  archenemy_player?: number | null;
  /** Per-deck Horde rules; present only for `GameFormat.Horde`. */
  horde_ruleset?: HordeRuleset | null;
  allow_debug_actions: boolean;
}

export interface FormatMetadata {
  format: GameFormat;
  label: string;
  short_label: string;
  description: string;
  group: FormatGroup;
  legality_key: string | null;
  companion_slot: CompanionSlot;
  default_config: FormatConfig;
}

// ── Challenge decks (Horde) ─────────────────────────────────────────────

export type ChallengeDeck = "CybermanHorde" | "DndHorde" | string;

export interface HordeRuleset {
  challenge_deck: ChallengeDeck;
  co_horde_decks?: ChallengeDeck[];
  [key: string]: unknown;
}

export interface ChallengeDeckMetadata {
  deck: ChallengeDeck;
  label: string;
  short_label: string;
  description: string;
  default_ruleset: HordeRuleset;
  resolved_config: FormatConfig;
  rules: RuleSummaryLine[];
}

export interface RuleSummaryLine {
  /** Short category label, e.g. "Waves", "Survivor life", "Setup". */
  label: string;
  /** This deck's behavior for that category, human-readable. */
  detail: string;
}
