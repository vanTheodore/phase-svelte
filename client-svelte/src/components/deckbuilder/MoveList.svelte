<script lang="ts">
  /**
   * MoveList (port of `deck-builder/MoveList.tsx`): a grouped lane of
   * CardEntryRows with an accented header and a live (count). Renders nothing
   * when empty unless `alwaysShow` (the sideboard/maybeboard target).
   */
  import * as m from "../../lib/paraglide/messages.js";
  import type { DeckEntry } from "../../lib/deckParser";
  import type { GroupAccent } from "./deckGrouping";
  import CardEntryRow from "./CardEntryRow.svelte";

  interface Props {
    section: "main" | "sideboard";
    title: string;
    entries: DeckEntry[];
    onMove: (entry: DeckEntry, from: "main" | "sideboard") => void;
    onRemove?: (entry: DeckEntry, section: "main" | "sideboard") => void;
    onIncrement?: (entry: DeckEntry, section: "main" | "sideboard") => void;
    canIncrement?: (name: string) => boolean;
    alwaysShow?: boolean;
    emptyHint?: string;
    warning?: string;
    moveTargetLabel?: string;
    accent?: GroupAccent;
    density?: "comfortable" | "compact";
  }

  let {
    section,
    title,
    entries,
    onMove,
    onRemove,
    onIncrement,
    canIncrement,
    alwaysShow = false,
    emptyHint,
    warning,
    moveTargetLabel,
    accent,
    density = "compact",
  }: Props = $props();

  const count = $derived(entries.reduce((sum, e) => sum + e.count, 0));
</script>

{#if entries.length > 0 || alwaysShow}
  <div class="mb-2">
    <div class="mb-1 flex items-center justify-between text-xs font-semibold uppercase text-gray-500">
      <span class="flex items-center gap-1.5 {accent ? accent.text : ''}">
        {#if accent}
          <span class="h-3 w-1 shrink-0 rounded-full {accent.bar}" aria-hidden="true"></span>
        {/if}
        {title}
      </span>
      <span>({count})</span>
    </div>
    {#if warning}
      <div
        class="mb-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200"
        role="alert"
      >
        {warning}
      </div>
    {/if}
    {#if entries.length === 0}
      <div class="rounded border border-dashed border-white/10 px-2 py-1.5 text-xs italic text-gray-500">
        {emptyHint ?? m.deckBuilder_moveList_empty()}
      </div>
    {:else}
      {#each entries as entry (entry.name)}
        <CardEntryRow
          {entry}
          {section}
          {onMove}
          {onRemove}
          {onIncrement}
          {canIncrement}
          {moveTargetLabel}
          {density}
        />
      {/each}
    {/if}
  </div>
{/if}
