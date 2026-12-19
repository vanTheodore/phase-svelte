/**
 * Saved-deck readers the setup page touches (port slices of
 * `components/menu/deckHelpers.ts`, `constants/storage.ts` and
 * `services/cedhLock.ts`'s bracket lookup). The deck subsystem (storage
 * writes, compat scans, card art) is not migrated yet — no deck record is
 * ever written by this port, so every reader answers its empty-storage
 * result exactly as React does on a fresh profile.
 */

import { isCommanderBracket, type CommanderBracket } from "../bracket";
import { isRandomDeckSelection } from "./storage";

export const ACTIVE_DECK_KEY = "phase-active-deck";

const STORAGE_KEY_PREFIX = "phase-deck:";

/** The active deck remembered from the last session (localStorage). */
export function loadActiveDeckName(): string | null {
  try {
    return localStorage.getItem(ACTIVE_DECK_KEY);
  } catch {
    return null;
  }
}

export function saveActiveDeckName(name: string): void {
  try {
    localStorage.setItem(ACTIVE_DECK_KEY, name);
  } catch {
    /* storage unavailable — the selection lives for this session only */
  }
}

/** Bracket sidecar of a saved deck; null when absent/untagged/missing. */
export function loadSavedDeckBracket(deckName: string): CommanderBracket | null {
  if (isRandomDeckSelection(deckName)) return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + deckName);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { bracket?: unknown };
    return isCommanderBracket(parsed.bracket) ? parsed.bracket : null;
  } catch {
    return null;
  }
}

/** Color-identity pips for the deck preview; null when the deck is unknown. */
export function getDeckColorIdentityPips(colors: string[] | null): string[] | null {
  if (colors === null) return null;
  return colors.length > 0 ? colors : ["C"];
}

/** Card count of a saved deck; 0 when it does not exist. */
export function getDeckCardCount(_deckName: string): number {
  return 0;
}

/** Representative card art identity for the deck preview; null when unknown. */
export function getRepresentativeDeckVisual(_deckName: string): { name: string } | null {
  return null;
}
