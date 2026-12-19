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

  const params = new URLSearchParams(location.search);
  const format = parseDeckFormat(params.get("format")) ?? "Standard";
  const createRequested = params.get("create") === "1";
  const deckParam = params.get("deck")?.trim() || null;
  const initialDeckName = createRequested ? "" : (deckParam ?? "");
  const backPath = normalizeReturnTo(params.get("returnTo")) ?? "/";

  function handleFormatChange(next: GameFormat) {
    const search = new URLSearchParams(location.search);
    search.set("format", next);
    history.replaceState(history.state, "", `${location.pathname}?${search.toString()}${location.hash}`);
  }
</script>

<div class="menu-scene deck-builder-shell flex flex-col overflow-hidden">
  <DeckBuilder {format} onFormatChange={handleFormatChange} {initialDeckName} {backPath} />
</div>
