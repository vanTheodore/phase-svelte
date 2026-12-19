<script lang="ts">
  /**
   * ManaSymbol (port of `components/mana/ManaSymbol.tsx` + glyph
   * presentation): the Scryfall card-symbol SVG for a shard, with the
   * notation text rendered only for non-catalog shards. Like React's source
   * ladder (a single remote rung here), a failed image load leaves the img
   * in place rather than swapping to text.
   */
  import { isManaSymbolShard, manaSymbolSourceUrl } from "../../lib/scryfall";

  interface Props {
    shard: string;
    size?: "xs" | "sm" | "md" | "lg";
    className?: string;
  }

  let { shard, size = "md", className = "" }: Props = $props();

  const SIZE_CLASSES: Record<string, string> = {
    xs: "w-3.5 h-3.5",
    sm: "w-5 h-5",
    md: "w-6 h-6",
    lg: "w-8 h-8",
  };

  const admitted = $derived(isManaSymbolShard(shard));
  const src = $derived(admitted ? manaSymbolSourceUrl(shard) : null);
</script>

{#if src}
  <img
    {src}
    alt={shard}
    class="inline-block {SIZE_CLASSES[size]} {className}"
    draggable="false"
  />
{:else}
  <span class="inline-block {SIZE_CLASSES[size]} {className}">{shard}</span>
{/if}
