<script lang="ts">
  /**
   * DeckTile (port of `DeckTile` in `components/menu/MyDecks.tsx`): the deck
   * card — art header with color-identity pips + hover actions, solid body
   * with name/edit and count + source/legality badges.
   *
   * Slots not yet exercised (they enter with their subsystems):
   * `preconDeckOverride`/`catalogCandidate` (precon catalog) and the
   * coverage bar's compat results (WASM card-DB scans).
   */
  import * as m from "../../lib/paraglide/messages.js";
  import { representativeDeckVisual, type DeckVisualIdentity, type ParsedDeck } from "../../lib/deckParser";
  import { DECK_CONSTRUCTION_FORMATS } from "../../lib/formats/formatRegistry";
  import {
    getDeckColorIdentity,
    getDeckColorIdentityPips,
    getDeckCardCount,
    getRepresentativeDeckVisual,
  } from "../../lib/services/deckHelpers";
  import { getDeckFeedOrigin } from "../../lib/services/feedService";
  import { getCachedFeed } from "../../lib/services/feedPersistence.svelte";
  import type { FeedDeck } from "../../lib/services/feedTypes";
  import DeckArtTile from "./DeckArtTile.svelte";
  import StatusBadge from "./StatusBadge.svelte";
  import ManaSymbol from "../mana/ManaSymbol.svelte";

  interface Props {
    deckName: string;
    isActive: boolean;
    onClick: () => void;
    onEdit?: () => void;
    onDelete?: () => void;
    onAdopt?: () => void;
    hideFeedBadge?: boolean;
    feedDeckOverride?: FeedDeck;
  }

  let {
    deckName,
    isActive,
    onClick,
    onEdit,
    onDelete,
    onAdopt,
    hideFeedBadge = false,
    feedDeckOverride,
  }: Props = $props();

  // Tags whose format-family membership lights the badge emerald.
  const FORMAT_TAGS = new Set([
    ...DECK_CONSTRUCTION_FORMATS.flatMap((f) => [
      f.format.toLowerCase(),
      f.label.toLowerCase(),
      f.short_label.toLowerCase(),
    ]),
    "metagame",
  ]);

  let confirmingDelete = $state(false);
  $effect(() => {
    if (!confirmingDelete) return;
    const timer = setTimeout(() => (confirmingDelete = false), 3000);
    return () => clearTimeout(timer);
  });

  const colors = $derived(feedDeckOverride?.colors ?? getDeckColorIdentity(deckName));
  const colorPips = $derived(getDeckColorIdentityPips(colors ?? null));
  const count = $derived(
    feedDeckOverride
      ? feedDeckOverride.main.reduce((sum, e) => sum + e.count, 0)
      : getDeckCardCount(deckName),
  );
  const representativeVisual = $derived.by<DeckVisualIdentity | null>(() => {
    if (feedDeckOverride) {
      const deck: ParsedDeck = {
        main: feedDeckOverride.main,
        sideboard: feedDeckOverride.sideboard ?? [],
        commander: feedDeckOverride.commander ?? undefined,
        companion: feedDeckOverride.companion,
      };
      return representativeDeckVisual(deck);
    }
    return getRepresentativeDeckVisual(deckName);
  });
  const feedOrigin = $derived(getDeckFeedOrigin(deckName));
  const feedForBadge = $derived(feedOrigin ? getCachedFeed(feedOrigin) : null);
  const feedBadge = $derived(
    !hideFeedBadge && feedOrigin ? (feedForBadge?.name ?? m.deckTile_feedBadge()) : null,
  );
  const displayName = $derived(deckName);

  function handleKeydown(e: KeyboardEvent): void {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick();
    }
  }
</script>

<div
  role="button"
  tabindex="0"
  onclick={onClick}
  onkeydown={handleKeydown}
  class="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl bg-black/20 text-left transition hover:-translate-y-0.5 {isActive
    ? 'ring-2 ring-emerald-400/55'
    : 'ring-1 ring-white/10 hover:ring-white/25'}"
>
  <!-- Inset card-frame hairline — the mockup's "card" look. -->
  <span class="pointer-events-none absolute inset-1 z-30 rounded-[10px] ring-1 ring-white/[0.06]"></span>

  <!-- Art header: real Scryfall card art + color identity + source/state badges. -->
  <div class="relative h-28 overflow-hidden">
    <DeckArtTile visual={representativeVisual} />
    <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"></div>

    <!-- Color identity as actual Scryfall mana symbols, clustered top-right.
         A dark backing chip keeps the bright pips legible over any card art. -->
    {#if colorPips}
      <div class="absolute right-2 top-2 z-10 flex items-center gap-0.5 rounded-full bg-black/75 px-2 py-1 shadow-[0_2px_8px_rgba(0,0,0,0.6)] ring-1 ring-white/20 backdrop-blur-sm">
        {#each colorPips as color (color)}
          <ManaSymbol shard={color} size="xs" />
        {/each}
      </div>
    {/if}

    <!-- Top-left: selected check only — hover actions (delete/adopt) overlay
         this corner. -->
    {#if isActive}
      <span class="absolute left-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-[#04241a]">
        <svg viewBox="0 0 16 16" fill="currentColor" class="h-3 w-3"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-6.5 6.5a.75.75 0 0 1-1.06 0l-3-3a.75.75 0 1 1 1.06-1.06L6.75 10.19l5.97-5.97a.75.75 0 0 1 1.06 0Z" /></svg>
      </span>
    {/if}

    {#if onDelete}
      {#if confirmingDelete}
        <div class="absolute left-2 top-2 z-20 flex gap-1">
          <button
            onclick={(e) => {
              e.stopPropagation();
              onDelete();
              confirmingDelete = false;
            }}
            class="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white transition-colors hover:bg-red-500"
          >
            {m.deckTile_delete()}
          </button>
          <button
            onclick={(e) => {
              e.stopPropagation();
              confirmingDelete = false;
            }}
            class="rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-gray-300 transition-colors hover:bg-black/90"
          >
            {m.cmn_cancel()}
          </button>
        </div>
      {:else}
        <button
          onclick={(e) => {
            e.stopPropagation();
            confirmingDelete = true;
          }}
          class="absolute left-2 top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-gray-400 opacity-0 transition-opacity hover:bg-red-600 hover:text-white group-hover:opacity-100"
          title={m.deckTile_deleteTitle()}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" class="h-3.5 w-3.5">
            <path fill-rule="evenodd" d="M5 3.25V4H2.75a.75.75 0 0 0 0 1.5h.3l.815 8.15A1.5 1.5 0 0 0 5.357 15h5.285a1.5 1.5 0 0 0 1.493-1.35l.815-8.15h.3a.75.75 0 0 0 0-1.5H11v-.75A2.25 2.25 0 0 0 8.75 1h-1.5A2.25 2.25 0 0 0 5 3.25Zm2.25-.75a.75.75 0 0 0-.75.75V4h3v-.75a.75.75 0 0 0-.75-.75h-1.5ZM6.05 6a.75.75 0 0 1 .787.713l.275 5.5a.75.75 0 0 1-1.498.075l-.275-5.5A.75.75 0 0 1 6.05 6Zm3.9 0a.75.75 0 0 1 .712.787l-.275 5.5a.75.75 0 0 1-1.498-.075l.275-5.5A.75.75 0 0 1 9.95 6Z" clip-rule="evenodd" />
          </svg>
        </button>
      {/if}
    {/if}

    {#if onAdopt}
      <button
        onclick={(e) => {
          e.stopPropagation();
          onAdopt();
        }}
        class="absolute left-2 top-2 z-20 rounded bg-black/70 px-2 py-1 text-[10px] font-medium text-white opacity-0 transition-opacity hover:bg-black/90 group-hover:opacity-100"
        title={m.deckTile_copyTitle()}
      >
        {m.deckTile_copy()}
      </button>
    {/if}
  </div>

  <!-- Solid body: name + edit, then count + legality/coverage badges. -->
  <div class="relative bg-black/25 px-3 py-2.5">
    <div class="flex items-center gap-2">
      <p class="min-w-0 flex-1 truncate font-display text-[0.95rem] font-semibold tracking-[-0.01em] text-white">{displayName}</p>
      {#if onEdit}
        <button
          onclick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/35 text-gray-400 transition-colors hover:bg-indigo-600 hover:text-white"
          title={m.deckTile_edit({ name: displayName })}
          aria-label={m.deckTile_edit({ name: displayName })}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" class="h-3.5 w-3.5">
            <path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 2.474L6.226 11.16a2.25 2.25 0 0 1-.892.547l-2.115.705a.5.5 0 0 1-.632-.632l.705-2.115a2.25 2.25 0 0 1 .547-.892l7.174-7.346Z" />
            <path d="M3.75 13.5a.75.75 0 0 0 0 1.5h8.5a.75.75 0 0 0 0-1.5h-8.5Z" />
          </svg>
        </button>
      {/if}
    </div>
    <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
      <span class="font-display text-xs text-slate-400 tabular-nums">
        {count === 1
          ? m.deckTile_cardCount_one({ count: String(count) })
          : m.deckTile_cardCount_other({ count: String(count) })}
      </span>
      {#if feedBadge}
        <span
          class="max-w-[9rem] truncate rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-slate-400"
          title={feedBadge}
        >
          {feedBadge}
        </span>
      {/if}
      <div class="ml-auto flex flex-wrap items-center justify-end gap-1">
        {#if feedDeckOverride?.tags}
          {#each feedDeckOverride.tags as tag (tag)}
            <StatusBadge label={tag} active={FORMAT_TAGS.has(tag)} />
          {/each}
        {/if}
      </div>
    </div>
  </div>
</div>
