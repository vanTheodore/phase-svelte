<script lang="ts">
  import { onMount } from 'svelte';
  import { beforeNavigate } from '$app/navigation';
  import type { GameFormat } from '../../../../client/src/adapter/types';
  import { adoptSavedDeckRewrite, captureSavedDeck, loadSavedDeck, loadSavedDeckBracket, loadSavedDeckComboDeclaration, onSavedDeckRewritten, saveBuilderDeck, type SavedDeckSnapshot } from '../../../../client/src/constants/storage';
  import { DECK_CONSTRUCTION_FORMATS, formatMetadata } from '../../../../client/src/data/formatRegistry';
  import { detectAndParseDeck, addOneCopy, removeOneCopy, takeOneCopy, repairParsedDeck, deckEntryKey, commanderNames, type ParsedDeck, type DeckEntry } from '../../../../client/src/services/deckParser';
  import { serializeSavedDeck } from '../../../../client/src/services/savedDeckProjection';
  import { canonicalizeDeckNames } from '../../../../client/src/services/canonicalCardNames';
  import { resolveCommander } from '../../../../client/src/services/commanderResolution';
  import { evaluateDeckCompatibility, type DeckCompatibilityResult } from '../../../../client/src/services/deckCompatibility';
  import { searchCards, maxDeckCopies, type DeckCopyLimit } from '../../../../client/src/services/engineRuntime';
  import { combinedDeckCopyCounts, canIncrementDeckCopy } from '../../../../client/src/components/deck-builder/copyLimitPolicy';
  import { getSharedAdapter } from '../../../../client/src/adapter/wasm-adapter';
  import { fetchCardData, scryfallLegalityKey, type ScryfallCard } from '../../../../client/src/services/scryfall';
  import { hasSearchCriteria } from '../../../../client/src/components/deck-builder/searchFilters';
  import { UNDECLARED_COMBO, type CommanderBracket, type ComboDeclaration } from '../../../../client/src/types/bracket';
  import { shouldConfirmNavigation } from '../../lib/deck/unsavedNavigation';
  import ExportDeckControl from '../../lib/deck/ExportDeckControl.svelte';
  import CardGrid from '../../lib/deck/CardGrid.svelte';
  import ManaCurve from '../../lib/deck/ManaCurve.svelte';
  import ColorDistribution from '../../lib/deck/ColorDistribution.svelte';

  let name = $state(''), format = $state<GameFormat>('Standard');
  let deck = $state<ParsedDeck>({ main: [], sideboard: [] });
  let bracket: CommanderBracket | null = null, combo: ComboDeclaration = UNDECLARED_COMBO;
  let baseline: { current: SavedDeckSnapshot | null } = { current: null };
  let dirty = $state(false), busy = $state(false), error = $state(''), message = $state('');
  let text = $state(''), search = $state(''), results = $state<ScryfallCard[]>([]), searchStatus = $state('');
  let compatibility = $state<DeckCompatibilityResult | null>(null), compatibilityStatus = $state('');
  let searchColors = $state<string[]>([]), searchType = $state(''), searchCmc = $state<number | undefined>(undefined), browseFormat = $state<GameFormat | 'all'>('all');
  let revision = 0, alive = true;
  let limits = $state<Map<string, DeckCopyLimit>>(new Map());
  let limitStatus = $state('');
  let copyKey = $derived(JSON.stringify([...new Set([...deck.main, ...deck.sideboard].map(row => row.name))].sort()));
  let counts = $derived(combinedDeckCopyCounts(deck, commanderNames(deck.commander)));
  let mainNamesKey = $derived(JSON.stringify([...new Set(deck.main.map(row => row.name))].sort()));
  let metadata = $state<Record<string, ScryfallCard>>({}), metadataLoading = $state(false);
  let missingMetadata = $derived(deck.main.some(row => !metadata[row.name]));
  let cmcValues = $derived.by(() => deck.main.flatMap(row => metadata[row.name] ? Array<number>(row.count).fill(metadata[row.name].cmc) : []));
  $effect(() => {
    const names: string[] = JSON.parse(mainNamesKey); let cancelled = false;
    metadata = {}; metadataLoading = names.length > 0;
    if (!names.length) return;
    Promise.allSettled(names.map(name => fetchCardData(name))).then(answers => {
      if (cancelled) return;
      const next: Record<string, ScryfallCard> = {};
      answers.forEach((answer, index) => { if (answer.status === 'fulfilled') next[names[index]] = answer.value; });
      metadata = next; metadataLoading = false;
    });
    return () => { cancelled = true; };
  });
  $effect(() => {
    const names: string[] = JSON.parse(copyKey);
    const config = formatMetadata(format)?.default_config;
    let cancelled = false;
    limits = new Map();
    if (!names.length || !config) { limitStatus = ''; return; }
    limitStatus = 'Checking copy limits…';
    Promise.all(names.map(async name => [name, await maxDeckCopies(name, config)] as const))
      .then(answer => { if (!cancelled) { limits = new Map(answer); limitStatus = ''; } })
      .catch(() => { if (!cancelled) { limits = new Map(); limitStatus = 'Copy limits unavailable; editing remains open. Check compatibility with the engine.'; } });
    return () => { cancelled = true; };
  });
  function canIncrement(name: string) { return canIncrementDeckCopy(name, counts, limits); }
  const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
  function changed() { dirty = true; revision++; compatibility = null; }
  function load(nameToLoad: string) {
    const stored = captureSavedDeck(nameToLoad), value = loadSavedDeck(nameToLoad);
    if (!value || stored.raw === null) { error = 'This deck could not be loaded.'; return; }
    deck = repairParsedDeck(value); name = nameToLoad; baseline.current = stored;
    const persisted = JSON.parse(stored.raw) as {format?: string};
    format = DECK_CONSTRUCTION_FORMATS.find(m => m.format.toLowerCase() === persisted.format?.toLowerCase())?.format ?? (value.commander?.length ? 'Commander' : 'Standard');
    bracket = loadSavedDeckBracket(nameToLoad); combo = loadSavedDeckComboDeclaration(nameToLoad);
  }
  // Client-side navigation does not fire beforeunload.
  beforeNavigate(({ from, to, willUnload, cancel }) => {
    if (shouldConfirmNavigation(dirty, willUnload, from?.url, to?.url) && !confirm('Discard unsaved changes?')) cancel();
  });
  onMount(() => {
    const param = new URLSearchParams(location.search).get('deck'); if (param) load(param);
    const stopRewrites = onSavedDeckRewritten(rewrite => {
      if (baseline.current) baseline.current = adoptSavedDeckRewrite(baseline.current, rewrite);
    });
    const before = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault(); };
    window.addEventListener('beforeunload', before);
    return () => { alive = false; revision++; stopRewrites(); window.removeEventListener('beforeunload', before); };
  });
  async function save() {
    const nextName = name.trim(); if (busy || !nextName) { error = 'Enter a deck name.'; return; }
    // Never silently replace a different saved deck.
    if (baseline.current?.name !== nextName && captureSavedDeck(nextName).raw !== null) { error = 'A deck with that name already exists. Choose another name.'; return; }
    busy = true; error = ''; message = '';
    const captured = revision, previous = baseline.current ?? captureSavedDeck(nextName), requestedFormat = format;
    try {
      let resolved = plain(deck);
      if (formatMetadata(requestedFormat)?.default_config.command_zone) resolved = await resolveCommander(resolved, requestedFormat);
      resolved = await canonicalizeDeckNames(resolved);
      const data = serializeSavedDeck(resolved, requestedFormat, bracket, combo);
      await saveBuilderDeck(previous, baseline, () => alive, nextName, data, undefined, { destinationPolicy: 'require-empty', sourcePolicy: 'require-unchanged' });
      if (alive) { if (revision === captured) { deck = resolved; dirty = false; } message = revision === captured ? 'Saved.' : 'Saved an earlier version; you have unsaved changes.'; }
    } catch (e) { if (alive) error = e instanceof Error ? e.message : String(e); }
    finally { if (alive) busy = false; }
  }
  function importText() {
    try { const parsed = detectAndParseDeck(text); if (!parsed.main.length && !parsed.sideboard.length && !parsed.commander?.length) throw new Error('No cards found in the list.'); deck = repairParsedDeck(parsed); changed(); message = 'Imported into the editor. Save to keep it.'; error = ''; }
    catch (e) { error = e instanceof Error ? e.message : String(e); }
  }
  function add(card: string | DeckEntry, section: 'main' | 'sideboard', increment = false) { if (increment && !canIncrement(typeof card === 'string' ? card : card.name)) return; deck = { ...deck, [section]: addOneCopy(deck[section], card) }; changed(); }
  function remove(card: DeckEntry, section: 'main' | 'sideboard') { deck = { ...deck, [section]: removeOneCopy(deck[section], card) }; changed(); }
  function move(card: DeckEntry, section: 'main' | 'sideboard') {
    const to = section === 'main' ? 'sideboard' : 'main';
    const { remainder: remaining, selected: taken } = takeOneCopy(deck[section], card);
    if (!taken) return; deck = { ...deck, [section]: remaining, [to]: addOneCopy(deck[to], taken) }; changed();
  }
  async function findCards() {
    const cmcMax = searchCmc;
    const filters = { text: search, colors: [...searchColors], type: searchType, cmcMax, sets: [], browseFormat };
    if (!hasSearchCriteria(filters) || busy) return; busy = true; searchStatus = 'Loading card database…'; error = '';
    try { await getSharedAdapter().warmCardDatabase(); const found = await searchCards({ text: filters.text.trim() || undefined, colors: filters.colors, type: filters.type || undefined, cmcMax, legalFormat: filters.browseFormat === 'all' ? undefined : scryfallLegalityKey(filters.browseFormat), limit: 60 }); if (alive) { results = found.cards; searchStatus = `${found.total} results (showing up to 60).`; } }
    catch (e) { if (alive) searchStatus = `Search unavailable: ${e instanceof Error ? e.message : String(e)}`; }
    finally { if (alive) busy = false; }
  }
  async function checkDeck() {
    if (busy) return; busy = true; const captured = revision; compatibility = null; compatibilityStatus = 'Checking with the engine…';
    try { await getSharedAdapter().warmCardDatabase(); const answer = await evaluateDeckCompatibility(plain(deck), { selectedFormat: format }); if (alive && captured === revision) { compatibility = answer; compatibilityStatus = ''; } }
    catch (e) { if (alive && captured === revision) compatibilityStatus = `Engine check unavailable: ${e instanceof Error ? e.message : String(e)}`; }
    finally { if (alive) busy = false; }
  }
</script>
<svelte:head><title>Deck Builder · Phase</title></svelte:head>
<div class="relative z-10 mx-auto max-w-6xl px-6 py-9 text-stone-100">
  <a href="/my-decks" class="text-amber-200">← My Decks</a><h1 class="mt-3 font-display text-4xl">Deck Builder</h1>
  <p class="mt-3 rounded border border-amber-700/50 bg-amber-950/50 p-3 text-sm">Partial builder: list editing, import, search and engine compatibility. Commander customization, printings, complete analysis and full setup are not yet ported. Search and compatibility need the original card catalog.</p>
  <div class="mt-5 flex flex-wrap items-end gap-3"><label class="grid gap-1">Deck name<input class="rounded border border-stone-600 bg-stone-900 p-2" bind:value={name} oninput={changed} disabled={busy} /></label><label class="grid gap-1">Format<select class="rounded border border-stone-600 bg-stone-900 p-2" bind:value={format} onchange={changed}>{#each DECK_CONSTRUCTION_FORMATS as item}<option value={item.format}>{item.label}</option>{/each}</select></label><button class="rounded bg-amber-200 px-4 py-2 font-semibold text-stone-950 disabled:opacity-50" onclick={save} disabled={busy}>Save deck</button><ExportDeckControl deck={deck} language="en" /></div>
  {#if limitStatus}<p role="status" class="mt-2 text-sm text-amber-200">{limitStatus}</p>{/if}
  {#if dirty}<p class="mt-2 text-sm text-amber-200">Unsaved changes</p>{/if}{#if message}<p role="status" class="mt-2 text-emerald-200">{message}</p>{/if}{#if error}<p role="alert" class="mt-2 text-red-300">{error}</p>{/if}
  <div class="mt-6 grid gap-5 lg:grid-cols-2"><section class="rounded border border-white/15 bg-stone-900/70 p-4"><h2 class="text-xl font-semibold">Import list</h2><p class="text-sm text-stone-400">Paste a deck in a format supported by the original parser. Import replaces the current editor contents.</p><textarea aria-label="Deck list to import" rows="7" bind:value={text} class="mt-3 w-full rounded border border-stone-600 bg-stone-950 p-2"></textarea><button onclick={importText} class="mt-2 rounded border border-white/30 px-3 py-2">Import into editor</button></section>
  <section class="rounded border border-white/15 bg-stone-900/70 p-4"><h2 class="text-xl font-semibold">Search cards</h2><form onsubmit={(e) => { e.preventDefault(); void findCards(); }} class="mt-3 flex gap-2"><input aria-label="Search cards" bind:value={search} class="min-w-0 flex-1 rounded border border-stone-600 bg-stone-950 p-2" /><button disabled={busy} class="rounded border border-white/30 px-3">Search</button></form><div class="mt-3 flex flex-wrap gap-3"><label>Type <select aria-label="Card type" bind:value={searchType} class="rounded border border-stone-600 bg-stone-950 p-1"><option value="">All</option>{#each ['Creature','Instant','Sorcery','Enchantment','Artifact','Land','Planeswalker'] as kind}<option value={kind}>{kind}</option>{/each}</select></label><label>Max mana value <input aria-label="Maximum mana value" type="number" min="0" bind:value={searchCmc} class="w-16 rounded border border-stone-600 bg-stone-950 p-1" /></label><label>Legal in <select aria-label="Search legality" bind:value={browseFormat} class="rounded border border-stone-600 bg-stone-950 p-1"><option value="all">All</option>{#each DECK_CONSTRUCTION_FORMATS as item}<option value={item.format}>{item.label}</option>{/each}</select></label><fieldset class="flex gap-2"><legend>Colors</legend>{#each ['W','U','B','R','G'] as color}<label><input type="checkbox" value={color} bind:group={searchColors} /> {color}</label>{/each}</fieldset></div><p role="status" class="mt-2 text-sm text-stone-400">{searchStatus}</p><div class="mt-2 max-h-96 overflow-auto"><CardGrid cards={results} format={browseFormat} {counts} canAdd={(card) => canIncrement(card.name)} onAdd={(card) => add(card.name, 'main', true)} /></div></section></div>
  <div class="mt-5 grid gap-5 md:grid-cols-2">{#each ['main', 'sideboard'] as sectionName}{@const section = sectionName as 'main' | 'sideboard'}<section class="rounded border border-white/15 bg-stone-900/70 p-4"><h2 class="text-xl font-semibold">{section === 'main' ? 'Main deck' : 'Sideboard'} · {deck[section].reduce((sum, row) => sum + row.count, 0)} cards</h2><ul>{#each deck[section] as row (deckEntryKey(row))}<li class="flex flex-wrap items-center gap-2 border-b border-white/10 py-2"><span class="mr-auto">{row.count} × {row.name}</span><button aria-label={`Remove one ${row.name} from ${section}`} onclick={() => remove(row, section)} class="rounded border border-white/30 px-2">−</button><button aria-label={`Add one ${row.name} to ${section}`} disabled={!canIncrement(row.name)} onclick={() => add(row, section, true)} class="rounded border border-white/30 px-2 disabled:opacity-40">+</button><button aria-label={`Move one ${row.name} from ${section}`} onclick={() => move(row, section)} class="rounded border border-white/30 px-2">Move</button></li>{/each}</ul></section>{/each}</div>
  {#if deck.commander?.length}<p class="mt-4">Commander: {deck.commander.map(c => typeof c === 'string' ? c : c.name).join(', ')}</p>{/if}
  <section class="mt-5 rounded border border-white/15 bg-stone-900/70 p-4" aria-label="Deck statistics"><h2 class="mb-4 text-xl font-semibold">Deck statistics</h2>{#if metadataLoading}<p class="text-sm text-stone-400">Loading card metadata…</p>{:else if missingMetadata}<p class="text-sm text-stone-400">Mana curve unavailable: card metadata is missing from the local catalog.</p>{:else}<ManaCurve {cmcValues} />{/if}{#if compatibility}<div class="mt-4"><ColorDistribution distribution={compatibility.color_distribution ?? []} /></div>{:else}<p class="mt-4 text-sm text-stone-400">Check the deck with the engine to show color distribution.</p>{/if}</section>
  <section class="mt-5 rounded border border-white/15 bg-stone-900/70 p-4"><h2 class="text-xl font-semibold">Engine compatibility</h2><button disabled={busy} onclick={checkDeck} class="mt-2 rounded border border-white/30 px-3 py-2">Check deck</button><p role="status" class="mt-2">{compatibilityStatus}</p>{#if compatibility}<p>Selected format: {compatibility.selected_format_compatible == null ? 'unknown' : compatibility.selected_format_compatible ? 'compatible' : 'not compatible'}</p><ul class="list-disc pl-5">{#each compatibility.selected_format_reasons as reason}<li>{reason}</li>{/each}</ul>{#if compatibility.unknown_cards.length}<p>Unknown cards: {compatibility.unknown_cards.join(', ')}</p>{/if}<p>Color identity: {compatibility.color_identity.join(', ') || 'none reported'}</p>{/if}</section>
</div>
