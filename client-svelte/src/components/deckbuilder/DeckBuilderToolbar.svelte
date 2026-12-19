<script lang="ts">
  /**
   * DeckBuilderToolbar (port of `deck-builder/DeckBuilderToolbar.tsx`):
   * ← Menu + the name field that IS the title (pencil affordance), the format
   * pill row at lg+ (MenuSelect below lg), and Save / Clone / Load deck….
   */
  import * as m from "../../lib/paraglide/messages.js";
  import { DECK_CONSTRUCTION_FORMATS } from "../../lib/formats/formatRegistry";
  import type { GameFormat } from "../../lib/formats/types";
  import MenuSelect from "../ui/MenuSelect.svelte";
  import FormatFilter from "./FormatFilter.svelte";

  interface Props {
    onBack: () => void;
    deckName: string;
    onDeckNameChange: (name: string) => void;
    justSaved: boolean;
    onClearJustSaved: () => void;
    onSave: () => void;
    onClone: () => void;
    canClone: boolean;
    savedDecks: string[];
    onLoad: (name: string) => void;
    format: GameFormat;
    onFormatChange: (format: GameFormat) => void;
  }

  let {
    onBack,
    deckName,
    onDeckNameChange,
    justSaved,
    onClearJustSaved,
    onSave,
    onClone,
    canClone,
    savedDecks,
    onLoad,
    format,
    onFormatChange,
  }: Props = $props();

  const formatLabel = $derived(
    DECK_CONSTRUCTION_FORMATS.find((entry) => entry.format === format)?.label ?? format,
  );
  const formatMenuItems = DECK_CONSTRUCTION_FORMATS.map(({ format: value, label }) => ({
    id: value,
    label,
  }));
  const flatDeckItems = $derived(savedDecks.map((name) => ({ id: name, label: name })));

  // React MenuSelect's default trigger chrome (its base styles when a call
  // site passes no override) — the Svelte MenuSelect styles its trigger purely
  // from the class string, so the default lands here.
  const TRIGGER_CLASS =
    "flex w-full items-center justify-between gap-2 rounded-[8px] border border-white/10 bg-slate-950/82 px-3 py-1.5 text-left text-sm text-white transition-colors";
</script>

<div
  class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/8 bg-black/18 px-3 py-2 backdrop-blur-md lg:px-4"
>
  <div class="flex min-w-0 flex-1 items-center gap-3 lg:flex-none">
    <button type="button" onclick={onBack} class="shrink-0 text-sm text-slate-400 hover:text-white">
      &larr; {m.deckBuilder_toolbar_menu()}
    </button>
    <div class="min-w-0 flex-1">
      <div class="text-[0.62rem] uppercase tracking-[0.22em] text-slate-500 lg:text-[0.68rem]">
        {m.deckBuilder_toolbar_deckBuilder()}
      </div>
      <!-- The title IS the name field — a trailing pencil signals tap-to-edit. -->
      <div class="group/name relative flex items-center">
        <input
          type="text"
          value={deckName}
          oninput={(e) => {
            onDeckNameChange(e.currentTarget.value);
            if (justSaved) onClearJustSaved();
          }}
          placeholder={m.deckBuilder_toolbar_untitledDeck()}
          aria-label={m.deckBuilder_toolbar_deckName()}
          class="w-full min-w-0 truncate rounded-md border border-transparent bg-transparent py-0.5 pl-1 pr-6 text-sm font-medium text-white placeholder-slate-500 hover:border-white/10 focus:border-white/20 focus:bg-black/18 focus:outline-none"
        />
        <svg
          viewBox="0 0 16 16"
          fill="currentColor"
          class="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-slate-500 transition-colors group-focus-within/name:text-slate-300"
          aria-hidden="true"
        >
          <path
            d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.61Zm.176 4.823L9.75 4.81l-6.286 6.287a.253.253 0 0 0-.064.108l-.558 1.953 1.953-.558a.253.253 0 0 0 .108-.064L11.189 6.25Z"
          ></path>
        </svg>
      </div>
    </div>
  </div>

  <div class="order-3 flex w-full flex-col gap-2 lg:order-none lg:w-auto lg:flex-row lg:items-center">
    <div class="w-full min-w-0 lg:hidden">
      <MenuSelect
        ariaLabel={m.deckBuilder_toolbar_format()}
        label={formatLabel}
        value={format}
        items={formatMenuItems}
        onValueChange={(id) => onFormatChange(id as GameFormat)}
        triggerClassName={TRIGGER_CLASS}
        chevronClassName="text-white/70"
        fitContainer
      />
    </div>
    <div class="hidden lg:block">
      <FormatFilter selected={format} onChange={onFormatChange} />
    </div>
  </div>

  <div
    class="flex w-full flex-wrap items-center gap-2 max-lg:order-2 max-lg:[&>*:last-child]:basis-full lg:w-auto lg:flex-nowrap"
  >
    <button
      type="button"
      onclick={onSave}
      disabled={!deckName.trim()}
      class={justSaved
        ? "shrink-0 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-sm text-emerald-200 disabled:opacity-40"
        : "shrink-0 rounded-xl border border-white/10 bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/14 disabled:opacity-40"}
    >
      {justSaved ? m.deckBuilder_toolbar_saved() : m.cmn_actions_save()}
    </button>
    <button
      type="button"
      onclick={onClone}
      disabled={!canClone}
      title={m.deckBuilder_toolbar_cloneTitle()}
      class="shrink-0 rounded-xl border border-white/10 bg-black/18 px-3 py-1.5 text-sm text-slate-200 hover:bg-white/6 disabled:opacity-40"
    >
      {m.deckBuilder_toolbar_clone()}
    </button>
    {#if savedDecks.length > 0}
      <div class="w-full min-w-0 lg:w-fit lg:shrink-0">
        <MenuSelect
          label={m.deckBuilder_toolbar_loadDeck()}
          value={deckName}
          items={flatDeckItems}
          onValueChange={onLoad}
          triggerClassName={TRIGGER_CLASS}
          chevronClassName="text-white/70"
        />
      </div>
    {/if}
  </div>
</div>
