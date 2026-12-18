<script lang="ts">
  import { fetchCardImageUrl, fetchCardImageByOracleId, scryfallLegalityKey, type ScryfallCard } from '../../../../client/src/services/scryfall';
  import type { GameFormat } from '../../../../client/src/adapter/types';
  import i18n from '../../../../client/src/i18n/core';
  import LegalityBadge from './LegalityBadge.svelte';
  let { card, format, count, canAdd, onAdd }: { card: ScryfallCard; format: GameFormat | 'all'; count: number; canAdd: boolean; onAdd: (card: ScryfallCard) => void } = $props();
  let language = $state(i18n.language), image = $state(''), loading = $state(true);
  let key = $derived(format === 'all' ? undefined : scryfallLegalityKey(format));
  let legal = $derived(!key || card.legalities?.[key] === 'legal');
  let formatLabel = $derived(format === 'all' ? i18n.t('grid.allFormats', { ns: 'deck-builder', lng: language }) : format.charAt(0).toUpperCase() + format.slice(1));
  let title = $derived(i18n.t(legal ? 'grid.addCard' : 'grid.notLegal', { ns: 'deck-builder', lng: language, name: card.name, format: formatLabel }));
  $effect(() => { const changed = (v: string) => { language = v; }; i18n.on('languageChanged', changed); return () => i18n.off('languageChanged', changed); });
  $effect(() => {
    let alive = true;
    const name = card.name, oracleId = card.oracle_id;
    loading = true; image = '';
    const source = oracleId ? fetchCardImageByOracleId(oracleId, name, 'art_crop') : fetchCardImageUrl(name, 0, 'art_crop');
    source.then(src => { if (alive) image = src; }).catch(() => {}).finally(() => { if (alive) loading = false; });
    return () => { alive = false; };
  });
</script>
<button type="button" onclick={() => onAdd(card)} disabled={!legal || !canAdd} {title} aria-label={title} class={`group relative cursor-pointer overflow-hidden rounded-lg transition-transform hover:scale-105 ${legal && canAdd ? 'ring-2 ring-transparent hover:ring-green-500' : 'cursor-not-allowed opacity-60 ring-2 ring-red-600'}`}>
  {#if image}<img src={image} alt={card.name} class="aspect-[4/3] w-full rounded-lg object-cover" loading="lazy" onerror={() => { image = ''; }} />{:else}<div class={`flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-gray-800 text-xs text-gray-400 ${loading ? 'animate-pulse' : ''}`}>{card.name}</div>{/if}
  {#if !legal}<div class="absolute inset-0 flex items-center justify-center bg-black/50"><span class="rounded bg-red-700 px-2 py-0.5 text-[10px] font-bold text-white">{i18n.t('grid.notFormat', { ns: 'deck-builder', lng: language, format: formatLabel })}</span></div>{/if}
  {#if format !== 'all' && card.legalities}<div class="absolute left-1 top-1"><LegalityBadge legalities={card.legalities} {format} /></div>{/if}
  {#if count > 0}<div class="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white shadow">{count}</div>{/if}
  <div class="pointer-events-none absolute right-0 bottom-0 left-0 truncate bg-black/70 px-1.5 py-0.5 text-[10px] text-white">{card.name}</div>
</button>
