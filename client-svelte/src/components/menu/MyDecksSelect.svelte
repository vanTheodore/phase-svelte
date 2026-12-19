<script lang="ts">
  import MenuSelect from "../ui/MenuSelect.svelte";
  import { saveActiveDeckName } from "../../lib/services/deckHelpers";
  import { formatMetadata } from "../../lib/formats/formatRegistry";
  import type { GameFormat } from "../../lib/formats/types";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * MyDecksSelect — the `mode="select" bare` subset of
   * `components/menu/MyDecks.tsx` the setup page renders: toolbar (search +
   * source filter), the pinned-format banner, and the deck grid / empty state.
   * The deck subsystem (records, card art, compat scans, feeds) is not
   * migrated, so every list is empty on a fresh profile and the component
   * renders the same empty state React shows; the grid markup stays 1:1 so
   * populated lists land without a redesign.
   */
  interface Props {
    selectedFormat?: string | null;
    /** Pushes the picked deck name (or the Random sentinel) upward. */
    onSelect: (name: string) => void;
    /** Currently active deck (localStorage-backed on the page side). */
    activeDeckName?: string | null;
  }

  let { selectedFormat = null, onSelect, activeDeckName = null }: Props = $props();

  const DECK_GRID_CLASS = "grid w-full gap-4 grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]";

  // Source filter (React selectSourceMenuItems).
  type SourceFilter = "all" | "user" | "feed" | "precon";
  let sourceFilter = $state<SourceFilter>("all");
  let searchQuery = $state("");

  // Format banner (React contextualFilter/activeFilter: select mode pins the
  // caller's format, with a Show Legal Only / Show All Decks flip).
  const contextualFilter = $derived(
    selectedFormat && formatMetadata(selectedFormat as GameFormat) ? selectedFormat : null,
  );
  let filterOverride = $state<string | null>(null);
  const activeFilter = $derived(filterOverride ?? contextualFilter ?? "all");
  const bannerLegalOnly = $derived(activeFilter !== "all");

  const sourceItems = [
    { id: "all", label: m.myDecks_sourceFilter_all() },
    { id: "user", label: m.myDecks_sourceFilter_user() },
    { id: "feed", label: m.myDecks_sourceFilter_feed() },
    { id: "precon", label: m.myDecks_sourceFilter_precon() },
  ];
  const sourceLabel = $derived(
    sourceItems.find((i) => i.id === sourceFilter)?.label ?? m.myDecks_sourceFilter_all(),
  );

  // The deck subsystem holds no records yet: every list stays empty — the
  // fresh-profile result React shows before its card DB warms.
  const userDecks: string[] = [];
  const bundleDecks: string[] = [];
  const preconDecks: string[] = [];
  const deckNames = $derived(
    sourceFilter === "user"
      ? userDecks
      : sourceFilter === "feed"
        ? bundleDecks
        : sourceFilter === "precon"
          ? preconDecks
          : [...userDecks, ...bundleDecks, ...preconDecks],
  );
  const visibleDeckCount = $derived(deckNames.length);

  function pick(name: string) {
    saveActiveDeckName(name);
    onSelect(name);
  }
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
  <!-- Toolbar: search + source filter (select mode shows no format/sort row). -->
  <div class="flex w-full min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center">
    <div class="relative min-w-0 sm:w-[182px]">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 16 16"
        fill="currentColor"
        class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
      >
        <path
          fill-rule="evenodd"
          d="M9.965 11.026a5 5 0 1 1 1.06-1.06l2.755 2.754a.75.75 0 1 1-1.06 1.06l-2.755-2.754ZM10.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z"
          clip-rule="evenodd"
        />
      </svg>
      <input
        type="text"
        value={searchQuery}
        oninput={(e) => (searchQuery = (e.currentTarget as HTMLInputElement).value)}
        placeholder={m.myDecks_searchPlaceholder()}
        aria-label={m.myDecks_searchPlaceholder()}
        class="w-full rounded-lg bg-black/30 py-1.5 pl-8 pr-3 text-xs text-slate-200 outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-white/20"
      />
    </div>

    <div class="flex w-full min-w-0 flex-col gap-2 sm:w-36 sm:flex-row sm:items-center">
      <MenuSelect
        label={sourceLabel}
        value={sourceFilter}
        items={sourceItems}
        onValueChange={(v) => (sourceFilter = v as SourceFilter)}
        triggerClassName="flex min-h-[30px] w-full items-center justify-between gap-2 whitespace-nowrap rounded bg-black/30 px-2 py-1 text-xs text-slate-300 ring-1 ring-white/10 focus-visible:ring-white/20"
      />
    </div>
  </div>

  <!-- Format-filter banner: pinning a format silently shortens the list, so
       say so and offer the Show Legal Only flip (React banner block). -->
  {#if contextualFilter}
    <div class="flex w-full items-center justify-between gap-3 rounded-xl border border-indigo-400/25 bg-indigo-500/[0.08] px-4 py-2.5">
      <div class="flex items-center gap-2 text-sm">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 16 16"
          fill="currentColor"
          class="h-3.5 w-3.5 text-indigo-300"
        >
          <path
            fill-rule="evenodd"
            d="M2 4a1 1 0 0 1 1-1h10a1 1 0 0 1 .8 1.6L10 9.333V13a1 1 0 0 1-.553.894l-2 1A1 1 0 0 1 6 14V9.333L2.2 4.6A1 1 0 0 1 2 4Z"
            clip-rule="evenodd"
          />
        </svg>
        <span class="text-indigo-100">
          {#if bannerLegalOnly}
            {m.myDecks_banner_showingLegalIn()}
            <span class="font-semibold">{contextualFilter}</span>
          {:else}
            {m.myDecks_banner_showingAllFor()}
            <span class="font-semibold">{contextualFilter}</span>
          {/if}
        </span>
        <span class="text-xs text-indigo-300/70">
          {m.myDecks_banner_deckCount({
            visible: String(visibleDeckCount),
            total: String(deckNames.length),
          })}
        </span>
      </div>
      <button
        type="button"
        onclick={() => (filterOverride = bannerLegalOnly ? "all" : contextualFilter)}
        class="rounded border border-indigo-300/25 bg-indigo-400/10 px-2.5 py-1 text-xs font-medium text-indigo-100 transition hover:bg-indigo-400/18"
      >
        {bannerLegalOnly ? m.myDecks_showAllDecks() : m.myDecks_showLegalOnly()}
      </button>
    </div>
  {/if}

  {#if visibleDeckCount === 0}
    <div class="flex w-full flex-col gap-6">
      <div
        class="flex w-full flex-col items-center justify-center gap-4 rounded-[20px] border border-dashed border-white/10 bg-black/12 px-6 py-12 text-center"
      >
        <div class="text-lg font-medium text-white">{m.myDecks_empty_title()}</div>
        <div class="max-w-md text-sm leading-6 text-slate-400">{m.myDecks_empty_selectHint()}</div>
      </div>
    </div>
  {:else}
    <div class="flex w-full flex-col gap-6">
      <div class={DECK_GRID_CLASS}>
        <!-- Random tile: disabled while the random pool resolves no candidates
             (the deck subsystem is absent → 0 candidates), active when the
             Random sentinel is selected. -->
        <button
          type="button"
          disabled
          class="group relative flex h-full min-h-[11rem] cursor-not-allowed flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-white/12 opacity-50 transition"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            class="h-8 w-8 text-gray-500"
          >
            <path
              fill-rule="evenodd"
              d="M5.75 3.25A2.75 2.75 0 0 1 8.5 6v1.19a3.25 3.25 0 0 1 1.56.94l1.75-1.75a.75.75 0 0 1 1.06 0l4.75 4.75a.75.75 0 0 1 0 1.06l-1.75 1.75a3.25 3.25 0 1 1-4.47.53H8.5A3.25 3.25 0 1 1 8.5 6h.19l-1.75 1.75a.75.75 0 0 1-1.06 0L.94 3.81a.75.75 0 0 1 0-1.06l4.75-4.75a.75.75 0 0 1 1.06 0Z"
              clip-rule="evenodd"
            />
          </svg>
          <span class="text-xs font-medium text-gray-500">{m.myDecks_randomDeckTile()}</span>
        </button>
        {#each deckNames as name (name)}
          <button
            type="button"
            onclick={() => pick(name)}
            class="group relative flex h-full min-h-[11rem] flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border p-3 text-center transition
              {activeDeckName === name
              ? 'border-indigo-300/70 bg-indigo-500/10 ring-2 ring-indigo-300/45'
              : 'border-white/12 bg-black/18 hover:border-white/25 hover:bg-white/5'}"
          >
            <svg viewBox="0 0 16 16" fill="currentColor" class="h-8 w-8 text-gray-500" aria-hidden="true">
              <path
                fill-rule="evenodd"
                d="M2.75 2.75A1.75 1.75 0 0 0 1 4.5v7A1.75 1.75 0 0 0 2.75 13.25h10.5A1.75 1.75 0 0 0 15 11.5v-7A1.75 1.75 0 0 0 13.25 2.75Zm-.75 1.75v-.25c0-.138.112-.25.25-.25h10.5c.138 0 .25.112.25.25v.25L8 7.56l-6-3.06Zm6 4.44 6-3.06V11.5c0 .138-.112.25-.25.25H2.75a.25.25 0 0 1-.25-.25V8.13l6 3.06Z"
                clip-rule="evenodd"
              />
            </svg>
            <span class="text-sm font-medium text-slate-200">{name}</span>
          </button>
        {/each}
      </div>
      <!-- RandomPoolTree (pool="human") renders only with pool items — none
           while the deck subsystem is absent (React guard L132). -->
    </div>
  {/if}
</div>
