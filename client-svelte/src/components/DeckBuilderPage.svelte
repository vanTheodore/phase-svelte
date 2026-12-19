<script lang="ts">
  /**
   * DeckBuilderPage — the `/deck-builder` route (port of
   * `pages/DeckBuilderPage.tsx`): URL-driven format/deck/returnTo state plus
   * search-filter sync, the deck-builder shell, and the hover-card preview.
   *
   * The hover preview (HoverCardPreview, docked middle-right) lands with the
   * card-entry increment — no cards are hoverable on the fresh surface.
   */
  import DeckBuilder from "./deckbuilder/DeckBuilder.svelte";
  import { DECK_CONSTRUCTION_FORMATS } from "../lib/formats/formatRegistry";
  import type { GameFormat } from "../lib/formats/types";
  import {
    DEFAULT_SEARCH_FILTERS,
    type CardSearchFilters,
  } from "./deckbuilder/searchFilters";

  function parseDeckFormat(value: string | null): GameFormat | null {
    if (!value) return null;
    const normalized = value.trim().toLowerCase();
    return (
      (DECK_CONSTRUCTION_FORMATS.find(
        (entry) =>
          entry.format.toLowerCase() === normalized ||
          entry.label.toLowerCase() === normalized,
      )?.format as GameFormat | undefined) ?? null
    );
  }

  /** Only same-origin absolute paths are accepted — never protocol-relative. */
  function normalizeReturnTo(value: string | null): string | null {
    if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
    return value;
  }

  /** React's parseSearchFilters: q/colors/type/cmcMax/sets/browseFormat. */
  function parseSearchFilters(params: URLSearchParams): CardSearchFilters {
    const cmcRaw = params.get("cmcMax");
    const cmcMax = cmcRaw ? Number.parseInt(cmcRaw, 10) : undefined;
    return {
      text: params.get("q") ?? "",
      colors: (params.get("colors") ?? "")
        .split(",")
        .map((color) => color.trim())
        .filter(Boolean),
      type: params.get("type") ?? "",
      cmcMax: Number.isFinite(cmcMax as number) ? (cmcMax as number) : undefined,
      sets: (params.get("sets") ?? "")
        .split(",")
        .map((setCode) => setCode.trim().toUpperCase())
        .filter(Boolean),
      browseFormat: params.get("browseFormat") ?? "all",
    };
  }

  const params = new URLSearchParams(location.search);
  const format = parseDeckFormat(params.get("format")) ?? "Standard";
  const createRequested = params.get("create") === "1";
  const deckParam = params.get("deck")?.trim() || null;
  const initialDeckName = createRequested ? "" : (deckParam ?? "");
  const backPath = normalizeReturnTo(params.get("returnTo")) ?? "/";
  let searchFilters = $state<CardSearchFilters>(parseSearchFilters(params));

  function updateSearch(mutate: (search: URLSearchParams) => void) {
    const search = new URLSearchParams(location.search);
    mutate(search);
    history.replaceState(
      history.state,
      "",
      `${location.pathname}?${search.toString()}${location.hash}`,
    );
  }

  function handleFormatChange(next: GameFormat) {
    updateSearch((search) => search.set("format", next));
  }

  function handleSearchFiltersChange(filters: CardSearchFilters) {
    searchFilters = filters;
    updateSearch((search) => {
      const put = (key: string, value: string | null | undefined) => {
        if (value == null || value === "") search.delete(key);
        else search.set(key, value);
      };
      put("q", filters.text);
      put("colors", filters.colors.join(","));
      put("type", filters.type);
      put("cmcMax", filters.cmcMax !== undefined ? String(filters.cmcMax) : null);
      put("sets", filters.sets.join(","));
      if (filters.browseFormat === "all") search.delete("browseFormat");
      else search.set("browseFormat", filters.browseFormat);
    });
  }

  function handleResetSearch() {
    searchFilters = { ...DEFAULT_SEARCH_FILTERS, colors: [], sets: [] };
    handleSearchFiltersChange(searchFilters);
  }
</script>

<div class="menu-scene deck-builder-shell flex flex-col overflow-hidden">
  <DeckBuilder
    {format}
    onFormatChange={handleFormatChange}
    {initialDeckName}
    {backPath}
    {searchFilters}
    onSearchFiltersChange={handleSearchFiltersChange}
    onResetSearch={handleResetSearch}
  />
</div>
