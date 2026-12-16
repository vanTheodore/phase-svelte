<script lang="ts">
  import { CARD_BACK_URL } from '../../../../client/src/services/scryfall';
  import { cardBackCandidate } from '../../../../client/src/services/visualPacks/candidateKeys';
  import { visualPackRepository } from '../../../../client/src/services/visualPacks/repository';
  import { connectivityStore, selectEffectiveOffline } from '../../../../client/src/stores/connectivityStoreCore';
  import { nextImageSourceIndex } from '../../../../client/src/hooks/imageSourceLadder';
  import type { CardImageSource } from '../../../../client/src/services/visualPacks/types';
  import { toReadable } from '../zustand-readable';
  import i18n from '../../../../client/src/i18n/core';
  let { className = '' }: { className?: string } = $props();
  const connectivity = toReadable(connectivityStore);
  let offline = $derived(selectEffectiveOffline($connectivity));
  let revision = $state(visualPackRepository.currentRevision());
  let language = $state(i18n.language);
  let sources = $state<CardImageSource[]>([]);
  let index = $state(0);
  let failed = new Set<string>();
  let src = $derived(sources[index]?.src ?? null);
  let label = $derived.by(() => { language; return i18n.t('hand.cardBack', { ns: 'game' }); });
  $effect(() => visualPackRepository.subscribe(() => { revision = visualPackRepository.currentRevision(); }));
  $effect(() => { const changed = (value: string) => { language = value; }; i18n.on('languageChanged', changed); return () => { i18n.off('languageChanged', changed); }; });
  $effect(() => {
    revision; const allowRemote = !offline; let cancelled = false;
    sources = []; index = 0; failed = new Set();
    void visualPackRepository.resolve({ groups: [{ requested: [cardBackCandidate()] }], rung: 'normal', allowRemote, remote: { src: CARD_BACK_URL } }).then(result => { if (!cancelled) sources = result.sources; });
    return () => { cancelled = true; };
  });
  function advance(url: string) { const next = nextImageSourceIndex(sources, index, failed, url); if (next !== null) index = next; }
</script>
{#if src}
  {@const active = src}
  <img src={active} alt={label} draggable="false" class={`object-cover ${className}`} onerror={() => advance(active)} />
{:else}
  <div role="img" aria-label={label} class={`aspect-[488/680] overflow-hidden bg-[#17191d] p-[6%] ${className}`}><div class="h-full w-full rounded-[8%] border border-slate-500/40 bg-[radial-gradient(circle_at_center,#344055_0%,#1e293b_38%,#080b12_75%)] shadow-[inset_0_0_0_2px_rgba(255,255,255,0.04)]"></div></div>
{/if}
