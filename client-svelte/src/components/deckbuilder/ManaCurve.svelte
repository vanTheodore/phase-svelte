<script lang="ts">
  /**
   * ManaCurve (port of `deck-builder/ManaCurve.tsx`): CMC buckets 0..6+ as
   * column bars, one entry per card copy.
   */
  import * as m from "../../lib/paraglide/messages.js";

  interface Props {
    /** CMC values for each card in the deck (one entry per card copy). */
    cmcValues: number[];
  }

  let { cmcValues }: Props = $props();

  const CMC_LABELS = ["0", "1", "2", "3", "4", "5", "6+"];
  const CHART_HEIGHT = 96;
  const MAX_BAR_HEIGHT = 72;
  const MIN_BAR_HEIGHT = 8;

  const buckets = $derived.by(() => {
    const out = new Array(7).fill(0) as number[];
    for (const cmc of cmcValues) {
      const idx = Math.min(Math.floor(cmc), 6);
      out[idx]++;
    }
    return out;
  });
  const maxCount = $derived(Math.max(...buckets, 1));
</script>

<div data-mana-curve class="space-y-3">
  <div>
    <h4 class="mb-1 text-xs font-semibold uppercase text-gray-500">
      {m.deckBuilder_manaCurve_title()}
    </h4>
    <div class="flex items-end gap-2" style="height: {CHART_HEIGHT}px">
      {#each buckets as count, i (i)}
        {@const barHeight =
          count === 0
            ? 0
            : Math.max(Math.round((count / maxCount) * MAX_BAR_HEIGHT), MIN_BAR_HEIGHT)}
        <div class="flex flex-1 flex-col items-center justify-end">
          <span class="mb-0.5 text-[10px] text-gray-400">
            {count > 0 ? count : ""}
          </span>
          <div class="flex w-full items-end rounded-t bg-white/5">
            <div
              class="w-full rounded-t bg-blue-500 transition-all duration-200"
              style="height: {barHeight}px"
            ></div>
          </div>
          <span class="mt-0.5 text-[10px] text-gray-500">
            {CMC_LABELS[i]}
          </span>
        </div>
      {/each}
    </div>
  </div>
</div>
