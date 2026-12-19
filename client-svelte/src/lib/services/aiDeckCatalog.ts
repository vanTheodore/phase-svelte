/**
 * AI deck catalog (port of the `services/aiDeckCatalog.ts` result surface the
 * setup page and AiOpponentConfig consume).
 *
 * The real catalog assembles precon + saved + feed candidates and grades each
 * against the card DB (`deckCompatibility`). The Svelte port has neither the
 * card DB nor the deck subsystem yet, so the analysis settles immediately with
 * an empty candidate list — loading false, no error — which is what every
 * consumer's "no candidates" path is written for. When the deck subsystem
 * lands, replace the body with the real assembly; the result shape is already
 * the React one.
 */

import type { MatchType } from "../formats/types";

export interface AiDeckSource {
  type: "saved" | "feed" | "precon";
  feedId?: string;
}

export interface AiDeckCandidate {
  id: string;
  name: string;
  source: AiDeckSource;
  archetype: string | null;
  coveragePct?: number | null;
}

export interface UseAiDeckCatalogResult {
  /** Legal candidates for the requested format/match pair. */
  candidates: AiDeckCandidate[];
  /** Every candidate regardless of legality (pool toggles). */
  allCandidates: AiDeckCandidate[];
  loading: boolean;
  error: string | null;
}

export interface AiDeckCatalogOptions {
  selectedFormat?: string | MatchType | null;
  selectedMatchType?: MatchType;
  /** Absent catalog (undefined) disables the request entirely. */
  enabled?: boolean;
}

/** Key identifying one catalog request (React catalogRequestKey). */
export function catalogRequestKey(
  format: string | null | undefined,
  matchType: MatchType | undefined,
): string {
  return `${format ?? ""}|${matchType ?? ""}`;
}

const EMPTY: UseAiDeckCatalogResult = { candidates: [], allCandidates: [], loading: false, error: null };

/** The setup page's single shared analysis (React useAiDeckCatalog hook twin). */
export function useAiDeckCatalog(_options?: AiDeckCatalogOptions): UseAiDeckCatalogResult {
  return EMPTY;
}

/**
 * Bind a fresh catalog result to the request that produced it, keeping the
 * previous settlement while an identical request re-runs (React
 * useSettledAiCatalog). With the analysis always settling empty this is the
 * identity today.
 */
export function useSettledAiCatalog(
  catalog: UseAiDeckCatalogResult,
  _requestKey: string,
): UseAiDeckCatalogResult {
  return catalog;
}
