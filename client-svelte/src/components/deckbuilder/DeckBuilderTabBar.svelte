<script lang="ts">
  /**
   * DeckBuilderTabBar (port of `deck-builder/DeckBuilderTabBar.tsx`): mobile
   * surface switch (deck / info) — hidden at md+ where both panels show.
   */
  import * as m from "../../lib/paraglide/messages.js";

  type DeckBuilderSurface = "deck" | "info";

  interface Props {
    activeSurface: DeckBuilderSurface;
    onSurfaceChange: (surface: DeckBuilderSurface) => void;
    deckCount: number;
  }

  let { activeSurface, onSurfaceChange, deckCount }: Props = $props();

  const TABS: { id: DeckBuilderSurface; label: () => string }[] = [
    { id: "deck", label: () => m.deckBuilder_tabs_deck() },
    { id: "info", label: () => m.deckBuilder_tabs_info() },
  ];

  function handleKeyDown(e: KeyboardEvent, index: number) {
    let next = index;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
      next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    else return;
    e.preventDefault();
    onSurfaceChange(TABS[next].id);
    document.getElementById(`deckbuilder-tab-${TABS[next].id}`)?.focus();
  }
</script>

<div
  role="tablist"
  aria-label={m.deckBuilder_tabs_ariaLabel()}
  class="flex shrink-0 gap-1 border-b border-white/8 bg-black/12 px-2 py-1.5 md:hidden"
>
  {#each TABS as tab, index (tab.id)}
    {@const isActive = tab.id === activeSurface}
    <button
      type="button"
      role="tab"
      id={`deckbuilder-tab-${tab.id}`}
      aria-selected={isActive}
      aria-controls={`deckbuilder-panel-${tab.id}`}
      tabindex={isActive ? 0 : -1}
      onclick={() => onSurfaceChange(tab.id)}
      onkeydown={(e) => handleKeyDown(e, index)}
      class="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors {isActive
        ? 'bg-white/14 text-white'
        : 'text-slate-400 hover:bg-white/6 hover:text-slate-200'}"
    >
      {tab.label()}
      {#if tab.id === "deck" && deckCount > 0}
        <span class="rounded-full bg-white/14 px-1.5 text-[0.7rem] tabular-nums text-slate-200">
          {deckCount}
        </span>
      {/if}
    </button>
  {/each}
</div>
