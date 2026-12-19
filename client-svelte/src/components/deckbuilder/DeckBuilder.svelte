<script lang="ts">
  /**
   * DeckBuilder shell (port of `deck-builder/DeckBuilder.tsx` layout): the
   * toolbar, the deck surface (search toggle / sleeves / group + view toggles /
   * export, supplementary decks, CURRENT LIST), and the info rail (commander +
   * stats: mana curve, color distribution, legality, bracket).
   *
   * Increment scope: the fresh `?create=1` surface — deck state, Save/Clone/
   * Load against the saved-deck library, and the empty list. Card search, deck
   * import, entry rows (MoveList/CardEntryRow/DeckStack), sleeve picker and the
   * export dialog land with their card-data increments.
   */
  import * as m from "../../lib/paraglide/messages.js";
  import type { GameFormat } from "../../lib/formats/types";
  import type { DeckEntry, ParsedDeck } from "../../lib/deckParser";
  import {
    listSavedDeckNames,
    loadSavedDeck,
    writeSavedDeckData,
    stampDeckMeta,
    notifyDecksChanged,
  } from "../../lib/services/storage";
  import DeckBuilderToolbar from "./DeckBuilderToolbar.svelte";
  import DeckBuilderTabBar from "./DeckBuilderTabBar.svelte";
  import DeckList from "./DeckList.svelte";
  import CardSearch from "./CardSearch.svelte";
  import CardGrid from "./CardGrid.svelte";
  import ManaCurve from "./ManaCurve.svelte";
  import { hasSearchCriteria, type CardSearchFilters } from "./searchFilters";

  interface Props {
    format: GameFormat;
    onFormatChange: (format: GameFormat) => void;
    initialDeckName: string;
    backPath: string;
    searchFilters: CardSearchFilters;
    onSearchFiltersChange: (filters: CardSearchFilters) => void;
    onResetSearch: () => void;
  }

  let {
    format,
    onFormatChange,
    initialDeckName,
    backPath,
    searchFilters,
    onSearchFiltersChange,
    onResetSearch,
  }: Props = $props();

  let deckName = $state(initialDeckName);
  let justSaved = $state(false);
  let deckView = $state<"list" | "stack">("list");
  let groupMode = $state<"type" | "color">("type");
  let filtersOpen = $state(false);
  let supplementaryOpen = $state(false);
  let activeSurface = $state<"deck" | "info">("deck");

  const searchActive = $derived(hasSearchCriteria(searchFilters));
  let searchResults = $state<unknown[]>([]);

  // Deck contents (ParsedDeck) — rows live in DeckList via MoveList/CardEntryRow.
  let deck = $state<ParsedDeck>({ main: [], sideboard: [] });

  // Entry helpers (React's deckParser takeOneCopy/addOneCopy semantics,
  // name-keyed — Svelte's DeckEntry carries no printing identity yet).
  function removeOneCopy(rows: DeckEntry[], name: string): DeckEntry[] {
    const idx = rows.findIndex((e) => e.name === name && e.count > 0);
    if (idx === -1) return rows;
    const out = rows.slice();
    if (out[idx].count <= 1) out.splice(idx, 1);
    else out[idx] = { ...out[idx], count: out[idx].count - 1 };
    return out;
  }
  function addOneCopy(rows: DeckEntry[], name: string): DeckEntry[] {
    const idx = rows.findIndex((e) => e.name === name);
    const out = rows.slice();
    if (idx === -1) out.push({ name, count: 1 });
    else out[idx] = { ...out[idx], count: out[idx].count + 1 };
    return out;
  }

  function handleRemoveCard(entry: DeckEntry, section: "main" | "sideboard") {
    deck = { ...deck, [section]: removeOneCopy(deck[section], entry.name) };
  }
  function handleIncrementCard(entry: DeckEntry, section: "main" | "sideboard") {
    if (!canIncrement(entry.name)) return;
    deck = { ...deck, [section]: addOneCopy(deck[section], entry.name) };
  }
  function handleMoveCard(entry: DeckEntry, from: "main" | "sideboard") {
    const to = from === "main" ? "sideboard" : "main";
    if (!deck[from].some((row) => row.name === entry.name && row.count > 0)) return;
    deck = {
      ...deck,
      [from]: removeOneCopy(deck[from], entry.name),
      [to]: addOneCopy(deck[to], entry.name),
    };
  }

  // CR 100.2a: the ceiling is engine-resolved per card and format. React's
  // builder treats an unresolved limit as open ("an empty map leaves
  // increments open") — and the sandbox engine fails exactly that way (its
  // Promise.all rejects on cards its rules DB doesn't know, emptying the whole
  // map). This port has no engine yet, so every increment stays open until
  // the WASM engine lands and `maxDeckCopies` (lib/services/deckRules.ts) can
  // be wired for real.
  function canIncrement(_name: string): boolean {
    return true;
  }

  // Card metadata supplies CMCs. The Scryfall-backed card-data cache is not
  // ported yet (identical empty-cache behavior to React while the sandbox
  // blocks api.scryfall.com): rows with no card data contribute no CMC.
  const cardDataCache = new Map<string, { cmc: number; type_line: string; color_identity: string[] }>();
  const cmcValues = $derived.by(() => {
    const out: number[] = [];
    for (const entry of deck.main) {
      const card = cardDataCache.get(entry.name);
      if (card) {
        for (let i = 0; i < entry.count; i++) {
          out.push(card.cmc);
        }
      }
    }
    return out;
  });

  let savedDecks = $state<string[]>([]);
  $effect(() => {
    // React's semantics: a load-time snapshot (useDeckBuilder's
    // useState(listSavedDecks)) refreshed only by its own save/clone flows.
    savedDecks = listSavedDeckNames();
  });

  const mainCount = $derived(deck.main.reduce((sum, e) => sum + e.count, 0));
  const sideCount = $derived(deck.sideboard.reduce((sum, e) => sum + e.count, 0));
  const canClone = $derived(mainCount + sideCount > 0);

  function handleSave() {
    const name = deckName.trim();
    if (!name) return;
    writeSavedDeckData(name, JSON.stringify(deck));
    stampDeckMeta(name);
    notifyDecksChanged();
    savedDecks = listSavedDeckNames();
    justSaved = true;
  }

  function handleClone() {
    if (!canClone) return;
    deckName = `${deckName.trim() || "Untitled Deck"} copy`;
    handleSave();
  }

  function handleLoad(name: string) {
    const parsed = loadSavedDeck(name);
    deckName = name;
    justSaved = false;
    deck = parsed ?? { main: [], sideboard: [] };
  }

  // React's `?deck=` boot load (useDeckBuilder's initialDeckName effect).
  $effect(() => {
    if (!initialDeckName) return;
    handleLoad(initialDeckName);
  });

  function handleBack() {
    if (backPath === "/") {
      history.pushState({}, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    } else {
      history.pushState({}, "", backPath);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  }
</script>

<div class="flex h-full min-h-0 flex-col bg-transparent">
  <DeckBuilderToolbar
    onBack={handleBack}
    {deckName}
    onDeckNameChange={(name) => {
      deckName = name;
    }}
    {justSaved}
    onClearJustSaved={() => (justSaved = false)}
    onSave={handleSave}
    onClone={handleClone}
    {canClone}
    {savedDecks}
    onLoad={handleLoad}
    {format}
    {onFormatChange}
  />

  <DeckBuilderTabBar
    {activeSurface}
    onSurfaceChange={(surface) => (activeSurface = surface)}
    deckCount={mainCount + sideCount}
  />

  <div class="flex min-h-0 flex-1">
    <!-- Desktop inline filter rail (≥820px in React: `w-64` column). -->
    {#if filtersOpen}
      <div class="flex w-64 flex-col border-r border-white/10 bg-black/12">
        <div class="flex shrink-0 items-center justify-between border-b border-white/8 px-4 py-3">
          <span class="text-sm font-semibold text-white">{m.deckBuilder_filters_title()}</span>
          <button
            type="button"
            onclick={() => (filtersOpen = false)}
            class="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/10"
          >
            {m.deckBuilder_filters_done()}
          </button>
        </div>
        <div class="thin-scrollbar min-h-0 flex-1 overflow-y-auto pb-16">
          <CardSearch
            filters={searchFilters}
            onFiltersChange={onSearchFiltersChange}
            onReset={onResetSearch}
            onResults={(count) => (searchResults = new Array(count))}
          />
        </div>
      </div>
    {/if}

    <!-- Deck surface -->
    <section
      role="tabpanel"
      id="deckbuilder-panel-deck"
      aria-labelledby="deckbuilder-tab-deck"
      tabindex="-1"
      class={activeSurface === "deck"
        ? "flex min-h-0 min-w-0 flex-1 flex-col"
        : "hidden min-h-0 min-w-0 flex-1 flex-col md:flex"}
    >
      <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/8 px-3 py-2">
        <div class="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={filtersOpen}
            onclick={() => (filtersOpen = !filtersOpen)}
            class="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm transition-colors {filtersOpen ||
            searchActive
              ? 'border-white/18 bg-white/10 text-white'
              : 'border-white/10 bg-black/18 text-slate-200 hover:bg-white/6'}"
          >
            <svg viewBox="0 0 16 16" fill="currentColor" class="h-3.5 w-3.5" aria-hidden="true">
              <path
                d="M2 3.5A.5.5 0 0 1 2.5 3h11a.5.5 0 0 1 .39.812L9.5 9.3v3.2a.5.5 0 0 1-.276.447l-2 1A.5.5 0 0 1 6.5 13.5V9.3L2.11 3.812A.5.5 0 0 1 2 3.5Z"
              ></path>
            </svg>
            {m.deckBuilder_filters_search()}
          </button>
          <!-- Sleeve picker dialog lands with the sleeve increment; the trigger
               chrome is ported verbatim. -->
          <button
            type="button"
            class="flex items-center gap-2 rounded-xl border border-white/10 bg-black/18 px-3 py-1.5 text-sm text-slate-200 hover:bg-white/6"
          >
            <span
              class="h-5 w-3.5 overflow-hidden rounded-xs bg-[radial-gradient(ellipse,#475569,#0f172a)] ring-1 ring-white/20"
            ></span>
            {m.cmn_sleeves_button()}
          </button>
        </div>

        {#if searchActive}
          <div class="flex items-center gap-2">
            <span class="text-xs text-slate-400"
              >{searchResults.length === 1
                ? m.deckBuilder_search_results_one({ count: String(searchResults.length) })
                : m.deckBuilder_search_results_other({ count: String(searchResults.length) })}</span
            >
            <button
              type="button"
              onclick={onResetSearch}
              class="rounded-xl border border-white/10 bg-black/18 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/6"
            >
              &larr; {m.deckBuilder_deck_backToDeck()}
            </button>
          </div>
        {:else}
        <div class="flex items-center gap-2">
          <div class="flex gap-1 rounded-lg border border-white/8 bg-black/18 p-0.5">
            {#each [["type", m.deckBuilder_deck_groupType(), m.deckBuilder_deck_groupByType()], ["color", m.deckBuilder_deck_groupColor(), m.deckBuilder_deck_groupByColor()]] as [mode, label, title] (mode)}
              <button
                type="button"
                onclick={() => (groupMode = mode as "type" | "color")}
                aria-pressed={groupMode === mode}
                {title}
                class="rounded-md px-2 py-1 text-xs transition-colors {groupMode === mode
                  ? 'bg-white/14 text-white'
                  : 'text-slate-400 hover:text-slate-200'}"
              >
                {label}
              </button>
            {/each}
          </div>
          <div class="flex gap-1 rounded-lg border border-white/8 bg-black/18 p-0.5">
            <button
              type="button"
              onclick={() => (deckView = "list")}
              aria-pressed={deckView === "list"}
              aria-label={m.deckBuilder_deck_listView()}
              title={m.deckBuilder_deck_listView()}
              class="flex h-7 w-7 items-center justify-center rounded-md transition-colors {deckView ===
              'list'
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:text-slate-200'}"
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                class="h-4 w-4"
                aria-hidden="true"
              >
                <line x1="3" y1="4" x2="13" y2="4"></line>
                <line x1="3" y1="8" x2="13" y2="8"></line>
                <line x1="3" y1="12" x2="13" y2="12"></line>
              </svg>
            </button>
            <button
              type="button"
              onclick={() => (deckView = "stack")}
              aria-pressed={deckView === "stack"}
              aria-label={m.deckBuilder_deck_stackView()}
              title={m.deckBuilder_deck_stackView()}
              class="flex h-7 w-7 items-center justify-center rounded-md transition-colors {deckView ===
              'stack'
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:text-slate-200'}"
            >
              <svg viewBox="0 0 16 16" fill="currentColor" class="h-4 w-4" aria-hidden="true">
                <rect x="2" y="2" width="5" height="5" rx="1"></rect>
                <rect x="9" y="2" width="5" height="5" rx="1"></rect>
                <rect x="2" y="9" width="5" height="5" rx="1"></rect>
                <rect x="9" y="9" width="5" height="5" rx="1"></rect>
              </svg>
            </button>
          </div>
          <!-- Export dialog lands with the deck-export increment. -->
          <button
            class="rounded-xl border border-white/8 bg-black/18 px-2 py-1 text-xs text-gray-300 hover:bg-white/6"
          >
            {m.deckBuilder_deckList_export()}
          </button>
        </div>
        {/if}
      </div>

      <div class="min-h-0 flex-1 overflow-hidden">
        {#if searchActive}
          <div class="thin-scrollbar h-full overflow-y-auto pb-16">
            <CardGrid cards={searchResults} legalityFormat={searchFilters.browseFormat} />
          </div>
        {:else}
        <div class="flex h-full flex-col">
          <div class="px-3 pt-1">
            <button
              type="button"
              aria-expanded={supplementaryOpen}
              onclick={() => (supplementaryOpen = !supplementaryOpen)}
              class="py-1 font-semibold"
            >
              <span aria-hidden="true">{supplementaryOpen ? "▾ " : "▸ "}</span
              >{m.deckBuilder_supplementary_title()}
            </button>
          </div>
          <div class="min-h-0 flex-1 overflow-hidden">
            <div class="thin-scrollbar h-full overflow-y-auto px-3 pt-3 pb-16">
              <DeckList
                {deck}
                {groupMode}
                format={format}
                onRemoveCard={handleRemoveCard}
                onIncrementCard={handleIncrementCard}
                canIncrementCard={canIncrement}
                onMoveCard={handleMoveCard}
                {cardDataCache}
              />
            </div>
          </div>
        </div>
        {/if}
      </div>
    </section>

    <!-- Info rail: commander + stats (curve, colors, legality, coverage, bracket). -->
    <section
      role="tabpanel"
      id="deckbuilder-panel-info"
      aria-labelledby="deckbuilder-tab-info"
      tabindex="-1"
      class={activeSurface === "info"
        ? "min-h-0 w-full flex-col overflow-hidden border-white/8 bg-black/12 backdrop-blur-sm md:w-80 md:shrink-0 md:border-l lg:w-96"
        : "hidden min-h-0 w-full flex-col overflow-hidden border-white/8 bg-black/12 backdrop-blur-sm md:w-80 md:shrink-0 md:border-l lg:w-96 md:flex"}
    >
      <div class="thin-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pt-3 pb-16">
        <div class="rounded-[18px] border border-white/8 bg-black/18 p-3">
          <div class="space-y-3">
            <ManaCurve {cmcValues} />
          </div>
        </div>
      </div>
    </section>
  </div>
</div>
