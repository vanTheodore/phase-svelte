<script lang="ts">
  /**
   * CardGrid (port of `deck-builder/CardGrid.tsx`): search-results tiles in an
   * auto-fill grid. Tile rendering (image ladder, legality badge, add-on-tap)
   * lands with the engine's card database — with the sandbox's stub search
   * there are never results to draw.
   */
  import type { BrowserLegalityFilter } from "./searchFilters";

  interface Props {
    cards: unknown[];
    legalityFormat?: BrowserLegalityFilter;
  }

  let { cards, legalityFormat = "all" }: Props = $props();
  void legalityFormat;
</script>

<div
  class="grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2 overflow-y-auto p-2 sm:grid-cols-[repeat(auto-fill,minmax(130px,1fr))]"
>
  {#each cards as _card, i (i)}
    <!-- Tiles land with the engine card database. -->
  {/each}
</div>
