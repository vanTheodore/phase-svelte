<script lang="ts">
  /**
   * CardEntryRow (port of `deck-builder/CardEntryRow.tsx`): one deck row —
   * `Nx name` plus the always-visible (comfortable) move / add / remove
   * controls with explicit destination labels. Unsupported-mechanic badges and
   * printing/alternate-art affordances render only when the data says so.
   */
  import * as m from "../../lib/paraglide/messages.js";
  import type { DeckEntry } from "../../lib/deckParser";

  interface Props {
    entry: DeckEntry;
    printingLabel?: string;
    section: "main" | "sideboard";
    onMove: (entry: DeckEntry, from: "main" | "sideboard") => void;
    onRemove?: (entry: DeckEntry, section: "main" | "sideboard") => void;
    onIncrement?: (entry: DeckEntry, section: "main" | "sideboard") => void;
    canIncrement?: (name: string) => boolean;
    /** Destination name shown on the move button ("Sideboard"/"Main"). */
    moveTargetLabel?: string;
    density?: "comfortable" | "compact";
  }

  let {
    entry,
    printingLabel,
    section,
    onMove,
    onRemove,
    onIncrement,
    canIncrement,
    moveTargetLabel,
    density = "compact",
  }: Props = $props();

  const comfortable = $derived(density === "comfortable");
  const controlVisibility = $derived(comfortable ? "" : "invisible group-hover:visible");
  const controlSize = $derived(
    comfortable ? "h-9 w-9 text-sm lg:h-7 lg:w-7 lg:text-xs" : "h-5 w-5 text-xs",
  );
  const incrementAllowed = $derived(canIncrement?.(entry.name) ?? true);
  const controlName = $derived(printingLabel ? `${entry.name} (${printingLabel})` : entry.name);
  const moveAriaLabel = $derived(
    moveTargetLabel
      ? m.deckBuilder_card_moveToTarget({ name: controlName, target: moveTargetLabel })
      : section === "main"
        ? m.deckBuilder_card_moveToSideboard({ name: controlName })
        : m.deckBuilder_card_moveToMain({ name: controlName }),
  );
  const moveControlSize = $derived(
    moveTargetLabel
      ? comfortable
        ? "h-9 px-2 text-xs lg:h-7"
        : "h-5 px-1.5 text-[11px]"
      : controlSize,
  );
</script>

<div data-card-name={entry.name.toLowerCase()}>
  <div class="group flex items-center justify-between py-0.5 text-sm">
    <span class="text-gray-300"
      ><span class="mr-1 text-gray-500">{entry.count}x</span>{entry.name}{#if printingLabel}<span
          class="ml-1 whitespace-nowrap text-[10px] text-gray-500">{printingLabel}</span
        >{/if}</span>
    <span class="flex items-center">
      <button
        type="button"
        onclick={() => onMove(entry, section)}
        class="{controlVisibility} ml-2 {moveControlSize} inline-flex items-center justify-center gap-0.5 whitespace-nowrap rounded text-sky-300 hover:bg-sky-900/40"
        aria-label={moveAriaLabel}
        title={moveAriaLabel}
      >
        {#if moveTargetLabel}
          <span aria-hidden="true">→</span>
          <span>{moveTargetLabel}</span>
        {:else if section === "main"}
          →
        {:else}
          ←
        {/if}
      </button>
      {#if onIncrement}
        <button
          type="button"
          onclick={() => onIncrement(entry, section)}
          disabled={!incrementAllowed}
          class="{controlVisibility} ml-1 {controlSize} rounded text-emerald-300 hover:bg-emerald-900/40 disabled:cursor-not-allowed disabled:text-slate-600 disabled:hover:bg-transparent"
          aria-label={incrementAllowed
            ? m.deckBuilder_card_addOne({ name: controlName })
            : m.deckBuilder_card_copyLimit({ name: controlName })}
          title={incrementAllowed
            ? m.deckBuilder_card_addOne({ name: controlName })
            : m.deckBuilder_card_copyLimit({ name: controlName })}
        >
          +
        </button>
      {/if}
      {#if onRemove}
        <button
          type="button"
          onclick={() => onRemove(entry, section)}
          class="{controlVisibility} ml-1 {controlSize} rounded text-red-400 hover:bg-red-900/40"
          aria-label={m.deckBuilder_card_removeOne({ name: controlName })}
          title={m.deckBuilder_card_removeOne({ name: controlName })}
        >
          -
        </button>
      {/if}
    </span>
  </div>
</div>
