<script lang="ts">
  import { onMount } from 'svelte';
  import { FEED_REGISTRY } from '../../../../client/src/data/feedRegistry';
  import { FEED_ERROR_KEYS, listSubscriptions, refreshFeed, subscribe, unsubscribe } from '../../../../client/src/services/feedService';
  import { feedCacheStore, hydrateFeedCache } from '../../../../client/src/services/feedPersistenceCore';
  import { DECKS_CHANGED_EVENT, PROFILE_REPLACED_EVENT } from '../../../../client/src/constants/storage';
  import { connectivityStore, selectEffectiveOffline } from '../../../../client/src/stores/connectivityStoreCore';
  import type { FeedSubscription } from '../../../../client/src/types/feed';
  import { toReadable } from '../zustand-readable';

  let { t }: { t: (key: string, options?: Record<string, unknown>) => string } = $props();
  const cache = toReadable(feedCacheStore), connectivity = toReadable(connectivityStore);
  let offline = $derived(selectEffectiveOffline($connectivity));
  let subs = $state<FeedSubscription[]>([]), url = $state(''), busy = $state(false), error = $state('');
  let alive = true;
  function refresh() { subs = listSubscriptions(); }
  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    busy = true; error = '';
    try { await action(); }
    catch (e) { if (alive) { const message = e instanceof Error ? e.message : String(e); error = message === FEED_ERROR_KEYS.offline ? t(message) : message; } }
    finally { if (alive) { refresh(); busy = false; } }
  }
  function addCustom() {
    if (busy || offline) return;
    const value = url.trim();
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw Error();
    } catch { error = 'Enter an HTTP or HTTPS feed URL.'; return; }
    void run(async () => { await subscribe(value); if (alive && url.trim() === value) url = ''; });
  }
  function remove(id: string) {
    if (busy || !confirm(`Unsubscribe from “${id}”? Decks still owned by this feed will be removed.`)) return;
    void run(() => unsubscribe(id));
  }
  onMount(() => {
    refresh();
    // Hydrate the existing cache without fetching or publishing feeds implicitly.
    void hydrateFeedCache().catch(e => { if (alive) error = e instanceof Error ? e.message : String(e); });
    window.addEventListener(DECKS_CHANGED_EVENT, refresh); window.addEventListener('storage', refresh); window.addEventListener(PROFILE_REPLACED_EVENT, refresh);
    return () => { alive = false; window.removeEventListener(DECKS_CHANGED_EVENT, refresh); window.removeEventListener('storage', refresh); window.removeEventListener(PROFILE_REPLACED_EVENT, refresh); };
  });
</script>

<details class="mt-5 rounded border border-white/20 bg-stone-900/60 p-4">
  <summary class="cursor-pointer font-semibold">{t('feedManager.title')}</summary>
  <div class="mt-3 grid gap-4">
    <p class="text-sm text-fg-muted">Feeds are fetched only when you subscribe or refresh. Unsubscribing removes decks still owned by that feed; duplicates remain yours.</p>
    {#if offline}<p role="status" class="text-amber-200">{t('feedManager.offlineUnavailable')}</p>{/if}
    {#if error}<p role="alert" class="text-red-300">{error}</p>{/if}
    <ul class="grid gap-2">
      {#each FEED_REGISTRY as source (source.id)}
        {@const sub = subs.find(item => item.sourceId === source.id)}
        <li class="rounded border border-white/10 p-3">
          <div class="flex flex-wrap items-center gap-2"><strong>{source.name}</strong>{#if source.description}<span class="text-sm text-fg-muted">{source.description}</span>{/if}</div>
          {#if source.attribution}<p class="text-sm text-fg-muted">{t('feedManager.dataProvidedBy')} <a href={source.attribution.url} target="_blank" rel="noopener noreferrer" class="underline">{source.attribution.name}</a></p>{/if}
          {#if sub?.error}<p class="text-sm text-red-300">{sub.error}</p>{/if}
          <div class="mt-2 flex gap-2">
            {#if sub}<button type="button" disabled={busy || offline} aria-label={`${t('feedManager.refresh')}: ${source.name}`} onclick={() => run(() => refreshFeed(sub.sourceId))} class="rounded border border-white/30 px-3 py-2 text-sm disabled:opacity-40">{t('feedManager.refresh')}</button><button type="button" disabled={busy} aria-label={`${t('feedManager.unsubscribe')}: ${source.name}`} onclick={() => remove(sub.sourceId)} class="rounded border border-red-800 px-3 py-2 text-sm disabled:opacity-40">{t('feedManager.unsubscribe')}</button>
            {:else}<button type="button" disabled={busy || offline} aria-label={`${t('feedManager.subscribe')}: ${source.name}`} onclick={() => run(() => subscribe(source.id))} class="rounded border border-white/30 px-3 py-2 text-sm disabled:opacity-40">{t('feedManager.subscribe')}</button>{/if}
          </div>
        </li>
      {/each}
      {#each subs.filter(sub => !FEED_REGISTRY.some(source => source.id === sub.sourceId)) as sub (sub.sourceId)}
        <li class="rounded border border-white/10 p-3"><strong>{$cache.cache[sub.sourceId]?.name ?? sub.sourceId}</strong><p class="break-all text-sm text-fg-muted">{sub.url}</p>{#if sub.error}<p class="text-sm text-red-300">{sub.error}</p>{/if}
          <div class="mt-2 flex gap-2"><button type="button" disabled={busy || offline} aria-label={`${t('feedManager.refresh')}: ${sub.sourceId}`} onclick={() => run(() => refreshFeed(sub.sourceId))} class="rounded border border-white/30 px-3 py-2 text-sm disabled:opacity-40">{t('feedManager.refresh')}</button><button type="button" disabled={busy} aria-label={`${t('feedManager.unsubscribe')}: ${sub.sourceId}`} onclick={() => remove(sub.sourceId)} class="rounded border border-red-800 px-3 py-2 text-sm disabled:opacity-40">{t('feedManager.unsubscribe')}</button></div>
        </li>
      {/each}
    </ul>
    <form onsubmit={event => { event.preventDefault(); addCustom(); }} class="flex flex-wrap items-end gap-2"><label class="grid gap-1 text-sm">{t('feedManager.addCustomFeed')}<input aria-label={t('feedManager.addCustomFeed')} type="url" bind:value={url} disabled={busy || offline} placeholder="https://example.com/feed.json" class="w-72 max-w-full rounded border border-white/30 bg-slate-950 p-2" /></label><button disabled={busy || offline || !url.trim()} class="rounded border border-white/30 px-3 py-2 disabled:opacity-40">{t('feedManager.add')}</button></form>
  </div>
</details>
