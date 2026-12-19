/** Commander bracket vocabulary (port of `types/bracket.ts` setup surface). */
import { formatMetadata } from "./formats/formatRegistry";
import type { GameFormat } from "./formats/types";

export type CommanderBracket = 1 | 2 | 3 | 4 | 5;

export const COMMANDER_BRACKETS: readonly CommanderBracket[] = [1, 2, 3, 4, 5] as const;

export const BRACKET_LABEL: Record<CommanderBracket, string> = {
  1: "Exhibition",
  2: "Core",
  3: "Upgraded",
  4: "Optimized",
  5: "cEDH",
};

/** Type guard for arbitrary persisted/external values. */
export function isCommanderBracket(value: unknown): value is CommanderBracket {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

/**
 * Whether the format is a Commander variant (CR 903) — reads the
 * engine-derived `uses_commander` flag from the mirrored registry rather
 * than re-listing commander-style format strings.
 */
export function isCommanderFamilyFormat(format: GameFormat | undefined | null): boolean {
  if (format == null) return false;
  return formatMetadata(format)?.default_config.uses_commander === true;
}
