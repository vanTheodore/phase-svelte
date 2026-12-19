/**
 * searchFilters (port of `deck-builder/searchFilters.ts`): the card-search
 * filter state shared by the URL, the CardSearch panel and the canvas swap.
 */

export type BrowserLegalityFilter = "all" | string;

export interface CardSearchFilters {
  text: string;
  colors: string[];
  type: string;
  cmcMax?: number;
  sets: string[];
  browseFormat: BrowserLegalityFilter;
}

export const DEFAULT_SEARCH_FILTERS: CardSearchFilters = {
  text: "",
  colors: [],
  type: "",
  cmcMax: undefined,
  sets: [],
  browseFormat: "all",
};

export function hasSearchCriteria(filters: CardSearchFilters): boolean {
  return Boolean(
    // `text` is the raw, untrimmed input box value, so a whitespace-only query
    // ("   ") is not real criteria — trim before testing.
    filters.text.trim()
      || filters.colors.length > 0
      || filters.type
      || filters.cmcMax !== undefined
      || filters.sets.length > 0
      || filters.browseFormat !== "all",
  );
}
