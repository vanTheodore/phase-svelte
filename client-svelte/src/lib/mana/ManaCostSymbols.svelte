<script lang="ts">
  import type { ManaCost } from '../../../../client/src/adapter/types';
  import { manaCostToShards } from '../../../../client/src/viewmodel/costLabel';
  import i18n from '../../../../client/src/i18n/core';
  import ManaSymbol from './ManaSymbol.svelte';
  let { cost, size = 'sm', className = 'inline-flex items-center gap-0.5', freeClassName = 'text-slate-500' }: { cost: ManaCost; size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string; freeClassName?: string } = $props();
  let language = $state(i18n.language);
  $effect(() => { const change = (value: string) => { language = value; }; i18n.on('languageChanged', change); return () => { i18n.off('languageChanged', change); }; });
  let free = $derived(cost.type === 'NoCost' || cost.type === 'SelfManaCost' || cost.type === 'SelfManaValue');
  let shards = $derived.by(() => { const result = manaCostToShards(cost); return result.length ? result : ['0']; });
  let freeText = $derived.by(() => { language; return i18n.t('mana.free', { ns: 'game' }); });
</script>
{#if free}<span class={freeClassName}>{freeText}</span>{:else}<span class={className}>{#each shards as shard, i (i)}<ManaSymbol {shard} {size} />{/each}</span>{/if}
