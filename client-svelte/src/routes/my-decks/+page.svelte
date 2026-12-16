<script lang="ts">
  import { onMount } from 'svelte';
  import i18n from '../../../../client/src/i18n/core';
  import { ACTIVE_DECK_KEY, DECKS_CHANGED_EVENT, listSavedDeckNames, loadSavedDeck } from '../../../../client/src/constants/storage';
  import { getDeckCardCount } from '../../../../client/src/components/menu/deckHelpers';
  import type { ParsedDeck } from '../../../../client/src/services/deckParser';
  import ExportDeckControl from '../../lib/deck/ExportDeckControl.svelte';
  let language = $state(i18n.language);
  let decks = $state<{ name: string; deck: ParsedDeck; count: number }[]>([]);
  let active = $state<string | null>(null);
  function refresh() {
    active = localStorage.getItem(ACTIVE_DECK_KEY);
    decks = listSavedDeckNames().flatMap(name => {
      const deck = loadSavedDeck(name);
      return deck ? [{ name, deck, count: getDeckCardCount(name) }] : [];
    });
  }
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
  <p role="status" class="mt-4 rounded border border-amber-700/50 bg-amber-950/50 p-3 text-sm text-amber-100">{language.startsWith('es') ? 'Vista parcial: exportación disponible; edición, importación y gestión aún no están portadas.' : 'Partial view: export is available; editing, import and deck management are not yet ported.'}</p>
  {#if decks.length}
    <ul class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{#each decks as item (item.name)}
      <li class="rounded-card border border-hairline surface-card p-5"><h2 class="font-display text-xl">{item.name}</h2><p class="my-3 text-sm text-fg-muted">{t('home.dashboard.cards', { count: item.count })}{#if active === item.name} · {t('home.dashboard.activeDeck')}{/if}</p><ExportDeckControl deck={item.deck} {language} /></li>
    {/each}</ul>
  {:else}<p class="mt-6 text-fg-muted">{t('home.dashboard.noActiveDeck')}</p>{/if}
</div>
