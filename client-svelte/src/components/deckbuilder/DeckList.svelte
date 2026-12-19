<script lang="ts">
  /**
   * DeckList — the CURRENT LIST panel body (port of `deck-builder/DeckList.tsx`):
   * heading + Import, the section tabs, main-deck groups (MoveList per
   * groupOrder bucket) and the flat sideboard/maybeboard lane.
   *
   * Deferred (documented): the pinned commander section, paste/file import
   * modal, and the unsupported-mechanic badges (engine coverage).
   */
  import * as m from "../../lib/paraglide/messages.js";
  import type { DeckEntry, ParsedDeck } from "../../lib/deckParser";
  import {
    groupAccent,
    groupKey,
    groupOrder,
    type GroupMode,
    type ScryfallCardLite,
  } from "./deckGrouping";
  import { isMaybeboardPolicy, sideboardPolicyFor } from "../../lib/services/deckRules";
  import type { GameFormat } from "../../lib/formats/types";
  import MoveList from "./MoveList.svelte";

  interface Props {
    deck: ParsedDeck;
    groupMode: GroupMode;
    format?: GameFormat;
    onRemoveCard: (entry: DeckEntry, section: "main" | "sideboard") => void;
    onIncrementCard: (entry: DeckEntry, section: "main" | "sideboard") => void;
    canIncrementCard: (name: string) => boolean;
    onMoveCard: (entry: DeckEntry, from: "main" | "sideboard") => void;
    /** Card data used to classify each main-deck entry into its group. */
    cardDataCache?: Map<string, ScryfallCardLite>;
  }

  let {
    deck,
    groupMode,
    format,
    onRemoveCard,
    onIncrementCard,
    canIncrementCard,
    onMoveCard,
    cardDataCache = new Map(),
  }: Props = $props();

  let viewMode = $state<"main" | "sideboard">("main");

  const mainTotal = $derived(deck.main.reduce((sum, e) => sum + e.count, 0));
  const sideTotal = $derived(deck.sideboard.reduce((sum, e) => sum + e.count, 0));

  const mainGroups = $derived.by(() => {
    const buckets = new Map<string, DeckEntry[]>();
    for (const entry of deck.main) {
      const key = groupKey(groupMode, cardDataCache.get(entry.name));
      const bucket = buckets.get(key);
      if (bucket) bucket.push(entry);
      else buckets.set(key, [entry]);
    }
    return buckets;
  });

  const sideboardPolicy = $derived(sideboardPolicyFor(format));
  const isMaybeboard = $derived(isMaybeboardPolicy(sideboardPolicy));
  const mainName = $derived(m.deckBuilder_deckList_mainName());

  const sideboardTitle = $derived.by(() => {
    switch (sideboardPolicy.type) {
      case "Forbidden":
        return m.deckBuilder_deckList_maybeboard({ count: String(sideTotal) });
      case "Unlimited":
        return m.deckBuilder_deckList_sideboardUnlimited({ count: String(sideTotal) });
      case "Limited": {
        const max = String(sideboardPolicy.data);
        return m.deckBuilder_deckList_sideboardLimited({ count: String(sideTotal), max });
      }
    }
  });
  const sideboardWarning = $derived(
    sideboardPolicy.type === "Limited" && sideTotal > sideboardPolicy.data
      ? m.deckBuilder_deckList_sideboardExceeds({ max: String(sideboardPolicy.data) })
      : undefined,
  );

  // Static thunks — paraglide message access must be literal for typing.
  const GROUP_TITLE: Record<string, () => string> = {
    "group.Creatures": () => m.deckBuilder_deckList_group_Creatures(),
    "group.Planeswalkers": () => m.deckBuilder_deckList_group_Planeswalkers(),
    "group.Instants": () => m.deckBuilder_deckList_group_Instants(),
    "group.Sorceries": () => m.deckBuilder_deckList_group_Sorceries(),
    "group.Artifacts": () => m.deckBuilder_deckList_group_Artifacts(),
    "group.Enchantments": () => m.deckBuilder_deckList_group_Enchantments(),
    "group.Battles": () => m.deckBuilder_deckList_group_Battles(),
    "group.Lands": () => m.deckBuilder_deckList_group_Lands(),
    "group.Other": () => m.deckBuilder_deckList_group_Other(),
    "colorGroup.White": () => m.deckBuilder_deckList_colorGroup_White(),
    "colorGroup.Blue": () => m.deckBuilder_deckList_colorGroup_Blue(),
    "colorGroup.Black": () => m.deckBuilder_deckList_colorGroup_Black(),
    "colorGroup.Red": () => m.deckBuilder_deckList_colorGroup_Red(),
    "colorGroup.Green": () => m.deckBuilder_deckList_colorGroup_Green(),
    "colorGroup.Multicolor": () => m.deckBuilder_deckList_colorGroup_Multicolor(),
    "colorGroup.Colorless": () => m.deckBuilder_deckList_colorGroup_Colorless(),
    "colorGroup.Lands": () => m.deckBuilder_deckList_colorGroup_Lands(),
  };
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

  <div>
    {#if viewMode === "main"}
      {#each groupOrder(groupMode) as key (key)}
        {@const entries = mainGroups.get(key) ?? []}
        <MoveList
          title={GROUP_TITLE[key]()}
          accent={groupAccent(key)}
          {entries}
          section="main"
          onRemove={onRemoveCard}
          onIncrement={onIncrementCard}
          canIncrement={canIncrementCard}
          onMove={onMoveCard}
          density="comfortable"
          moveTargetLabel={isMaybeboard
            ? m.deckBuilder_deckList_maybeboardName()
            : m.deckBuilder_deckList_sideboardName()}
        />
      {/each}
    {:else}
      <MoveList
        title={sideboardTitle}
        entries={deck.sideboard}
        section="sideboard"
        onRemove={onRemoveCard}
        onIncrement={onIncrementCard}
        canIncrement={canIncrementCard}
        onMove={onMoveCard}
        alwaysShow
        emptyHint={isMaybeboard
          ? m.deckBuilder_deckList_maybeboardEmptyHint()
          : m.deckBuilder_deckList_sideboardEmptyHint()}
        warning={sideboardWarning}
        density="comfortable"
        moveTargetLabel={mainName}
      />
    {/if}
  </div>
</div>
