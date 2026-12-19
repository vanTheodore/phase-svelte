<script lang="ts">
  /**
   * DeckList — the CURRENT LIST panel body (port of `deck-builder/DeckList.tsx`
   * chrome): heading + Import, the pinned commander section (self-hidden
   * outside commander formats), and the Main/Sideboard section tabs.
   *
   * The grouped entry rows (MoveList/CardEntryRow) land with the card-entry
   * increment; the body stays empty until then.
   */
  import * as m from "../../lib/paraglide/messages.js";

  interface Props {
    mainTotal: number;
    sideTotal: number;
    isMaybeboard?: boolean;
  }

  let { mainTotal, sideTotal, isMaybeboard = false }: Props = $props();

  let viewMode = $state<"main" | "sideboard">("main");
</script>

<div class="flex flex-col">
  <div class="mb-2 flex items-center justify-between gap-2 border-b border-white/8 pb-2">
    <div class="min-w-0">
      <div class="text-[0.68rem] uppercase tracking-[0.22em] text-slate-500">
        {m.deckBuilder_deckList_currentList()}
      </div>
    </div>
    <div class="flex shrink-0 gap-1">
      <!-- Paste/file import modal lands with the deck-parser increment. -->
      <button
        class="rounded-xl border border-white/8 bg-black/18 px-2 py-1 text-xs text-gray-300 hover:bg-white/6"
        title={m.deckBuilder_deckList_importTitle()}
      >
        {m.deckBuilder_deckList_import()}
      </button>
    </div>
  </div>

  <!-- Section selector: tab pair for Main / Sideboard (or Maybeboard in
       Commander/Brawl). -->
  <div class="mb-2 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/18 p-1">
    <button
      onclick={() => (viewMode = "main")}
      class={viewMode === "main"
        ? "rounded-lg bg-white/14 px-2 py-1 text-xs font-semibold text-white"
        : "rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/6"}
    >
      {m.deckBuilder_deckList_mainTab({ count: String(mainTotal) })}
    </button>
    <button
      onclick={() => (viewMode = "sideboard")}
      class={viewMode === "sideboard"
        ? "rounded-lg bg-white/14 px-2 py-1 text-xs font-semibold text-white"
        : "rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/6"}
    >
      {isMaybeboard
        ? m.deckBuilder_deckList_maybeboardTab({ count: String(sideTotal) })
        : m.deckBuilder_deckList_sideboardTab({ count: String(sideTotal) })}
    </button>
  </div>

  <!-- Grouped entry rows land with the card-entry increment. -->
  <div></div>
</div>
