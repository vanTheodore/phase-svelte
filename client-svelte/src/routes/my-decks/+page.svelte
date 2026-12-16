<script lang="ts">
  import { onMount } from 'svelte';
  import i18n from '../../../../client/src/i18n/core';
  import { ACTIVE_DECK_KEY, DECKS_CHANGED_EVENT, captureSavedDeck, listSavedDeckNames, loadSavedDeck } from '../../../../client/src/constants/storage';
  import { getDeckCardCount } from '../../../../client/src/components/menu/deckHelpers';
  import { duplicateDeck, removeDeck, selectDeck } from '../../lib/deck/library';
  import type { ParsedDeck } from '../../../../client/src/services/deckParser';
  import ExportDeckControl from '../../lib/deck/ExportDeckControl.svelte';
  let language = $state(i18n.language);
  let decks = $state<{ name: string; deck: ParsedDeck; count: number }[]>([]);
  let active = $state<string | null>(null);
  let busy = $state(false), error = $state('');
  function refresh() {
    active = localStorage.getItem(ACTIVE_DECK_KEY);
    decks = listSavedDeckNames().flatMap(name => {
      const deck = loadSavedDeck(name);
      return deck ? [{ name, deck, count: getDeckCardCount(name) }] : [];
    });
  }
  async function clone(name: string) {
    if (busy) return;
    busy = true; error = '';
    try { await duplicateDeck(captureSavedDeck(name)); refresh(); }
    catch (e) { error = e instanceof Error ? e.message : String(e); }
    finally { busy = false; }
  }
  async function remove(name: string) {
    if (busy || !confirm(`Delete “${name}”?`)) return;
    const snapshot = captureSavedDeck(name);
    if (snapshot.raw === null) { refresh(); return; }
    busy = true; error = '';
    try { await removeDeck(snapshot); refresh(); }
    catch (e) { error = e instanceof Error ? e.message : String(e); }
    finally { busy = false; }
  }
  function activate(name: string) { if (!selectDeck(name)) error = 'This deck no longer exists.'; refresh(); }
  onMount(() => {
    refresh(); const changed = (value: string) => { language = value; };
    i18n.on('languageChanged', changed); window.addEventListener('storage', refresh); window.addEventListener(DECKS_CHANGED_EVENT, refresh);
    return () => { i18n.off('languageChanged', changed); window.removeEventListener('storage', refresh); window.removeEventListener(DECKS_CHANGED_EVENT, refresh); };
  });
  function t(key: string, options: Record<string, unknown> = {}) { language; return i18n.t(key, { ns: 'menu', ...options }); }
</script>
<svelte:head><title>Decks · Phase</title></svelte:head>
<div class="relative z-10 mx-auto flex w-full max-w-[1180px] flex-col px-6 py-9 lg:px-9">
  <p class="text-xs font-semibold uppercase tracking-widest text-fg-meta">{t('myDecksPage.eyebrow')}</p>
  <h1 class="mt-2 font-display text-4xl font-semibold">{t('myDecksPage.title')}</h1>
  <p class="mt-3 text-sm text-fg-muted">{t('home.decks.description')}</p>
  <div class="mt-5 flex flex-wrap gap-3"><a href="/deck-builder?create=1" class="rounded border border-amber-400/40 bg-amber-700/40 px-4 py-2 font-semibold text-amber-100">Create deck</a><a href="/game" class="rounded border border-cyan-400/40 bg-cyan-900/50 px-4 py-2 font-semibold text-cyan-100">Game setup</a></div>
  <p role="status" class="mt-4 rounded border border-amber-700/50 bg-amber-950/50 p-3 text-sm text-amber-100">Partial view: folders, feeds and some deck-builder features are not yet ported. Card search and legality require the original card catalog.</p>
  {#if error}<p role="alert" class="mt-3 text-red-300">{error}</p>{/if}
  {#if decks.length}
    <ul class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{#each decks as item (item.name)}
      <li class="rounded-card border border-hairline surface-card p-5"><h2 class="font-display text-xl">{item.name}</h2><p class="my-3 text-sm text-fg-muted">{t('home.dashboard.cards', { count: item.count })}{#if active === item.name} · {t('home.dashboard.activeDeck')}{/if}</p><div class="flex flex-wrap gap-2"><a href={`/deck-builder?deck=${encodeURIComponent(item.name)}`} class="rounded border border-white/20 bg-slate-800 px-3 py-2 text-sm text-white">Edit</a><button type="button" disabled={busy || active === item.name} onclick={() => activate(item.name)} class="rounded border border-white/20 bg-slate-800 px-3 py-2 text-sm disabled:opacity-40">{active === item.name ? 'Active' : 'Set active'}</button><button type="button" disabled={busy} onclick={() => clone(item.name)} class="rounded border border-white/20 bg-slate-800 px-3 py-2 text-sm">Duplicate</button><button type="button" disabled={busy} onclick={() => remove(item.name)} class="rounded border border-red-800 bg-red-950 px-3 py-2 text-sm">Delete</button><ExportDeckControl deck={item.deck} {language} /></div></li>
    {/each}</ul>
  {:else}<p class="mt-6 text-fg-muted">{t('home.dashboard.noActiveDeck')}</p>{/if}
</div>
