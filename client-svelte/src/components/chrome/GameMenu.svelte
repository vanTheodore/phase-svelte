<script lang="ts">
  import { game } from "../../lib/store/game.svelte";
  import { settings } from "../../lib/store/prefs.svelte";
  import { currentLocale } from "../../lib/i18n/locale.svelte";
  import * as m from "../../lib/paraglide/messages.js";
  import VolumeControl from "./VolumeControl.svelte";
  import FullscreenButton from "./FullscreenButton.svelte";

  /**
   * GameMenu.tsx — the fixed top-left launcher: round cyan-glow roundel with
   * the hamburger, then the w-72 dropdown (volume/fullscreen row, View /
   * Tools / Game sections, danger Concede, Main Menu, version footer).
   * Classes and structure are lifted verbatim; surfaces the port has not
   * migrated yet (Settings, Help, Sandbox Tools, card report) are inert with
   * a title note, like the menu tiles on the home dashboard.
   *
   * EngineModeBadge is omitted: it renders null in a plain browser build
   * (canAttemptNativeEngine is desktop-shell only).
   */

  let open = $state(false);
  let menuEl = $state<HTMLDivElement | undefined>(undefined);

  // Local toggles whose React counterparts live in page/store state the port
  // hasn't wired: the labels and pressed dots still behave identically.
  let debugInteractionMode = $state(false);
  let debugClickModeButtonVisible = $state(true);
  let showAiHand = $state(false);

  const gameOver = $derived(
    game.snapshot?.state.waiting_for.type === "GameOver",
  );

  // React: gameMenuOpen lives in the ui store; close when a surface opens or
  // the game page unmounts, and on outside mousedown while open.
  $effect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (menuEl && !menuEl.contains(e.target as Node)) open = false;
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  });

  function close() {
    open = false;
  }

  function concede() {
    close();
    if (!gameOver) game.dispatch({ type: "Concede" });
  }

  function mainMenu() {
    close();
    game.reset();
  }

  const REPO = "https://github.com/phase-rs/phase";
  const VERSION = "0.146.0";
</script>
{#key currentLocale()}

<!-- Row, not a column: the engine badge sits beside the menu button (the
     badge itself renders null in plain-browser builds). The dropdown below is
     absolutely positioned, so it stays anchored to this container's left
     edge and is unaffected by the row's flow. -->
<div
  bind:this={menuEl}
  data-game-menu-anchor
  class="fixed z-40 flex items-center gap-2"
  style:left="calc(env(safe-area-inset-left) + 0.5rem + var(--game-left-rail-offset, 0px))"
  style:top="calc(env(safe-area-inset-top) + var(--game-top-overlay-offset, 0px) + 0.75rem)"
>
  <div
    class="game-scaled-chrome flex h-9 w-9 items-center justify-center rounded-full border border-cyan-200/45 bg-slate-950/84 shadow-[0_8px_22px_rgba(0,0,0,0.32),0_0_14px_rgba(34,211,238,0.22)] backdrop-blur-md"
  >
    <button
      type="button"
      onclick={() => (open = !open)}
      class="flex h-7 w-7 items-center justify-center rounded-full border transition-colors {open
        ? 'border-cyan-200/80 bg-cyan-300/18 text-cyan-50'
        : 'border-white/15 bg-white/7 text-gray-100 hover:border-cyan-200/70 hover:bg-cyan-300/14'}"
      aria-label={m.gm_menu()}
      title={m.gm_menu()}
      aria-haspopup="true"
      aria-expanded={open}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4"
        ><path
          fill-rule="evenodd"
          d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75ZM2 10a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Zm0 5.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z"
          clip-rule="evenodd"
        /></svg
      >
    </button>
  </div>
  {#if open}
    <div
      aria-label={m.gm_menu()}
      class="game-menu-scroll thin-scrollbar absolute left-0 top-full mt-1 w-72 max-w-[calc(100vw-1rem)] touch-pan-y overflow-y-auto overscroll-contain rounded-lg border border-gray-700 bg-gray-900/95 py-1 shadow-xl backdrop-blur-sm"
    >
      <div class="mb-1 flex items-center gap-1 border-b border-gray-700/80 px-2 pb-1">
        <VolumeControl />
        <FullscreenButton />
      </div>

      <div class="px-3 pb-1 pt-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
        {m.gm_sections_view()}
      </div>
      <div class="my-1 border-t border-gray-700/70"></div>

      <div class="px-3 pb-1 pt-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
        {m.gm_sections_tools()}
      </div>
      <button
        type="button"
        onclick={close}
        title="Card report dialog not yet migrated in the Svelte port"
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <svg
            aria-hidden="true"
            class="h-4 w-4 shrink-0 text-red-400"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.7"
            viewBox="0 0 20 20"><path d="M5 3v14" /><path d="M5 4h9l-1.5 3L14 10H5" /></svg
          >
          <span class="min-w-0 whitespace-normal">{m.gm_report_card()}</span>
        </span>
      </button>
      <button
        type="button"
        onclick={close}
        title="Sandbox Tools not yet migrated in the Svelte port"
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span class="min-w-0 whitespace-normal">{m.gm_open_sandbox_tools()}</span>
        </span>
      </button>
      <button
        type="button"
        onclick={() => {
          debugInteractionMode = !debugInteractionMode;
          close();
        }}
        aria-pressed={debugInteractionMode}
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            class="h-2 w-2 shrink-0 rounded-full {debugInteractionMode
              ? 'bg-amber-300'
              : 'bg-gray-700'}"></span>
          <span class="min-w-0 whitespace-normal">{m.gm_click_mode()}</span>
        </span>
        <span class="shrink-0 font-mono text-xs text-gray-500">K</span>
      </button>
      <button
        type="button"
        onclick={() => {
          debugClickModeButtonVisible = !debugClickModeButtonVisible;
          close();
        }}
        aria-pressed={debugClickModeButtonVisible}
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            class="h-2 w-2 shrink-0 rounded-full {debugClickModeButtonVisible
              ? 'bg-amber-300'
              : 'bg-gray-700'}"></span>
          <span class="min-w-0 whitespace-normal">{m.gm_click_mode_button()}</span>
        </span>
        <span class="shrink-0 font-mono text-xs text-gray-500">
          {debugClickModeButtonVisible ? m.gm_shown() : m.gm_hidden()}
        </span>
      </button>

      <div class="my-1 border-t border-gray-700/70"></div>

      <div class="px-3 pb-1 pt-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
        {m.gm_sections_game()}
      </div>
      <button
        type="button"
        onclick={() => {
          game.toggleLog();
          close();
        }}
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span class="min-w-0 whitespace-normal">
            {game.logOpen ? m.gm_close_game_log() : m.gm_open_game_log()}
          </span>
        </span>
      </button>
      <button
        type="button"
        onclick={() => {
          settings.open();
          close();
        }}
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span class="min-w-0 whitespace-normal">{m.gm_settings()}</span>
        </span>
      </button>
      <button
        type="button"
        onclick={close}
        title="Help sheet not yet migrated in the Svelte port"
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span class="min-w-0 whitespace-normal">{m.gm_help_shortcuts()}</span>
        </span>
        <span class="shrink-0 font-mono text-xs text-gray-500">?</span>
      </button>
      <button
        type="button"
        onclick={() => {
          showAiHand = !showAiHand;
          close();
        }}
        aria-pressed={showAiHand}
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span class="min-w-0 whitespace-normal">
            {showAiHand ? m.gm_hide_ai_hand() : m.gm_show_ai_hand()}
          </span>
        </span>
      </button>

      <div class="my-1 border-t border-gray-700"></div>

      {#if !gameOver}
        <button
          type="button"
          onclick={concede}
          class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-red-400 transition-colors hover:bg-red-900/30 hover:text-red-300"
        >
          <span class="flex min-w-0 items-center gap-2">
            <span class="min-w-0 whitespace-normal">{m.gm_concede()}</span>
          </span>
        </button>
      {/if}
      <button
        type="button"
        onclick={mainMenu}
        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm leading-tight text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span class="min-w-0 whitespace-normal">{m.gm_main_menu()}</span>
        </span>
      </button>

      <div class="my-1 border-t border-gray-700"></div>

      <div
        class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-3 py-1.5 text-[10px] text-slate-500"
      >
        <a
          href={REPO}
          target="_blank"
          rel="noopener noreferrer"
          class="transition-colors hover:text-white">v{VERSION}</a
        >
      </div>
    </div>
  {/if}
</div>
{/key}
