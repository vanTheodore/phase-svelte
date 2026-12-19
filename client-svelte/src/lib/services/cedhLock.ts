/** cEDH lock rules (port of `services/cedhLock.ts` setup surface). */
import type { CommanderBracket } from "../bracket";
import type { AIDifficulty } from "../store/prefs.svelte";

/** The bracket tier whose decks are cEDH-legal (bracket 5). */
const CEDH_BRACKET: CommanderBracket = 5;
const CEDH_DIFFICULTY: AIDifficulty = "CEDH";

/**
 * Table-wide cEDH mode resolves every seat's engine difficulty to "CEDH"
 * (the per-seat value is preserved in prefs for when cEDH is turned off).
 */
export function effectiveAiDifficulty(difficulty: AIDifficulty, cedhMode: boolean): AIDifficulty {
  return cedhMode ? CEDH_DIFFICULTY : difficulty;
}

/**
 * Returns true when the deck's declared bracket tier is bracket 5 (cEDH).
 * `null` means the deck has no bracket tag and is therefore not cEDH-legal.
 */
export function isDeckCedhLegal(bracket: CommanderBracket | null): boolean {
  return bracket === CEDH_BRACKET;
}
