<script lang="ts">
  /**
   * FormatFilter (port of `deck-builder/FormatFilter.tsx`): the deck-builder's
   * format pill row (lg+; the toolbar swaps in a MenuSelect below lg).
   */
  import { DECK_CONSTRUCTION_FORMATS } from "../../lib/formats/formatRegistry";
  import type { GameFormat } from "../../lib/formats/types";

  interface Props {
    selected: GameFormat;
    onChange: (format: GameFormat) => void;
  }

  let { selected, onChange }: Props = $props();

  const DECK_BUILDER_FORMATS = DECK_CONSTRUCTION_FORMATS.map(({ format, label }) => ({
    value: format as GameFormat,
    label,
  }));
</script>

<div class="flex flex-wrap gap-1.5">
  {#each DECK_BUILDER_FORMATS as { value, label } (value)}
    <button
      onclick={() => onChange(value)}
      class="rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors {selected === value
        ? 'border-white/18 bg-white/10 text-white'
        : 'border-white/8 bg-black/18 text-slate-400 hover:border-white/14 hover:bg-white/6 hover:text-white'}"
    >
      {label}
    </button>
  {/each}
</div>
