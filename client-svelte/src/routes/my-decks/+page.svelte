<script lang="ts">
  import { onMount } from 'svelte';
  import i18n from '../../../../client/src/i18n/core';
  import { ACTIVE_DECK_KEY, DECKS_CHANGED_EVENT, PROFILE_REPLACED_EVENT, captureSavedDeck, listSavedDeckNames, loadSavedDeck, listFolders, loadDeckMetaMap, loadDeckOrigins, type DeckFolder, type DeckMeta } from '../../../../client/src/constants/storage';
  import { getDeckCardCount } from '../../../../client/src/components/menu/deckHelpers';
  import { groupSavedDecks } from '../../../../client/src/hooks/deckFoldersCore';
  import { preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';
  import { toReadable } from '../../lib/zustand-readable';
  import { assignDeckFolder, createDeckFolder, deleteDeckFolder, duplicateDeck, removeDeck, renameDeckFolder, selectDeck, starDeck } from '../../lib/deck/library';
  import type { ParsedDeck } from '../../../../client/src/services/deckParser';
  import ExportDeckControl from '../../lib/deck/ExportDeckControl.svelte';
  import FeedManager from '../../lib/feeds/FeedManager.svelte';
  import ImportDeck from '../../lib/deck/ImportDeck.svelte';
  import { FEED_REGISTRY } from '../../../../client/src/data/feedRegistry';

  type DeckItem = { name: string; deck: ParsedDeck; count: number };
  const preferences = toReadable(preferencesStore);
  let language = $state(i18n.language);
  let decks = $state<DeckItem[]>([]), folders = $state<DeckFolder[]>([]), metadata = $state<Record<string, DeckMeta>>({});
  let active = $state<string | null>(null), origins = $state<Record<string, string>>({});
  let busy = $state(false), error = $state('');
  let groups = $derived.by(() => {
    const grouped = groupSavedDecks(decks.map(deck => deck.name), name => metadata[name] ?? null, folders);
    const byName = new Map(decks.map(deck => [deck.name, deck]));
    const items = (names: string[]) => names.flatMap(name => { const item = byName.get(name); return item ? [item] : []; });
    return {
      starred: items(grouped.starred),
      folders: grouped.folders.map(({ folder, decks }) => ({ folder, items: items(decks) })),
      unfiled: items(grouped.unfiled),
    };
  });
  function refresh() {
    active = localStorage.getItem(ACTIVE_DECK_KEY);
    folders = listFolders(); metadata = loadDeckMetaMap(); origins = loadDeckOrigins();
    decks = listSavedDeckNames().flatMap(name => {
      const deck = loadSavedDeck(name);
      return deck ? [{ name, deck, count: getDeckCardCount(name) }] : [];
    });
  }
  async function run(action: () => Promise<void>) {
    if (busy) return;
    busy = true; error = '';
    try { await action(); }
    catch (e) { error = e instanceof Error ? e.message : String(e); }
    finally { refresh(); busy = false; }
  }
  function clone(name: string) { const source = captureSavedDeck(name); void run(async () => { await duplicateDeck(source); }); }
  function remove(name: string) {
    if (busy || !confirm(`Delete “${name}”?`)) return;
    const source = captureSavedDeck(name);
    void run(() => removeDeck(source));
  }
  function activate(name: string) { if (!selectDeck(name)) error = 'This deck no longer exists.'; refresh(); }
  function create() {
    if (busy) return;
    const name = prompt(t('folder.newFolderPrompt'));
    if (name !== null) void run(() => createDeckFolder(name));
  }
  function rename(folder: DeckFolder) {
    if (busy) return;
    const name = prompt(t('folder.renamePrompt'), folder.name);
    if (name !== null) void run(() => renameDeckFolder(folder.id, name));
  }
  function removeFolder(folder: DeckFolder) {
    if (busy || !confirm(t('folder.deleteConfirm', { name: folder.name }))) return;
    void run(async () => {
      await deleteDeckFolder(folder.id);
      const current = preferencesStore.getState();
      current.setCollapsedFolderIds(current.collapsedFolderIds.filter(id => id !== folder.id));
    });
  }
  function move(name: string, folderId: string) {
    const source = captureSavedDeck(name);
    void run(() => assignDeckFolder(source, folderId || null));
  }
  function star(name: string) { const source = captureSavedDeck(name); void run(() => starDeck(source)); }
  onMount(() => {
    refresh(); const changed = (value: string) => { language = value; };
    i18n.on('languageChanged', changed);
    window.addEventListener('storage', refresh); window.addEventListener(DECKS_CHANGED_EVENT, refresh); window.addEventListener(PROFILE_REPLACED_EVENT, refresh);
    return () => { i18n.off('languageChanged', changed); window.removeEventListener('storage', refresh); window.removeEventListener(DECKS_CHANGED_EVENT, refresh); window.removeEventListener(PROFILE_REPLACED_EVENT, refresh); };
  });
  function t(key: string, options: Record<string, unknown> = {}) { language; return i18n.t(key, { ns: 'menu', ...options }); }
</script>

{#snippet deckList(items: DeckItem[])}
  <ul class="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{#each items as item (item.name)}
    <li class="rounded-card border border-hairline surface-card p-5">
      <h3 class="font-display text-xl">{item.name}</h3>
      {#if origins[item.name]}
        {@const source = FEED_REGISTRY.find(feed => feed.id === origins[item.name])}
        <p class="text-xs text-amber-200">{source?.name ?? t('deckTile.feedBadge')} · Feed updates may replace this deck. Duplicate to keep your own copy.</p>
        {#if source?.attribution}<p class="text-xs text-fg-muted">{t('feedManager.dataProvidedBy')} <a href={source.attribution.url} target="_blank" rel="noopener noreferrer" class="underline">{source.attribution.name}</a></p>{/if}
      {/if}
      <p class="my-3 text-sm text-fg-muted">{t('home.dashboard.cards', { count: item.count })}{#if active === item.name} · {t('home.dashboard.activeDeck')}{/if}</p>
      <div class="flex flex-wrap gap-2">
        <a href={`/deck-builder?deck=${encodeURIComponent(item.name)}`} class="rounded border border-white/20 bg-slate-800 px-3 py-2 text-sm text-white">Edit</a>
        <button type="button" disabled={busy || active === item.name} onclick={() => activate(item.name)} class="rounded border border-white/20 bg-slate-800 px-3 py-2 text-sm disabled:opacity-40">{active === item.name ? 'Active' : 'Set active'}</button>
        <button type="button" disabled={busy} onclick={() => clone(item.name)} class="rounded border border-white/20 bg-slate-800 px-3 py-2 text-sm">Duplicate</button>
        <button type="button" disabled={busy} onclick={() => remove(item.name)} class="rounded border border-red-800 bg-red-950 px-3 py-2 text-sm">Delete</button>
        <button type="button" disabled={busy} aria-label={`${metadata[item.name]?.starred ? t('deckTile.unstar') : t('deckTile.star')}: ${item.name}`} aria-pressed={Boolean(metadata[item.name]?.starred)} onclick={() => star(item.name)} class="rounded border border-white/20 bg-slate-800 px-3 py-2 text-sm">{metadata[item.name]?.starred ? t('deckTile.unstar') : t('deckTile.star')}</button>
        <ExportDeckControl deck={item.deck} {language} />
      </div>
      <label class="mt-3 grid gap-1 text-sm">{t('deckTile.moveToFolder')}
        <select aria-label={`${t('deckTile.moveToFolder')}: ${item.name}`} disabled={busy} value={folders.some(folder => folder.id === metadata[item.name]?.folderId) ? metadata[item.name]?.folderId : ''} onchange={event => move(item.name, event.currentTarget.value)} class="rounded border border-white/20 bg-slate-900 p-2">
          <option value="">{t('deckTile.unfiled')}</option>{#each folders as folder (folder.id)}<option value={folder.id}>{folder.name}</option>{/each}
        </select>
      </label>
    </li>
  {/each}</ul>
{/snippet}

<svelte:head><title>Decks · Phase</title></svelte:head>
<div class="relative z-10 mx-auto flex w-full max-w-[1180px] flex-col px-6 py-9 lg:px-9">
  <p class="text-xs font-semibold uppercase tracking-widest text-fg-meta">{t('myDecksPage.eyebrow')}</p>
  <h1 class="mt-2 font-display text-4xl font-semibold">{t('myDecksPage.title')}</h1>
  <p class="mt-3 text-sm text-fg-muted">{t('home.decks.description')}</p>
  <div class="mt-5 flex flex-wrap gap-3"><a href="/deck-builder?create=1" class="rounded border border-amber-400/40 bg-amber-700/40 px-4 py-2 font-semibold text-amber-100">Create deck</a><a href="/game" class="rounded border border-cyan-400/40 bg-cyan-900/50 px-4 py-2 font-semibold text-cyan-100">Game setup</a><button type="button" disabled={busy} onclick={create} class="rounded border border-white/30 px-4 py-2 disabled:opacity-40">{t('folder.newFolder')}</button></div>
  <ImportDeck {t} />
  <FeedManager {t} />
  <p role="status" class="mt-4 rounded border border-amber-700/50 bg-amber-950/50 p-3 text-sm text-amber-100">Partial view: some feed and deck-builder features are not yet ported. Card search and legality require the original card catalog.</p>
  {#if error}<p role="alert" class="mt-3 text-red-300">{error}</p>{/if}
  {#if groups.starred.length}<section class="mt-6" aria-label={t('myDecks.sectionStarred')}><h2 class="text-2xl font-semibold">{t('myDecks.sectionStarred')}</h2>{@render deckList(groups.starred)}</section>{/if}
  {#each groups.folders as group (group.folder.id)}
    <section class="mt-6" aria-label={group.folder.name}>
      <div class="flex flex-wrap items-center gap-3"><h2 class="text-2xl font-semibold"><button type="button" aria-expanded={!$preferences.collapsedFolderIds.includes(group.folder.id)} onclick={() => preferencesStore.getState().toggleFolderCollapsed(group.folder.id)}>{group.folder.name} · {group.items.length}</button></h2>
        <button type="button" disabled={busy} aria-label={`${t('folder.rename')}: ${group.folder.name}`} onclick={() => rename(group.folder)} class="rounded border border-white/30 px-3 py-1 text-sm">{t('folder.rename')}</button>
        <button type="button" disabled={busy} aria-label={`${t('folder.delete')}: ${group.folder.name}`} onclick={() => removeFolder(group.folder)} class="rounded border border-red-800 px-3 py-1 text-sm">{t('folder.delete')}</button></div>
      {#if !$preferences.collapsedFolderIds.includes(group.folder.id)}{#if group.items.length}{@render deckList(group.items)}{:else}<p class="mt-3 text-fg-muted">{t('folder.emptyHint')}</p>{/if}{/if}
    </section>
  {/each}
  {#if groups.unfiled.length}<section class="mt-6" aria-label={t('myDecks.sectionUnfiled')}><h2 class="text-2xl font-semibold">{t('myDecks.sectionUnfiled')}</h2>{@render deckList(groups.unfiled)}</section>{/if}
  {#if !decks.length}<p class="mt-6 text-fg-muted">{t('home.dashboard.noActiveDeck')}</p>{/if}
</div>
