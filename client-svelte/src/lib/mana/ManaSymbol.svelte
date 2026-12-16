<script lang="ts">
  import { isManaSymbolShard, manaSymbolSourceUrl } from '../../../../client/src/services/scryfall';
  import { manaSymbolCandidate } from '../../../../client/src/services/visualPacks/candidateKeys';
  import { visualPackRepository } from '../../../../client/src/services/visualPacks/repository';
  import type { CardImageSource } from '../../../../client/src/services/visualPacks/types';
  import { connectivityStore, selectEffectiveOffline } from '../../../../client/src/stores/connectivityStoreCore';
  import { nextImageSourceIndex } from '../../../../client/src/hooks/imageSourceLadder';
  import { toReadable } from '../zustand-readable';

  let { shard, size = 'md', className = '' }: { shard: string; size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string } = $props();
  const connectivity = toReadable(connectivityStore);
  const sizes = { xs: 'w-3.5 h-3.5', sm: 'w-5 h-5', md: 'w-6 h-6', lg: 'w-8 h-8' };
  let revision = $state(visualPackRepository.currentRevision());
  let sources = $state<CardImageSource[]>([]);
  let index = $state(0);
  let loading = $state(true);
  let requestKey = $state('');
  let failed = new Set<string>();
  let admitted = $derived(isManaSymbolShard(shard) ? shard : null);
  let offline = $derived(selectEffectiveOffline($connectivity));
  let key = $derived(JSON.stringify([admitted, offline, revision]));
  let src = $derived(requestKey === key ? sources[index]?.src ?? null : null);
  let pending = $derived(requestKey !== key || loading);
  $effect(() => visualPackRepository.subscribe(() => { revision = visualPackRepository.currentRevision(); }));
  $effect(() => {
    const current = key;
    const selected = admitted;
    const isOffline = offline;
    let cancelled = false;
    requestKey = current;
    failed = new Set();
    sources = [];
    index = 0;
    loading = selected !== null;
    if (selected) {
      void visualPackRepository.resolve({
        groups: [{ requested: [manaSymbolCandidate(selected)] }], rung: 'normal',
        allowRemote: !isOffline, remote: { src: manaSymbolSourceUrl(selected) },
      }).then(result => {
        if (cancelled) return;
        sources = result.sources;
        loading = false;
      });
    }
    return () => { cancelled = true; };
  });
  function failedSource(failedSrc: string) {
    if (requestKey !== key) return;
    const next = nextImageSourceIndex(sources, index, failed, failedSrc);
    if (next !== null) index = next;
  }
</script>
{#if src}
  {@const activeSrc = src}
  <img src={activeSrc} alt={shard} class={`inline-block ${sizes[size]} ${className}`} draggable="false" onerror={() => failedSource(activeSrc)} />
{:else if pending && admitted}
  <img src={manaSymbolSourceUrl(admitted)} alt={shard} class={`inline-block ${sizes[size]} ${className}`} draggable="false" />
{:else}
  <span class={`inline-block ${sizes[size]} ${className}`}>{shard}</span>
{/if}
