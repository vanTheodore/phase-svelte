<script lang="ts">
  import i18n from '../../../../client/src/i18n/core';
  let { cmcValues }: { cmcValues: number[] } = $props();
  let language = $state(i18n.language);
  $effect(() => { const changed = (v: string) => { language = v; }; i18n.on('languageChanged', changed); return () => i18n.off('languageChanged', changed); });
  let buckets = $derived.by(() => { const result = Array<number>(7).fill(0); for (const cmc of cmcValues) result[Math.min(Math.floor(cmc), 6)]++; return result; });
  let max = $derived(Math.max(...buckets, 1));
  const labels = ['0', '1', '2', '3', '4', '5', '6+'];
</script>
<div data-mana-curve class="space-y-3"><div><h4 class="mb-1 text-xs font-semibold uppercase text-gray-500">{i18n.t('manaCurve.title', { ns: 'deck-builder', lng: language })}</h4><div class="flex items-end gap-2" style="height: 96px">
  {#each buckets as count, i}<div data-cmc-bucket={labels[i]} data-count={count} class="flex flex-1 flex-col items-center justify-end"><span class="mb-0.5 text-[10px] text-gray-400">{count > 0 ? count : ''}</span><div class="flex w-full items-end rounded-t bg-white/5"><div class="w-full rounded-t bg-blue-500 transition-all duration-200 motion-reduce:transition-none" style:height={`${count === 0 ? 0 : Math.max(Math.round(count / max * 72), 8)}px`}></div></div><span class="mt-0.5 text-[10px] text-gray-500">{labels[i]}</span></div>{/each}
</div></div></div>
