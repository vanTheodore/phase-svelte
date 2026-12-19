import { setLanguage as setI18nLocale } from "../i18n/locale.svelte";
import type { ChallengeDeck, GameFormat, LoopDetectionMode, MatchType } from "../formats/types";
import { DEFAULT_CHALLENGE_DECK } from "../formats/challengeDeckRegistry";

/**
 * Preferences store — Svelte twin of React's `stores/preferencesStore.ts`.
 *
 * Persists to the same `phase-preferences` localStorage record React uses
 * (`{ state: {...}, version: 42 }`, zustand shape) so a browser profile
 * shared between the two clients keeps one settings state. Only the fields
 * the settings modal (and the board chrome) actually bind are modeled here;
 * React hydrates missing keys from its own defaults, and this store fills
 * gaps from `DEFAULTS` the same way.
 */

export type CardSize = "small" | "medium" | "large";
export type ZoneCollapseMode = "auto" | "on" | "off";
export type CommandZoneDisplay = "auto" | "inline" | "compact";
export type SpellPaymentMode = "auto" | "autoExceptSacrificialMana" | "manual";
export type VfxQuality = "full" | "reduced" | "minimal";
export type CardAnimationStyle = "webgl" | "classic";
export type MultiplayerBoardLayout = "auto" | "focused" | "split";
export type CardPreviewMode = "follow" | "side" | "shift";
export type DraftCardPreviewMode = "none" | CardPreviewMode;
export type PriorityPassingMode = "Standard" | "SkipLowUseWindows";

// ── Setup-surface preferences (React preferencesStore twins) ────────────
/** Literal sentinel for "any deck" in AI deck selection (AI_DECK_RANDOM). */
export const AI_DECK_RANDOM = "Random" as const;
export type AiDeckSelection = typeof AI_DECK_RANDOM | string;
export const AI_DIFFICULTIES = [
  { id: "VeryEasy" },
  { id: "Easy" },
  { id: "Medium" },
  { id: "Hard" },
  { id: "VeryHard" },
] as const;
export type SelectableAiDifficulty = (typeof AI_DIFFICULTIES)[number]["id"];
/** Engine difficulty contract: the selectable levels plus table-wide "CEDH". */
export type AIDifficulty = SelectableAiDifficulty | "CEDH";
export const DEFAULT_AI_DIFFICULTY: AIDifficulty = "Medium";
export interface AiSeatPref {
  difficulty: AIDifficulty;
  deckId: AiDeckSelection;
}
function defaultAiSeat(): AiSeatPref {
  return { difficulty: DEFAULT_AI_DIFFICULTY, deckId: AI_DECK_RANDOM };
}
/** Any deck archetype the Random-pool filter can name (engineRuntime). */
export type AiArchetypeFilter =
  | "Any"
  | "Aggro"
  | "Midrange"
  | "Control"
  | "Combo"
  | "Ramp";
export const DEFAULT_AI_COVERAGE_FLOOR = 90;
export type CommanderBracket = 1 | 2 | 3 | 4 | 5;

export const CARD_PREVIEW_HOVER_DELAY_MIN = 0;
export const CARD_PREVIEW_HOVER_DELAY_MAX = 1000;
export const CARD_PREVIEW_HOVER_DELAY_STEP = 50;

// animation/types.ts
export const ANIMATION_SPEED_DEFAULT = 1.0;
export const ANIMATION_SPEED_MIN = 0;
export const ANIMATION_SPEED_MAX = 2;
export const ANIMATION_SPEED_STEP = 0.05;
export const PACING_DEFAULT = 1.0;
export const PACING_MIN = 0;
export const PACING_MAX = 2;
export const PACING_STEP = 0.05;
export const PACING_CATEGORIES = [
  "combat",
  "triggers",
  "lands",
  "spells",
  "general",
] as const;
export type PacingCategory = (typeof PACING_CATEGORIES)[number];

function defaultPacingMultipliers(): Record<PacingCategory, number> {
  return {
    combat: PACING_DEFAULT,
    triggers: PACING_DEFAULT,
    lands: PACING_DEFAULT,
    spells: PACING_DEFAULT,
    general: PACING_DEFAULT,
  };
}

interface PreferencesState {
  language: string;
  cardSize: CardSize;
  boardBackground: string;
  customBackgroundUrl: string;
  vfxQuality: VfxQuality;
  cardAnimationStyle: CardAnimationStyle;
  animationSpeedMultiplier: number;
  pacingMultipliers: Record<PacingCategory, number>;
  priorityPassingMode: PriorityPassingMode;
  priorityAlertVisual: boolean;
  priorityAlertSound: boolean;
  priorityAlertTitle: boolean;
  unCardActionsEnabled: boolean;
  confirmActivations: boolean;
  experimentalTournamentsEnabled: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  masterMuted: boolean;
  audioThemeId: string;
  customThemeUrls: { id: string; url: string }[];
  commandZoneDisplay: CommandZoneDisplay;
  collapseLands: ZoneCollapseMode;
  collapseSupport: ZoneCollapseMode;
  spellPaymentMode: SpellPaymentMode;
  showKeywordStrip: boolean;
  battlefieldPeekOnHover: boolean;
  cardPreviewMode: CardPreviewMode;
  draftCardPreviewMode: DraftCardPreviewMode;
  draftDoubleClickConfirmPick: boolean;
  cardPreviewHoverDelayMs: number;
  showCardPreviewFooter: boolean;
  showOwnerPrintings: boolean;
  showFoilEffects: boolean;
  showOpponentsSleeves: boolean;
  defaultSleeve: unknown;
  multiplayerBoardLayout: MultiplayerBoardLayout;
  artChain: unknown[];
  artOverrides: Record<string, unknown>;
  telemetryEnabled: boolean;
  nativeEngineEnabled: boolean;
  displayName: string;
  // Setup surface (React: lastFormat/lastMatchType/lastPlayerCount,
  // lastLoopDetection, hordeChallengeDeck, aiSeats, cedhMode, pool filters).
  aiSeats: AiSeatPref[];
  cedhMode: boolean;
  hordeChallengeDeck: ChallengeDeck;
  aiArchetypeFilter: AiArchetypeFilter;
  aiCoverageFloor: number;
  aiBracketFilter: CommanderBracket[];
  /** Shape-only until the Random-pool subsystem lands; pass-through today. */
  aiPoolSelection: unknown;
  lastFormat: GameFormat | null;
  lastMatchType: MatchType;
  lastLoopDetection: LoopDetectionMode;
  lastPlayerCount: number;
}

function buildDefaults(): PreferencesState {
  return {
    language: "en",
    cardSize: "medium",
    boardBackground: "auto-wubrg",
    customBackgroundUrl: "",
    vfxQuality: "full",
    cardAnimationStyle: "webgl",
    animationSpeedMultiplier: ANIMATION_SPEED_DEFAULT,
    pacingMultipliers: defaultPacingMultipliers(),
    priorityPassingMode: "Standard",
    priorityAlertVisual: true,
    priorityAlertSound: true,
    priorityAlertTitle: true,
    unCardActionsEnabled: false,
    confirmActivations: false,
    experimentalTournamentsEnabled: false,
    masterVolume: 100,
    sfxVolume: 70,
    musicVolume: 40,
    masterMuted: false,
    audioThemeId: "planeswalker",
    customThemeUrls: [],
    commandZoneDisplay: "auto",
    collapseLands: "auto",
    collapseSupport: "auto",
    spellPaymentMode: "auto",
    showKeywordStrip: true,
    battlefieldPeekOnHover: true,
    cardPreviewMode: "follow",
    draftCardPreviewMode: "none",
    draftDoubleClickConfirmPick: true,
    cardPreviewHoverDelayMs: 0,
    showCardPreviewFooter: true,
    showOwnerPrintings: true,
    showFoilEffects: true,
    showOpponentsSleeves: true,
    defaultSleeve: null,
    multiplayerBoardLayout: "auto",
    artChain: [],
    artOverrides: {},
    telemetryEnabled: true,
    nativeEngineEnabled: true,
    displayName: "",
    aiSeats: [defaultAiSeat()],
    cedhMode: false,
    hordeChallengeDeck: DEFAULT_CHALLENGE_DECK,
    aiArchetypeFilter: "Any",
    aiCoverageFloor: DEFAULT_AI_COVERAGE_FLOOR,
    aiBracketFilter: [],
    aiPoolSelection: {},
    lastFormat: null,
    lastMatchType: "Bo1",
    lastLoopDetection: { type: "Off" },
    lastPlayerCount: 2,
  };
}

const STORAGE_KEY = "phase-preferences";
const VERSION = 42;

function load(): PreferencesState {
  const defaults = buildDefaults();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as { state?: Partial<PreferencesState> };
    const state = parsed.state ?? (parsed as Partial<PreferencesState>);
    return { ...defaults, ...state, pacingMultipliers: { ...defaults.pacingMultipliers, ...(state.pacingMultipliers ?? {}) } };
  } catch {
    return defaults;
  }
}

let state = $state<PreferencesState>(load());

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: VERSION }));
  } catch {
    // Quota/private mode — settings still apply for this session.
  }
}

function patch(next: Partial<PreferencesState>): void {
  state = { ...state, ...next };
  persist();
}

export const prefs = {
  get current() {
    return state;
  },

  // — Language (drives Paraglide + <html lang>) —
  setLanguage(language: string) {
    setI18nLocale(language);
    patch({ language });
  },

  // Generic field setters used by the modal.
  set<K extends keyof PreferencesState>(key: K, value: PreferencesState[K]) {
    patch({ [key]: value } as Partial<PreferencesState>);
  },

  setPacingMultiplier(category: PacingCategory, value: number) {
    patch({ pacingMultipliers: { ...state.pacingMultipliers, [category]: value } });
  },

  resetPacing() {
    patch({
      animationSpeedMultiplier: ANIMATION_SPEED_DEFAULT,
      pacingMultipliers: defaultPacingMultipliers(),
    });
  },

  resetAll() {
    state = buildDefaults();
    persist();
  },

  // — Setup surface —
  /** Grow or shrink `aiSeats` to `count` slots (React ensureAiSeatCount). */
  ensureAiSeatCount(count: number) {
    if (count < 1 || state.aiSeats.length === count) return;
    const next = state.aiSeats.slice(0, count);
    while (next.length < count) next.push(defaultAiSeat());
    patch({ aiSeats: next });
  },
  setAiSeatDifficulty(index: number, difficulty: AIDifficulty) {
    if (index < 0 || index >= state.aiSeats.length) return;
    const next = state.aiSeats.slice();
    next[index] = { ...next[index], difficulty };
    patch({ aiSeats: next });
  },
  setAiSeatDeckId(index: number, deckId: AiDeckSelection) {
    if (index < 0 || index >= state.aiSeats.length) return;
    const next = state.aiSeats.slice();
    next[index] = { ...next[index], deckId };
    patch({ aiSeats: next });
  },
  setCedhMode(enabled: boolean) {
    patch({ cedhMode: enabled });
  },
  setHordeChallengeDeck(deck: ChallengeDeck) {
    patch({ hordeChallengeDeck: deck });
  },
  setAiArchetypeFilter(filter: AiArchetypeFilter) {
    patch({ aiArchetypeFilter: filter });
  },
  setAiCoverageFloor(floor: number) {
    patch({ aiCoverageFloor: floor });
  },
  setAiBracketFilter(brackets: CommanderBracket[]) {
    patch({ aiBracketFilter: brackets });
  },
  setLastFormat(format: GameFormat) {
    patch({ lastFormat: format });
  },
  setLastMatchType(matchType: MatchType) {
    patch({ lastMatchType: matchType });
  },
  setLastLoopDetection(mode: LoopDetectionMode) {
    patch({ lastLoopDetection: mode });
  },
  setLastPlayerCount(count: number) {
    patch({ lastPlayerCount: count });
  },
};

/** Settings-modal visibility — GameMenu opens it, the shell closes it. */
let settingsOpen = $state(false);
export const settings = {
  get isOpen() {
    return settingsOpen;
  },
  open() {
    settingsOpen = true;
  },
  close() {
    settingsOpen = false;
  },
};
