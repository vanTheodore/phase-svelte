<script lang="ts">
  import type { DeckColor, DeckColorDistributionEntry } from '../../../../client/src/services/deckCompatibility';
  import i18n from '../../../../client/src/i18n/core';
  let { distribution }: { distribution: readonly DeckColorDistributionEntry[] } = $props();
  let language = $state(i18n.language);
  $effect(() => { const changed = (v: string) => { language = v; }; i18n.on('languageChanged', changed); return () => i18n.off('languageChanged', changed); });
  const colors: Record<DeckColor, { symbol: string; bg: string }> = { White: { symbol: 'W', bg: 'bg-amber-200' }, Blue: { symbol: 'U', bg: 'bg-blue-500' }, Black: { symbol: 'B', bg: 'bg-gray-700' }, Red: { symbol: 'R', bg: 'bg-red-600' }, Green: { symbol: 'G', bg: 'bg-green-600' } };
</script>
{#if distribution.length}<div data-color-distribution data-color-distribution-presentation="default" class="space-y-1"><h4 class="text-xs font-semibold uppercase text-gray-500">{i18n.t('manaCurve.colors', { ns: 'deck-builder', lng: language })}</h4><div class="flex h-3 overflow-hidden rounded">{#each distribution as entry (entry.color)}<div class={`${colors[entry.color].bg} transition-all motion-reduce:transition-none`} style:width={`${entry.percentage}%`} title={`${colors[entry.color].symbol}: ${entry.display_percentage}%`}></div>{/each}</div><div class="flex gap-2">{#each distribution as entry (entry.color)}<span class="flex items-center gap-1 text-[10px] text-gray-400"><span class={`inline-block h-2 w-2 rounded-full ${colors[entry.color].bg}`}></span>{colors[entry.color].symbol} {entry.display_percentage}%</span>{/each}</div></div>{/if}
