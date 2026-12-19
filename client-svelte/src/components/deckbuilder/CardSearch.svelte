<script lang="ts">
  /**
   * CardSearch (port of `deck-builder/CardSearch.tsx`): the filter rail —
   * query text, WUBRG color pills, type + legality selects, CMC max, set-code
   * chips — plus the debounced engine search footer. The card-database search
   * itself is engine-backed; without the WASM engine the search fails with the
   * exact card-DB error the React build shows (its wasm stub).
   */
  import * as m from "../../lib/paraglide/messages.js";
  import { DECK_CONSTRUCTION_FORMATS } from "../../lib/formats/formatRegistry";
  import MenuSelect from "../ui/MenuSelect.svelte";
  import { hasSearchCriteria, type CardSearchFilters } from "./searchFilters";

  interface Props {
    filters: CardSearchFilters;
    onFiltersChange: (filters: CardSearchFilters) => void;
    onReset: () => void;
    onResults?: (count: number) => void;
    onSearchTrigger?: () => void;
  }

  let { filters, onFiltersChange, onReset, onResults, onSearchTrigger }: Props = $props();

  const DEBOUNCE_MS = 300;
  const MANA_COLORS = ["W", "U", "B", "R", "G"] as const;
  const COLOR_STYLES: Record<string, string> = {
    W: "bg-amber-100 text-amber-900",
    U: "bg-blue-500 text-white",
    B: "bg-gray-800 text-gray-100",
    R: "bg-red-600 text-white",
    G: "bg-green-600 text-white",
  };
  // React's static COLOR_LABELS (title attributes, not i18n).
  const COLOR_LABELS: Record<string, string> = {
    W: "White",
    U: "Blue",
    B: "Black",
    R: "Red",
    G: "Green",
  };
  const CARD_TYPES = [
    "Creature",
    "Instant",
    "Sorcery",
    "Enchantment",
    "Artifact",
    "Land",
    "Planeswalker",
  ];
  // React merges this over MenuSelect's trigger base; rounded-[16px] is the
  // rendered outcome (see the trigger call sites' class-merge contract).
  const FILTER_MENU_TRIGGER =
    "flex w-full min-h-[44px] items-center justify-between gap-2 rounded-[16px] border border-white/10 bg-slate-950/82 px-3 py-1.5 text-left text-base text-white transition-colors hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 sm:min-h-0 sm:text-sm";

  const browserFormats = $derived([
    { id: "all", label: m.deckBuilder_search_browseFormat_all() },
    ...DECK_CONSTRUCTION_FORMATS.map(({ format, label }) => ({ id: format, label })),
  ]);
  const typeOptions = $derived([
    { id: "", label: m.deckBuilder_search_allTypes() },
    ...CARD_TYPES.map((cardType) => ({ id: cardType, label: cardType })),
  ]);
  const selectedTypeLabel = $derived(
    typeOptions.find((opt) => opt.id === filters.type)?.label ??
      m.deckBuilder_search_allTypes(),
  );
  const selectedBrowseFormatLabel = $derived(
    browserFormats.find((opt) => opt.id === filters.browseFormat)?.label ??
      m.deckBuilder_search_browseFormat_all(),
  );

  let setInput = $state("");
  let loading = $state(false);
  let resultCount = $state<number | null>(null);
  let error = $state<string | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined = $state();

  // The engine seam: React's searchCards → wasm-adapter requireCardDb. The
  // sandbox's engine_wasm is a stub, so every search rejects with the same
  // card-DB error the React build displays. Swap for the real engine query
  // when the WASM engine lands.
  function searchCards(_f: CardSearchFilters): Promise<{ count: number }> {
    return Promise.reject(
      new Error(
        "Card database failed to load: engine_wasm stub: load_card_database() called — WASM engine not built in this sandbox (run scripts/build-wasm.sh)",
      ),
    );
  }

  async function doSearch(next: CardSearchFilters) {
    onSearchTrigger?.();
    if (!hasSearchCriteria(next)) {
      loading = false;
      resultCount = null;
      error = null;
      onResults?.(0);
      return;
    }
    loading = true;
    error = null;
    try {
      const { count } = await searchCards(next);
      loading = false;
      resultCount = count;
      onResults?.(count);
    } catch (e) {
      loading = false;
      resultCount = null;
      error = e instanceof Error ? e.message : String(e);
    }
  }

  function scheduleSearch(next: CardSearchFilters) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void doSearch(next), DEBOUNCE_MS);
  }

  function applyFilters(next: CardSearchFilters) {
    onFiltersChange(next);
    scheduleSearch(next);
  }

  function toggleColor(c: string) {
    applyFilters({
      ...filters,
      colors: filters.colors.includes(c)
        ? filters.colors.filter((x) => x !== c)
        : [...filters.colors, c],
    });
  }

  function handleAddSet() {
    const normalized = setInput.trim().toUpperCase();
    if (!normalized) return;
    setInput = "";
    if (filters.sets.includes(normalized)) return;
    applyFilters({ ...filters, sets: [...filters.sets, normalized] });
  }

  const placeholder = m.deckBuilder_search_textPlaceholder();
</script>

<div class="flex flex-col gap-3 p-3">
  <div class="flex items-start justify-between gap-2">
    <div>
      <div class="text-[0.68rem] uppercase tracking-[0.22em] text-slate-500">
        {m.deckBuilder_search_title()}
      </div>
      <div class="mt-1 text-sm text-slate-300">{m.deckBuilder_search_subtitle()}</div>
    </div>
    <button
      type="button"
      onclick={() => {
        onReset();
        if (timer) clearTimeout(timer);
        loading = false;
        resultCount = null;
        error = null;
      }}
      class="rounded-full border border-white/10 bg-white/6 px-2.5 py-1 text-[0.68rem] uppercase tracking-[0.16em] text-slate-300 hover:bg-white/10 hover:text-white"
    >
      {m.deckBuilder_search_reset()}
    </button>
  </div>

  <input
    type="text"
    value={filters.text}
    oninput={(e) => applyFilters({ ...filters, text: e.currentTarget.value })}
    {placeholder}
    class="w-full rounded-[16px] border border-white/10 bg-black/18 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-white/20 focus:outline-none"
  />

  <div class="flex gap-1">
    {#each MANA_COLORS as c (c)}
      <button
        onclick={() => toggleColor(c)}
        title={COLOR_LABELS[c]}
        class="h-8 w-8 rounded-full text-xs font-bold transition-opacity {COLOR_STYLES[c]} {filters.colors.includes(
          c,
        )
          ? 'opacity-100 ring-2 ring-white/50'
          : 'opacity-45'}"
      >
        {c}
      </button>
    {/each}
  </div>

  <MenuSelect
    ariaLabel={m.deckBuilder_search_cardType()}
    label={selectedTypeLabel}
    value={filters.type}
    items={typeOptions}
    onValueChange={(id) => applyFilters({ ...filters, type: id })}
    triggerClassName={FILTER_MENU_TRIGGER}
    chevronClassName="text-white/70"
  />

  <div class="flex items-center gap-2">
    <label class="text-xs text-gray-400">{m.deckBuilder_search_cmcMax()}</label>
    <input
      type="number"
      min="0"
      max="16"
      value={filters.cmcMax ?? ""}
      oninput={(e) => {
        const raw = e.currentTarget.value;
        const cmc = raw === "" ? undefined : Number.parseInt(raw, 10);
        applyFilters({
          ...filters,
          cmcMax: Number.isFinite(cmc as number) ? (cmc as number) : undefined,
        });
      }}
      class="w-16 rounded-[12px] border border-white/10 bg-black/18 px-2 py-1 text-sm text-white focus:border-white/20 focus:outline-none"
    />
  </div>

  <MenuSelect
    ariaLabel={m.deckBuilder_search_browseFormatFilter()}
    label={selectedBrowseFormatLabel}
    value={filters.browseFormat}
    items={browserFormats}
    onValueChange={(id) => applyFilters({ ...filters, browseFormat: id })}
    triggerClassName={FILTER_MENU_TRIGGER}
    chevronClassName="text-white/70"
  />

  <div class="space-y-2">
    <label class="text-xs text-gray-400">{m.deckBuilder_search_sets()}</label>
    <div class="flex gap-2">
      <input
        type="text"
        value={setInput}
        oninput={(e) => (setInput = e.currentTarget.value)}
        onkeydown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleAddSet();
          }
        }}
        placeholder={m.deckBuilder_search_addSetPlaceholder()}
        class="min-w-0 flex-1 rounded-[16px] border border-white/10 bg-black/18 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-white/20 focus:outline-none"
      />
      <button
        type="button"
        onclick={handleAddSet}
        disabled={!setInput.trim()}
        class="rounded-[16px] border border-white/10 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/14 disabled:opacity-40"
      >
        {m.deckBuilder_search_addSet()}
      </button>
    </div>
    {#if filters.sets.length > 0}
      <div class="flex flex-wrap gap-1.5">
        {#each filters.sets as setCode (setCode)}
          <button
            type="button"
            onclick={() =>
              applyFilters({ ...filters, sets: filters.sets.filter((c) => c !== setCode) })}
            class="rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/14"
            title={m.deckBuilder_search_removeSet({ name: setCode })}
          >
            {setCode} x
          </button>
        {/each}
      </div>
    {/if}
  </div>

  <div class="text-xs text-gray-400">
    {#if !loading && resultCount === null && !error && !hasSearchCriteria(filters)}
      {m.deckBuilder_search_emptyHint()}
    {:else if loading}
      {m.deckBuilder_search_searching()}
    {:else if resultCount !== null}
      {resultCount === 1
        ? m.deckBuilder_search_results_one({ count: String(resultCount) })
        : m.deckBuilder_search_results_other({ count: String(resultCount) })}
    {/if}
    {#if error}
      <span class="text-red-400">{error}</span>
    {/if}
  </div>
</div>
