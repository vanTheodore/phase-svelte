<script lang="ts">
  import { game } from "../lib/store/game.svelte";
  import { router } from "../lib/router.svelte";
  import LoadGameStateModal from "./menu/LoadGameStateModal.svelte";
  import type { PersistedGameState } from "../lib/engine/types";
  import * as m from "../lib/paraglide/messages.js";
  import { currentLocale, initLocale } from "../lib/i18n/locale.svelte";

  /**
   * Home dashboard — a structural port of
   * `components/menu/home/HomeDashboard.tsx` + `pages/MenuPage.tsx` onto the
   * embedded MenuShell layout, with Tailwind class strings lifted verbatim
   * from the React source. i18n strings come from Paraglide
   * (`messages/{en,es}.json`, keys mirroring `en/menu.json`).
   */

  // Restore the language React stored in `phase-preferences` (default en).
  initLocale();

  type Tone = "arcane" | "jade" | "ember";

  interface TileDef {
    key: string;
    tone: Tone;
    icon: string;
    /** Message fns — evaluated at render so a locale switch re-labels tiles. */
    title: () => string;
    desc: () => string;
    gated: boolean;
  }

  // ACTIONS from HomeDashboard.tsx (title/desc = menu.home.* messages).
  const ACTIONS: TileDef[] = [
    {
      key: "setup",
      tone: "arcane",
      icon: "play",
      title: () => m.menu_play_ai_title(),
      desc: () => m.menu_play_ai_desc(),
      gated: false, // the Svelte port's playable entry: starts the demo table
    },
    {
      key: "online",
      tone: "jade",
      icon: "online",
      title: () => m.menu_play_online_title(),
      desc: () => m.menu_play_online_desc(),
      gated: true,
    },
    {
      key: "draft",
      tone: "ember",
      icon: "draft",
      title: () => m.menu_draft_title(),
      desc: () => m.menu_draft_desc(),
      gated: false,
    },
  ];

  const TONE: Record<Tone, { text: string; token: string; wash: string }> = {
    arcane: {
      text: "text-arcane-text",
      token: "border-arcane/60 text-arcane-soft",
      wash: "bg-[radial-gradient(100%_120%_at_100%_0%,rgba(56,189,248,0.14),transparent_62%)]",
    },
    jade: {
      text: "text-jade-text",
      token: "border-jade/60 text-jade-soft",
      wash: "bg-[radial-gradient(100%_120%_at_100%_0%,rgba(52,211,153,0.14),transparent_62%)]",
    },
    ember: {
      text: "text-ember-text",
      token: "border-ember/60 text-ember-soft",
      wash: "bg-[radial-gradient(100%_120%_at_100%_0%,rgba(245,158,11,0.16),transparent_62%)]",
    },
  };

  const INFO_CARD = "rounded-card border border-hairline p-5 surface-card";
  const SECTION_LABEL =
    "text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-fg-meta";

  function enter(tile: TileDef) {
    if (tile.key === "setup") {
      void game.start();
    } else if (tile.key === "draft") {
      router.navigate("/draft");
    }
    // online destination is not migrated yet — inert on click, visually
    // identical to main (title carries the note).
  }

  interface CoverageRow {
    label: string;
    pct: number;
  }

  let coverage = $state<CoverageRow[]>([]);
  let loadModalOpen = $state(false);

  /** React `handleLoadState`: admit the snapshot through the engine import,
   *  then hand off to the trusted resume path. Persistence + navigation are
   *  store-owned here (`started` flips the view); IndexedDB save-game infra
   *  is not part of the Svelte port yet. */
  async function handleLoadState(state: PersistedGameState) {
    await game.loadExternalState(state);
  }

  // CoverageCard's fetch (`__COVERAGE_SUMMARY_URL__` → the R2 coverage
  // summary the React build points at). Silent-empty on failure, as React.
  $effect(() => {
    const FORMAT_DISPLAY: [string, string][] = [
      ["standard", "Standard"],
      ["commander", "Commander"],
      ["modern", "Modern"],
      ["premodern", "Premodern"],
      ["pioneer", "Pioneer"],
      ["legacy", "Legacy"],
      ["vintage", "Vintage"],
      ["pauper", "Pauper"],
      ["historic", "Historic"],
    ];
    fetch("https://data.phase-rs.dev/coverage-summary.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { coverage_by_format?: Record<string, { total_cards: number; coverage_pct: number }> } | null) => {
        const by = data?.coverage_by_format;
        if (!by) return;
        coverage = FORMAT_DISPLAY.flatMap(([k, label]) => {
          const s = by[k];
          return s && s.total_cards > 0 ? [{ label, pct: s.coverage_pct }] : [];
        });
      })
      .catch(() => {});
  });

  const coverageColor = (p: number) =>
    p > 70 ? "text-jade" : p > 40 ? "text-ember-soft" : "text-rose";
</script>

<!-- MenuPage root: menu-scene min-h-screen (React MenuPage.tsx) — the 100vh
     block stacks under the shell's 56px sticky bar, so the page grows to
     56 + 100vh exactly like main. -->
<div class="menu-scene relative flex min-h-screen flex-col overflow-hidden" lang={currentLocale()}>
  <!-- MenuShell (embedded): centered container, left-aligned stacked layout. -->
  <div
    class="relative z-10 mx-auto flex w-full flex-col justify-start max-w-[1180px] px-6 py-9 lg:px-9"
  >
  <div class="flex flex-col items-start gap-8">
    <!-- Masthead header (HomeDashboard's `header` node). -->
    <section class="flex w-full flex-col items-start">
      <div class="flex w-full flex-col items-start">
        <img
          src="/wordmark.webp"
          alt="phase.rs"
          class="h-10 w-auto drop-shadow-[0_0_16px_rgba(251,146,60,0.25)]"
          draggable="false"
        />
        <p class="mt-3 max-w-xl text-[1.02rem] leading-relaxed text-fg-muted">
          {m.menu_tagline()}
        </p>
      </div>
    </section>

    <section class="w-full">
      <div class="flex w-full flex-col gap-4">
        <!-- ResumeHero renders nothing on a fresh install (exact React
             behavior: no saved match → no hero). -->

        <!-- Three primary action tiles. -->
        <div class="grid grid-cols-1 gap-4 min-[680px]:grid-cols-3">
          {#each ACTIONS as action (action.key)}
            {@const t = TONE[action.tone]}
            <button
              type="button"
              disabled={action.gated}
              onclick={() => enter(action)}
              title={action.gated ? "Route not yet migrated in the Svelte port" : undefined}
              class={`group relative isolate flex min-h-[178px] overflow-hidden rounded-[12px] border text-left shadow-[0_12px_30px_rgba(0,0,0,0.22)] transition-all duration-200 surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060a16] ${
                action.gated
                  ? "cursor-not-allowed opacity-50"
                  : "cursor-pointer border-white/10 hover:-translate-y-0.5 hover:border-hairline-hover hover:shadow-[0_18px_38px_rgba(0,0,0,0.32)]"
              }`}
            >
              <span aria-hidden="true" class="pointer-events-none absolute inset-0 {t.wash}"></span>
              <div
                aria-hidden="true"
                class="pointer-events-none absolute -right-4 -top-5 h-32 w-32 opacity-[0.10] transition-all duration-300 group-hover:-right-1 group-hover:opacity-[0.16]"
              >
                <img
                  src={`/icons/sections/${action.icon}.png`}
                  alt=""
                  aria-hidden="true"
                  draggable="false"
                  class="h-32 w-32"
                />
              </div>
              <div class="relative z-10 flex w-full flex-col items-start px-5 py-5">
                <span
                  class={`flex h-10 w-10 items-center justify-center rounded-[9px] border bg-black/28 shadow-[inset_0_1px_rgba(255,255,255,0.07)] ${t.token}`}
                >
                  <img
                    src={`/icons/sections/${action.icon}.png`}
                    alt=""
                    aria-hidden="true"
                    draggable="false"
                    class="h-5 w-5"
                  />
                </span>
                <div class="mt-auto max-w-[15.5rem] pt-5">
                  <h2 class="font-display text-[1.35rem] font-semibold leading-none tracking-[-0.025em] text-fg">
                    {action.title()}
                  </h2>
                  <p class="mt-2 text-[0.84rem] leading-snug text-fg-card-body">{action.desc()}</p>
                  <span
                    class={`mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] ${t.text}`}
                  >
                    {m.menu_enter()}
                    <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-current transition-transform duration-150 group-hover:translate-x-0.5"
                      ><path d="m13.2 5.4 1.4-1.4 8 8-8 8-1.4-1.4 5.6-5.6H2v-2h16.8l-5.6-5.6Z" /></svg
                    >
                  </span>
                </div>
              </div>
            </button>
          {/each}
        </div>

        <!-- Info row: ActiveDeckCard (fresh = empty variant) + CoverageCard. -->
        <div class="grid grid-cols-1 gap-4 min-[760px]:grid-cols-2">
          <button
            type="button"
            class="{INFO_CARD} flex cursor-pointer flex-col items-start text-left transition-colors hover:border-hairline-hover"
          >
            <div class={SECTION_LABEL}>{m.menu_active_deck()}</div>
            <p class="mt-2 text-sm text-fg-muted">{m.menu_no_active_deck()}</p>
          </button>

          {#if coverage.length > 0}
            <button type="button" class="{INFO_CARD} cursor-pointer text-left transition-colors hover:border-hairline-hover">
              <div class="{SECTION_LABEL} mb-3 flex items-center gap-2">
                <img src="/icons/sections/coverage.png" alt="" aria-hidden="true" class="h-3.5 w-3.5 opacity-70" />
                {m.menu_coverage_heading()}
              </div>
              <div class="grid grid-cols-2 gap-x-5 gap-y-1.5">
                {#each coverage as row (row.label)}
                  <div class="flex items-center justify-between text-[12.5px] text-fg-muted">
                    <span class="text-[11px] font-semibold uppercase tracking-wide text-fg-meta">{row.label}</span>
                    <span class="font-mono tabular-nums {coverageColor(row.pct)}">{row.pct.toFixed(0)}%</span>
                  </div>
                {/each}
              </div>
            </button>
          {/if}
        </div>
      </div>
    </section>
  </div>
</div>

<!-- MenuPage footer block (load-state, alpha note, disclaimer, sign-off). -->
<div class="mx-auto flex w-full max-w-[1180px] flex-col items-center gap-4 px-7 pb-12">
  <button
    type="button"
    onclick={() => (loadModalOpen = true)}
    class="flex items-center gap-2 rounded-[8px] border border-hairline-strong bg-slate-950/72 px-4 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:border-hairline-hover hover:bg-slate-900 hover:text-white"
  >
    <svg aria-hidden="true" viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0 fill-current">
      <path
        d="M12 3a1 1 0 0 1 1 1v8.59l2.3-2.3a1 1 0 1 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.42l2.3 2.3V4a1 1 0 0 1 1-1ZM5 19a1 1 0 0 1 1-1h12a1 1 0 1 1 0 2H6a1 1 0 0 1-1-1Z"
      />
    </svg>
    {m.menu_load_game_state()}
  </button>

  <div
    class="max-w-md rounded-[10px] border border-ember/20 bg-amber-950/20 px-4 py-2.5 text-center text-sm text-ember-text/70"
  >
    <span class="font-semibold text-ember-soft/90">{m.menu_alpha_label()}</span>{m.menu_alpha_message()}
  </div>

  <p class="max-w-2xl text-balance text-center text-[0.68rem] leading-5 text-slate-500/70">
    {m.menu_disclaimer()}
  </p>

  <p class="text-[11px] tracking-wide text-slate-600">made with ❤️ by matt evans :: 2026</p>
  </div>
</div>

<LoadGameStateModal
  open={loadModalOpen}
  onClose={() => (loadModalOpen = false)}
  onLoaded={handleLoadState}
/>
