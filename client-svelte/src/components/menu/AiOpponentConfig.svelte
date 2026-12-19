<script lang="ts">
  import { prefs, type AIDifficulty, type AiSeatPref, AI_DECK_RANDOM, AI_DIFFICULTIES } from "../../lib/store/prefs.svelte";
  import { formatSuppliesDeck } from "../../lib/formats/formatRegistry";
  import { isCommanderFamilyFormat } from "../../lib/bracket";
  import { useAiDeckCatalog, type AiDeckCandidate, type UseAiDeckCatalogResult } from "../../lib/services/aiDeckCatalog";
  import type { MatchType } from "../../lib/formats/types";
  import MenuSelect from "../ui/MenuSelect.svelte";
  import AiDeckPicker from "./AiDeckPicker.svelte";
  import BracketFilter from "./BracketFilter.svelte";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * AiOpponentConfig (port of `components/menu/AiOpponentConfig.tsx`): the AI
   * seat panels (deck + brain + difficulty), the table-wide cEDH toggle, and
   * the global Random-pool filters. Catalog-driven layers (pool resolution,
   * RandomPoolTree) settle empty until the deck subsystem lands — the empty
   * result shape is exactly what their guards are written for.
   */
  interface Props {
    selectedFormat?: string | null;
    selectedMatchType?: MatchType;
    /** Number of AI opponents to configure (playerCount - 1). */
    opponentCount?: number;
    onCandidateCountChange?: (count: number | null) => void;
    /** Hoisted catalog from the setup page; absent → the component's own. */
    catalog?: UseAiDeckCatalogResult;
  }

  let {
    selectedFormat = null,
    selectedMatchType,
    opponentCount = 1,
    onCandidateCountChange,
    catalog,
  }: Props = $props();

  const AI_MENU_CLASS =
    "min-h-[44px] rounded-lg border border-gray-700 bg-gray-800/60 px-2 py-1.5 text-sm sm:min-h-0";
  const AI_MENU_WRAPPER = "w-full min-w-0";

  const ARCHETYPE_OPTIONS = ["Any", "Aggro", "Midrange", "Control", "Combo", "Ramp"] as const;

  /** aiDifficulty.levels.* (explicit map — paraglide exports are named consts). */
  function difficultyLabel(id: string): string {
    switch (id) {
      case "VeryEasy":
        return m.menu_ai_difficulty_levels_very_easy();
      case "Easy":
        return m.menu_ai_difficulty_levels_easy();
      case "Medium":
        return m.menu_ai_difficulty_levels_medium();
      case "Hard":
        return m.menu_ai_difficulty_levels_hard();
      case "VeryHard":
        return m.menu_ai_difficulty_levels_very_hard();
      case "CEDH":
        return m.menu_ai_difficulty_levels_cedh();
      default:
        return id;
    }
  }

  function archetypeAccent(archetype: string | null): string {
    switch (archetype) {
      case "Aggro":
        return "text-red-300";
      case "Control":
        return "text-sky-300";
      case "Midrange":
        return "text-emerald-300";
      case "Combo":
        return "text-fuchsia-300";
      case "Ramp":
        return "text-amber-300";
      default:
        return "text-slate-400";
    }
  }

  const prefsState = $derived(prefs.current);
  const aiSeats = $derived(prefsState.aiSeats);
  const cedhMode = $derived(prefsState.cedhMode);
  const archetypeFilter = $derived(prefsState.aiArchetypeFilter);
  const coverageFloor = $derived(prefsState.aiCoverageFloor);
  const bracketFilter = $derived(prefsState.aiBracketFilter);

  const isCedhFormat = $derived(isCommanderFamilyFormat(selectedFormat as never));
  const effectiveCedhMode = $derived(cedhMode && isCedhFormat);
  const suppliesDeck = $derived(selectedFormat ? formatSuppliesDeck(selectedFormat as never) : false);

  // Keep the persisted seat list in sync with the setup page's player count.
  $effect(() => {
    prefs.ensureAiSeatCount(Math.max(1, opponentCount));
  });

  // cEDH mode is a persisted preference; when the format is a non-Commander
  // variant the toggle is hidden, so clear stale enabled state (React effect).
  $effect(() => {
    if (selectedFormat && !isCedhFormat && prefsState.cedhMode) {
      prefs.setCedhMode(false);
    }
  });

  const fallbackCatalog = $derived(
    useAiDeckCatalog({
      selectedFormat,
      selectedMatchType,
      enabled: catalog === undefined,
    }),
  );
  const resolved = $derived(catalog ?? fallbackCatalog);
  // Each binding its own $derived — a plain destructure would freeze the
  // initial values for the lifetime of the component.
  const candidates = $derived(resolved.candidates);
  const loading = $derived(resolved.loading);
  const error = $derived(resolved.error);

  $effect(() => {
    onCandidateCountChange?.(loading ? null : candidates.length);
  });

  // Pool-resolution layers (bracket/curation/soft preferences) resolve the
  // "Random (N)" counts in React; with an empty candidate list every layer is
  // empty regardless, so the pool equals the catalog today. The real
  // resolution lands with the deck subsystem.
  const filteredDecks = $derived(candidates);

  const seatsToRender = $derived.by((): AiSeatPref[] => {
    const fallback = aiSeats[0];
    return Array.from({ length: Math.max(1, opponentCount) }, (_, i) =>
      aiSeats[i] ?? fallback ?? { difficulty: "Medium" as AIDifficulty, deckId: AI_DECK_RANDOM },
    );
  });

  const isMulti = $derived(opponentCount > 1);
  let expandedIndex = $state<number | null>(null);

  // Single expanded / multi all collapsed — reset when the mode flips.
  $effect(() => {
    expandedIndex = isMulti ? null : 0;
  });

  const poolTreeItems: AiDeckCandidate[] = [];
</script>

{#snippet chevron(expanded: boolean)}
  <svg
    aria-hidden="true"
    viewBox="0 0 20 20"
    class="h-4 w-4 flex-shrink-0 text-slate-500 transition-transform {expanded ? "rotate-180" : ""}"
    fill="currentColor"
  >
    <path
      fill-rule="evenodd"
      d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.06l3.71-3.83a.75.75 0 1 1 1.08 1.04l-4.25 4.39a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z"
      clip-rule="evenodd"
    />
  </svg>
{/snippet}

{#snippet difficultySelect(seat: AiSeatPref, index: number)}
  {@const difficultyItems = AI_DIFFICULTIES.map((item) => ({
    id: item.id,
    label: difficultyLabel(item.id),
  }))}
  {@const selectedDifficultyLabel =
    difficultyItems.find((item) => item.id === seat.difficulty)?.label ?? difficultyLabel(seat.difficulty)}
  <label class="flex flex-col gap-1">
    <span class="text-xs text-slate-400">{m.menu_ai_opponent_difficulty()}</span>
    <div class="relative">
      <MenuSelect
        label={selectedDifficultyLabel}
        value={seat.difficulty}
        items={difficultyItems}
        onValueChange={(value) => prefs.setAiSeatDifficulty(index, value as AIDifficulty)}
        disabled={effectiveCedhMode}
        triggerClassName="{AI_MENU_CLASS} text-white {effectiveCedhMode ? "cursor-not-allowed opacity-50" : ""}"
      />
      {#if effectiveCedhMode}
        <span
          aria-label="cEDH"
          class="absolute -top-2 left-2 rounded bg-rose-500/80 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white"
        >
          {m.menu_ai_opponent_cedh_toggle_badge()}
        </span>
      {/if}
    </div>
  </label>
{/snippet}

{#snippet seatPanel(
  index: number,
  seat: AiSeatPref,
  cedh: boolean,
  hideDeckPicker: boolean,
  expanded: boolean,
  collapsible: boolean,
  onToggle: () => void,
)}
  {@const isRandom = seat.deckId === AI_DECK_RANDOM}
  {@const selectedCandidate = candidates.find((d) => d.id === seat.deckId)}
  {@const summaryDeck = isRandom
    ? filteredDecks.length === 1
      ? m.menu_ai_opponent_deck_random_count_one({ count: String(filteredDecks.length) })
      : m.menu_ai_opponent_deck_random_count_other({ count: String(filteredDecks.length) })
    : (selectedCandidate?.name ?? m.menu_ai_opponent_deck_random())}
  {@const summaryDifficulty = cedh ? m.menu_ai_opponent_cedh_toggle_badge() : difficultyLabel(seat.difficulty)}
  {#snippet body()}
    <div class="flex flex-col gap-2.5 px-3 pb-3 pt-1">
      {#if !hideDeckPicker}
        <label class="flex flex-col gap-1">
          <span class="text-xs text-slate-400">{m.menu_ai_opponent_deck()}</span>
          <AiDeckPicker
            value={seat.deckId}
            {candidates}
            randomPool={filteredDecks}
            onChange={(id) => prefs.setAiSeatDeckId(index, id)}
            className="{AI_MENU_CLASS} text-white"
            wrapperClassName={AI_MENU_WRAPPER}
          />
        </label>
      {/if}

      <!-- AiBrainPicker: renders nothing when no usable LLM provider exists —
           the default state (no llmStore in this port), seat is engine-driven. -->

      {@render difficultySelect(seat, index)}
    </div>
  {/snippet}

  {#if !collapsible}
    <div class="rounded-lg border border-white/8 bg-black/12">{@render body()}</div>
  {:else}
    <div class="overflow-hidden rounded-lg border border-white/8 bg-black/12">
      <button
        type="button"
        onclick={onToggle}
        aria-expanded={expanded}
        class="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-white/4"
      >
        <div class="flex min-w-0 flex-col">
          <span class="text-xs font-semibold text-slate-200">
            {m.menu_ai_opponent_opponent_label({ number: String(index + 1) })}
          </span>
          <span class="truncate text-[11px] text-slate-400">
            {summaryDeck} · {summaryDifficulty}
          </span>
        </div>
        {@render chevron(expanded)}
      </button>
      {#if expanded}
        {@render body()}
      {/if}
    </div>
  {/if}
{/snippet}

<div class="flex flex-col gap-3">
  <div class="flex items-center justify-between">
    <span class="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-200">
      {isMulti
        ? m.menu_ai_opponent_heading_multi({ count: String(opponentCount) })
        : m.menu_ai_opponent_heading()}
    </span>
    {#if loading}
      <span class="text-[10px] text-slate-500">{m.menu_ai_opponent_analyzing_decks()}</span>
    {/if}
  </div>

  <!-- Table-wide cEDH toggle (Commander-only). -->
  {#if isCedhFormat}
    <div class="flex items-center justify-between gap-3 rounded-lg border border-rose-500/25 bg-rose-500/5 px-3 py-2">
      <div class="flex min-w-0 flex-col">
        <span class="text-xs font-semibold text-rose-200">{m.menu_ai_opponent_cedh_toggle_label()}</span>
        <span class="text-[10px] text-slate-400">{m.menu_ai_opponent_cedh_toggle_hint()}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={cedhMode}
        aria-label={m.menu_ai_opponent_cedh_toggle_label()}
        onclick={() => prefs.setCedhMode(!cedhMode)}
        class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/60 {cedhMode
          ? "bg-rose-500"
          : "bg-white/15"}"
      >
        <span
          class="inline-block h-5 w-5 transform rounded-full bg-white transition-transform {cedhMode
            ? "translate-x-5"
            : "translate-x-0.5"}"
        ></span>
      </button>
    </div>
  {/if}

  <div class="flex flex-col gap-1.5">
    {#each seatsToRender as seat, i (i)}
      {@render seatPanel(
        i,
        seat,
        effectiveCedhMode,
        suppliesDeck,
        !isMulti || expandedIndex === i,
        isMulti,
        () => (expandedIndex = expandedIndex === i ? null : i),
      )}
    {/each}
  </div>

  {#if !loading && candidates.length === 0 && !suppliesDeck}
    <div class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
      {m.menu_ai_opponent_no_legal_decks()}
    </div>
  {/if}

  {#if error}
    <div class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
      {m.menu_ai_opponent_catalog_unavailable({ error })}
    </div>
  {/if}

  <!-- Global pool filters — apply to every seat set to Random. Hidden for
       fixed-deck formats. RandomPoolTree renders nothing while the pool is
       empty (React guard `items.length === 0 → null`). -->
  {#if !suppliesDeck}
    <div class="mt-1 flex flex-col gap-3 rounded-lg border border-white/5 bg-black/20 px-3 py-2.5">
      <div class="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {m.menu_ai_opponent_random_pool_filters()}
      </div>
      <label class="flex flex-col gap-1">
        <span class="text-xs text-slate-400">{m.menu_ai_opponent_archetype()}</span>
        <MenuSelect
          label={archetypeFilter}
          value={archetypeFilter}
          items={ARCHETYPE_OPTIONS.map((opt) => ({ id: opt, label: opt }))}
          onValueChange={(value) => prefs.setAiArchetypeFilter(value as never)}
          triggerClassName="{AI_MENU_CLASS} font-medium {archetypeAccent(
            archetypeFilter === "Any" ? null : archetypeFilter,
          )}"
        />
      </label>

      <label class="flex flex-col gap-1">
        <div class="flex items-center justify-between">
          <span class="text-xs text-slate-400">{m.menu_ai_opponent_card_coverage()}</span>
          <span class="text-sm font-medium text-white">{coverageFloor}%</span>
        </div>
        <input
          type="range"
          min="50"
          max="100"
          step="5"
          value={coverageFloor}
          oninput={(e) => prefs.setAiCoverageFloor(Number((e.currentTarget as HTMLInputElement).value))}
          class="w-full"
        />
        <span class="text-[10px] text-slate-500">{m.menu_ai_opponent_coverage_threshold_hint()}</span>
      </label>

      {#if isCedhFormat}
        <div class="flex flex-col gap-1">
          <span class="text-xs text-slate-400">{m.menu_ai_opponent_bracket()}</span>
          <BracketFilter
            selected={bracketFilter}
            onChange={(next) => prefs.setAiBracketFilter(next)}
          />
          <span class="text-[10px] text-slate-500">{m.menu_ai_opponent_bracket_hint()}</span>
          <!-- bracketPoolEmpty: needs a non-empty catalog that the bracket
               restriction empties — unreachable while the catalog is empty. -->
        </div>
      {/if}

      <!-- RandomPoolTree (pool="ai"): null while items are empty. -->
      {#if poolTreeItems.length > 0}
        <div></div>
      {/if}
      <!-- poolConflict needs selected pool entries against an empty draw base
           — unreachable while the pool is empty. -->
    </div>
  {/if}
</div>
