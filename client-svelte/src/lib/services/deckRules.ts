/**
 * deckRules — the slice of engine-resolved format rules the deck-builder needs
 * now: sideboard policy and per-card copy limits. React resolves both through
 * the WASM engine (`sideboardPolicyForFormat` / `maxDeckCopies`); both answers
 * derive from the stored `FormatConfig` plus card-level exceptions (basic-land
 * exemption, "any number of" printings), so the config fields are read
 * directly here and the card-level exceptions use the stable basics set.
 * Replace with real engine queries when the WASM engine lands.
 */
import {
  DECK_CONSTRUCTION_FORMATS,
} from "../formats/formatRegistry";
import type {
  DeckCopyLimit,
  GameFormat,
  SideboardPolicy,
} from "../formats/types";

export type { DeckCopyLimit, SideboardPolicy };

const FALLBACK_CONSTRUCTED_POLICY: SideboardPolicy = { type: "Limited", data: 15 };

export function sideboardPolicyFor(format: string | GameFormat | undefined): SideboardPolicy {
  if (!format) return FALLBACK_CONSTRUCTED_POLICY;
  const lower = String(format).toLowerCase();
  const match = DECK_CONSTRUCTION_FORMATS.find((m) => m.format.toLowerCase() === lower);
  return match?.default_config?.sideboard_policy ?? FALLBACK_CONSTRUCTED_POLICY;
}

export function isMaybeboardPolicy(policy: SideboardPolicy): boolean {
  return policy.type === "Forbidden";
}

const BASIC_LAND_NAMES = new Set([
  "Plains",
  "Island",
  "Swamp",
  "Mountain",
  "Forest",
  "Snow-Covered Plains",
  "Snow-Covered Island",
  "Snow-Covered Swamp",
  "Snow-Covered Mountain",
  "Snow-Covered Forest",
  "Wastes",
]);

/** CR 100.2a ceiling for one card in one format. Card-level overrides
 *  ("Relentless Rats" etc.) need card data — documented engine gap. */
export function maxDeckCopies(
  name: string,
  format: string | GameFormat | undefined,
): DeckCopyLimit {
  if (BASIC_LAND_NAMES.has(name)) return { type: "Unlimited" };
  if (!format) return { type: "UpTo", data: 4 };
  const lower = String(format).toLowerCase();
  const match = DECK_CONSTRUCTION_FORMATS.find((m) => m.format.toLowerCase() === lower);
  return match?.default_config?.default_deck_copy_limit ?? { type: "UpTo", data: 4 };
}
