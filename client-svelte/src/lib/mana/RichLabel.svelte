<script lang="ts">
  import { isManaSymbolShard } from '../../../../client/src/services/scryfall';
  import ManaSymbol from './ManaSymbol.svelte';
  let { text, size = 'sm', className = '' }: { text: string; size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string } = $props();
  let parts = $derived(text.split(/\{([^{}]+)\}/g));
</script>
<span class={className}>{#each parts as part, i (i)}{#if i % 2 === 0}{part}{:else if isManaSymbolShard(part)}<ManaSymbol shard={part} {size} className="align-[-0.125em]" />{:else}{`{${part}}`}{/if}{/each}</span>
