<script lang="ts">
  import type { GameObject } from '../../../../client/src/adapter/types';
  import { cardImageLookup } from '../../../../client/src/services/cardImageLookup';
  import { fetchCardImageAsset, fetchCardImageAssetByOracleId, fetchTokenImageAssetByRef } from '../../../../client/src/services/scryfall';
  import { cardCandidateGroups, semanticCardCandidateGroups } from '../../../../client/src/services/visualPacks/candidateKeys';
  import { visualPackRepository } from '../../../../client/src/services/visualPacks/repository';
  import { connectivityStore, selectEffectiveOffline } from '../../../../client/src/stores/connectivityStoreCore';
  import type { CardImageSource } from '../../../../client/src/services/visualPacks/types';
  import { nextImageSourceIndex } from '../../../../client/src/hooks/imageSourceLadder';
  import { getCardImageSrcSetProps } from '../../../../client/src/components/card/cardImageSrcSet';
  import { toReadable } from '../zustand-readable';
  import CardArtFallback from './CardArtFallback.svelte';
  import CardBackFallback from './CardBackFallback.svelte';
  import i18n from '../../../../client/src/i18n/core';

  let { object, className = '', size = 'normal' }: { object: GameObject; className?: string; size?: 'small' | 'normal' | 'large' } = $props();
  const connectivity = toReadable(connectivityStore);
  let offline = $derived(selectEffectiveOffline($connectivity));
  // Never look up or expose hidden identity, even transiently while a request changes.
  let visible = $derived(object.display_visible_to_viewer === true);
  let descriptor = $derived(visible ? cardImageLookup(object) : null);
  let request = $derived(JSON.stringify([descriptor, object.token_image_ref, object.display_source, size, offline]));
  let revision = $state(visualPackRepository.currentRevision());
  let sources = $state<CardImageSource[]>([]);
  let sourceIndex = $state(0);
  let resolvedKey = $state('');
  let loading = $state(true);
  let failed = new Set<string>();
  let active = $derived(resolvedKey === request ? sources[sourceIndex] ?? null : null);
  let src = $derived(active?.src ?? null);
  let responsive = $derived(getCardImageSrcSetProps(src, active?.kind !== 'fallback' ? active?.rungs : undefined));
  let language = $state(i18n.language);
  let loadingLabel = $derived.by(() => { language; return i18n.t('card.loading', { ns: 'game', name: visible ? object.name : '' }); });
  $effect(() => visualPackRepository.subscribe(() => { revision = visualPackRepository.currentRevision(); }));
  $effect(() => { const changed = (value: string) => { language = value; }; i18n.on('languageChanged', changed); return () => { i18n.off('languageChanged', changed); }; });
  $effect(() => {
    const key = request; revision;
    const input = descriptor; const isOffline = offline; const rung = size;
    const tokenRef = object.token_image_ref; const token = object.display_source === 'Token';
    let cancelled = false;
    resolvedKey = key; sources = []; sourceIndex = 0; failed = new Set(); loading = !!input;
    if (!input) return () => { cancelled = true; };
    // Local semantic keys and Scryfall identity/face resolution are the same
    // project services used by React. Owner-printing strategy and the full
    // React presentation cache are not yet ported.
    void (async () => {
      try {
        const local = semanticCardCandidateGroups({ cardName: input.name, faceName: input.faceName ?? input.name, oracleId: input.oracleId?.toLowerCase(), variant: 'full_card', rung }).map(group => ({ requested: group.keys }));
        let result = await visualPackRepository.resolve({ groups: local, rung, allowRemote: false, remote: null });
        if (cancelled) return;
        if (result.sources.some(source => source.kind === 'installed')) { sources = result.sources; loading = false; return; }
        if (isOffline) { sources = result.sources; loading = false; return; }
        let asset = token && tokenRef
          ? await fetchTokenImageAssetByRef(tokenRef, rung)
          : input.oracleId
            ? await fetchCardImageAssetByOracleId(input.oracleId, input.faceName, rung)
            : await fetchCardImageAsset(input.name, input.faceIndex, rung);
        if (cancelled) return;
        if (!asset) { sources = result.sources; loading = false; return; }
        const groups = 'semantic' in asset ? cardCandidateGroups({ englishPrintingId: asset.semantic.englishPrintingId, oracleId: asset.semantic.oracleId, faceIndex: asset.semantic.faceIndex, variant: 'full_card', rung }).map(group => ({ requested: group.keys })) : [];
        result = await visualPackRepository.resolve({ groups, rung, allowRemote: true, remote: { src: asset.src, rungs: 'rungs' in asset ? asset.rungs : undefined } });
        if (!cancelled) { sources = result.sources; loading = false; }
      } catch { if (!cancelled) { sources = []; loading = false; } }
    })();
    return () => { cancelled = true; };
  });
  function advance(url: string) {
    if (resolvedKey !== request) return;
    const next = nextImageSourceIndex(sources, sourceIndex, failed, url);
    if (next !== null) sourceIndex = next;
  }
</script>
{#if !visible}
  <CardBackFallback {className} />
{:else if src}
  {@const activeSrc = src}
  <img src={activeSrc} srcset={responsive?.srcSet} sizes={responsive?.sizes} loading={responsive?.loading} width={responsive?.width} height={responsive?.height} alt={object.name} draggable="false" class={`${className} shadow-lg object-cover`} onerror={() => advance(activeSrc)} />
{:else if loading || resolvedKey !== request}
  <div class={`${className} bg-gray-700 shadow-md animate-pulse`} aria-label={loadingLabel}></div>
{:else}
  <CardArtFallback name={object.name} oracleText={object.token_rules_text} {className} />
{/if}
