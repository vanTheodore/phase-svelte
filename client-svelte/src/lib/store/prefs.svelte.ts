import { setLanguage as setI18nLocale } from "../i18n/locale.svelte";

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
