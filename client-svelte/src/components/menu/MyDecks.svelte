<script lang="ts">
  /**
   * MyDecks — `mode="manage"` surface (port of `components/menu/MyDecks.tsx`
   * for `/my-decks`): heading + Decks/Subscriptions tabs, search + format/sort
   * toolbar, the entry-tile grid and empty states.
   *
   * Divergences (deferred subsystems, same class as the setup page's deck
   * select): saved-deck records, compat scans, feeds and folders are not
   * migrated, so every list is empty on a fresh profile and the component
   * renders exactly the manage surface React shows there. The grid markup
   * stays 1:1 so populated lists land without a redesign. The Import /
   * Preconstructed tiles render but their modals (deck parser + precon
   * catalog) land with those subsystems.
   */
  import MenuPanel from "./MenuPanel.svelte";
  import MenuSelect from "../ui/MenuSelect.svelte";
  import AddDeckTile from "./AddDeckTile.svelte";
  import { menuButtonClass } from "../../lib/ui/menuButtonClass";
  import { DECK_CONSTRUCTION_FORMATS } from "../../lib/formats/formatRegistry";
  import { connectivity } from "../../lib/store/connectivity.svelte";
  import * as m from "../../lib/paraglide/messages.js";

  interface Props {
    onCreateDeck: () => void;
    onEditDeck?: (deckName: string) => void;
  }

  let { onCreateDeck: _onCreateDeck, onEditDeck: _onEditDeck }: Props = $props();

  type DeckFilter = "all" | string;
  type DeckSort = "alpha" | "recent" | "format";
  type MyDecksTab = "decks" | "subscriptions";

  const DECK_GRID_CLASS = "grid w-full gap-4 grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]";

  const FORMAT_FILTERS: Array<{ key: DeckFilter; label: string; aetherhubUrl?: string }> = [
    { key: "all", label: "All" },
    ...DECK_CONSTRUCTION_FORMATS.map((f) => ({
      key: f.format as DeckFilter,
      label: f.label,
      aetherhubUrl:
        f.format === "Historic"
          ? "https://aetherhub.com/Metagame/Historic"
          : f.format === "Brawl"
            ? "https://aetherhub.com/Metagame/Brawl"
            : undefined,
    })),
  ];

  let activeTab = $state<MyDecksTab>("decks");
  let searchQuery = $state("");
  // Manage mode pins no format (React contextualFilter = null without
  // selectedFormat), so the active filter starts and stays "all" here.
  let activeFilter = $state<DeckFilter>("all");
  let activeSort = $state<DeckSort>("alpha");
  let sortAsc = $state(true); // React: mode !== "select"

  const activeFilterOption = $derived(FORMAT_FILTERS.find((option) => option.key === activeFilter));
  const formatMenuItems = $derived(
    FORMAT_FILTERS.map(({ key, label }) => ({
      id: key,
      label: key === "all" ? m.myDecks_filterAll() : label,
    })),
  );
  const formatMenuLabel = $derived(
    activeFilter === "all"
      ? m.myDecks_filterAll()
      : (activeFilterOption?.label ?? m.myDecks_filterAll()),
  );
  const sortMenuItems = $derived([
    { id: "alpha", label: m.myDecks_sortName() },
    { id: "recent", label: m.myDecks_sortDateAdded() },
  ]);
  const sortMenuLabel = $derived(
    sortMenuItems.find((item) => item.id === activeSort)?.label ?? m.myDecks_sortName(),
  );

  const offline = $derived(connectivity.effectiveOffline);

  // Saved-deck records are not migrated: every grid list is empty on a fresh
  // profile (the state React shows before its card DB warms and scans land).
  const visibleDeckCount = 0;

  function selectSort(value: string): void {
    const next = value as DeckSort;
    activeSort = next;
    sortAsc = next === "alpha";
  }
</script>

<MenuPanel className="flex w-full min-w-0 max-w-5xl flex-col items-center gap-6 px-4 py-5">
  <!-- Heading + manage tabs + Create New / feed actions -->
  <div class="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div class="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
      <h2 class="menu-display text-[1.9rem] leading-tight text-white">{m.myDecks_headingManage()}</h2>
      <div
        role="group"
        aria-label={m.myDecks_headingManage()}
        class="inline-flex w-fit max-w-full rounded-lg border border-white/10 p-0.5"
      >
        <button
          type="button"
          aria-pressed={activeTab === "decks"}
          onclick={() => (activeTab = "decks")}
          class="rounded-md px-3 py-3.5 text-xs font-medium whitespace-nowrap transition-colors sm:py-1.5 {activeTab ===
          'decks'
            ? 'bg-white/10 text-white'
            : 'text-slate-400 hover:text-white'}"
        >
          {m.myDecks_tabDecks()}
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "subscriptions"}
          onclick={() => (activeTab = "subscriptions")}
          class="rounded-md px-3 py-3.5 text-xs font-medium whitespace-nowrap transition-colors sm:py-1.5 {activeTab ===
          'subscriptions'
            ? 'bg-white/10 text-white'
            : 'text-slate-400 hover:text-white'}"
        >
          {m.myDecks_tabSubscriptions()}
        </button>
      </div>
    </div>
    {#if activeTab === "decks"}
      <button
        onclick={() => _onCreateDeck()}
        class="{menuButtonClass({ tone: "neutral", size: "sm" })} self-start sm:self-auto"
      >
        {m.myDecks_createNew()}
      </button>
    {:else}
      <div class="flex flex-wrap gap-2 self-start sm:self-auto">
        {#if offline}
          <p class="w-full text-xs text-amber-200 sm:w-auto sm:self-center">
            {m.feedManager_offlineUnavailable()}
          </p>
        {/if}
        <button
          disabled={offline}
          class={menuButtonClass({ tone: "neutral", size: "sm", disabled: offline })}
        >
          {m.myDecks_refreshAll()}
        </button>
        <button class={menuButtonClass({ tone: "neutral", size: "sm" })}>
          {m.myDecks_manageFeeds()}
        </button>
      </div>
    {/if}
  </div>

  {#if activeTab === "decks"}
    <!-- Search + filter/sort controls -->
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
          bind:value={searchQuery}
          placeholder={m.myDecks_searchPlaceholder()}
          class="w-full rounded-lg bg-black/30 py-1.5 pl-8 pr-3 text-xs text-slate-200 outline-none ring-1 ring-white/10 transition-colors placeholder:text-slate-500 focus:ring-white/20"
        />
      </div>

      <div class="flex w-full min-w-0 flex-col gap-2 sm:contents">
        <div class="flex min-w-0 w-full items-center gap-2 sm:w-[228px] sm:flex-none">
          <span class="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {m.myDecks_formatLabel()}
          </span>
          <div class="min-w-0 flex-1 sm:w-44 sm:flex-none">
            <MenuSelect
              ariaLabel={m.myDecks_formatLabel()}
              label={formatMenuLabel}
              value={activeFilter}
              items={formatMenuItems}
              onValueChange={(v) => (activeFilter = v as DeckFilter)}
              triggerClassName="flex min-h-[30px] w-full items-center justify-between gap-2 whitespace-nowrap rounded bg-black/30 px-2 py-1 text-xs text-slate-300 ring-1 ring-white/10 focus-visible:ring-white/20"
            />
          </div>
          {#if activeFilterOption?.aetherhubUrl}
            <a
              href={activeFilterOption.aetherhubUrl}
              target="_blank"
              rel="noopener noreferrer"
              class="shrink-0 rounded p-1 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-300"
              title={m.myDecks_browseAetherhub({ format: activeFilterOption.label })}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 16 16"
                fill="currentColor"
                class="h-3.5 w-3.5"
              >
                <path
                  fill-rule="evenodd"
                  d="M4.5 2A2.5 2.5 0 0 0 2 4.5v7A2.5 2.5 0 0 0 4.5 14h7a2.5 2.5 0 0 0 2.5-2.5V9a.75.75 0 0 0-1.5 0v2.5a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1H7a.75.75 0 0 0 0-1.5H4.5ZM9 2a.75.75 0 0 0 0 1.5h2.69L8.22 7.03a.75.75 0 1 0 1.06 1.06l3.47-3.47V7a.75.75 0 0 0 1.5 0V2H9Z"
                  clip-rule="evenodd"
                />
              </svg>
            </a>
          {/if}
        </div>
        <!-- contextualFilter chip (Show all decks) is select-mode only: manage
             mode pins no format, so React never renders it here. -->
        <div class="flex w-full items-center justify-end gap-1 sm:ml-auto sm:w-auto">
          <MenuSelect
            ariaLabel={m.myDecks_sortName()}
            label={sortMenuLabel}
            value={activeSort}
            items={sortMenuItems}
            onValueChange={selectSort}
            triggerClassName="flex min-h-[30px] w-full items-center justify-between gap-2 whitespace-nowrap rounded bg-black/30 px-2 py-1 text-xs text-slate-300 ring-1 ring-white/10 focus-visible:ring-white/20"
          />
          <button
            onclick={() => (sortAsc = !sortAsc)}
            class="rounded p-1 text-slate-400 ring-1 ring-white/10 transition-colors hover:bg-white/5 hover:text-white"
            title={sortAsc ? m.myDecks_ascending() : m.myDecks_descending()}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              class="h-3.5 w-3.5 transition-transform duration-150 {sortAsc ? '' : 'rotate-180'}"
            >
              <path
                fill-rule="evenodd"
                d="M8 3.5a.5.5 0 0 1 .354.146l4 4a.5.5 0 0 1-.708.708L8 4.707 4.354 8.354a.5.5 0 1 1-.708-.708l4-4A.5.5 0 0 1 8 3.5ZM3.5 10a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 0 1H4a.5.5 0 0 1-.5-.5Z"
                clip-rule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>

    {#if visibleDeckCount === 0}
      <div class="flex w-full flex-col gap-6">
        <div class={DECK_GRID_CLASS}>
          <!-- Entry tiles open the Import/Precon modals (deferred subsystems). -->
          <AddDeckTile label={m.myDecks_importDeckTile()} onclick={() => {}}>
            {#snippet icon()}
              <path
                d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5Z"
              />
            {/snippet}
          </AddDeckTile>
          <AddDeckTile label={m.myDecks_preconstructedTile()} onclick={() => {}}>
            {#snippet icon()}
              <path
                d="M3 3.5A1.5 1.5 0 0 1 4.5 2h7A1.5 1.5 0 0 1 13 3.5v13a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 16.5v-13Zm11.25.5a.75.75 0 0 1 .75.75v11.5a.75.75 0 0 1-1.5 0V4.75a.75.75 0 0 1 .75-.75Zm2.5 1.5a.75.75 0 0 1 .75.75v8.5a.75.75 0 0 1-1.5 0v-8.5a.75.75 0 0 1 .75-.75Z"
              />
            {/snippet}
          </AddDeckTile>
        </div>
        <div
          class="flex w-full flex-col items-center justify-center gap-4 rounded-[20px] border border-dashed border-white/10 bg-black/12 px-6 py-12 text-center"
        >
          <div class="text-lg font-medium text-white">{m.myDecks_empty_title()}</div>
          <div class="max-w-md text-sm leading-6 text-slate-400">
            {m.myDecks_empty_manageHint()}
          </div>
          <button
            onclick={() => (activeFilter = "all")}
            class={menuButtonClass({ tone: "neutral", size: "sm" })}
          >
            {m.myDecks_showAllDecksButton()}
          </button>
        </div>
      </div>
    {:else}
      <!-- Populated grid: user/folder/precon sections land with the deck
           subsystem (see component note). -->
    {/if}
  {:else}
    <!-- SubscriptionsView: subscriptions (feedPersistence) not migrated —
         the fresh-profile empty state is the whole view. -->
    <div
      class="flex w-full flex-col items-center justify-center gap-4 rounded-[20px] border border-dashed border-white/10 bg-black/12 px-6 py-12 text-center"
    >
      <div class="text-lg font-medium text-white">{m.subscriptions_emptyTitle()}</div>
      <div class="max-w-md text-sm leading-6 text-slate-400">
        {m.subscriptions_emptyDescription()}
      </div>
    </div>
  {/if}
</MenuPanel>
