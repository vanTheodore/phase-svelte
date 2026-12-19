<script lang="ts">
  import { prefs } from "../../lib/store/prefs.svelte";
  import { game } from "../../lib/store/game.svelte";
  import { router } from "../../lib/router.svelte";
  import { formatMetadata, formatSuppliesDeck, isPlanechaseFamilyFormat, SETUP_FORMATS } from "../../lib/formats/formatRegistry";
  import type { FormatConfig, GameFormat, LoopDetectionMode, MatchType } from "../../lib/formats/types";
  import { U8_MAX } from "../../lib/formats/types";
    import { hordeMinimumPlayers } from "../../lib/formats/challengeDeckRegistry";
  import type { ChallengeDeck } from "../../lib/formats/types";
  import { isArchenemyFamilyFormat, FORMAT_DEFAULTS } from "../../lib/formats/formatRegistry";
  import { loopDetectionModeToQuery } from "../../lib/game/loopDetectionMode";
  import { menuButtonClass } from "../../lib/ui/menuButtonClass";
  import { DEFAULT_PILE_CHOICE, pileSourceParam, type PileChoice } from "../../lib/services/pileSource";
  import { canAttemptNativeEngine } from "../../lib/services/nativeEngine";
  import { effectiveAiDifficulty } from "../../lib/services/cedhLock";
  import { loadActiveDeckName, saveActiveDeckName } from "../../lib/services/deckHelpers";
  import { isRandomDeckSelection } from "../../lib/services/storage";
  import { useSettledAiCatalog, catalogRequestKey, useAiDeckCatalog } from "../../lib/services/aiDeckCatalog";
  import MenuShell from "../menu/MenuShell.svelte";
  import FormatPicker from "../menu/FormatPicker.svelte";
  import MyDecksSelect from "../menu/MyDecksSelect.svelte";
  import AiOpponentConfig from "../menu/AiOpponentConfig.svelte";
  import HordeDeckSelector from "./HordeDeckSelector.svelte";
  import IntegerField from "../ui/IntegerField.svelte";
  import PileSourceChoice from "../menu/PileSourceChoice.svelte";
  import ModalPanelShell from "../ui/ModalPanelShell.svelte";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * GameSetupPage (port of `pages/GameSetupPage.tsx`, 871 lines): format
   * picker modal, deck selection (MyDecksSelect), the config sidebar (life,
   * poison, players, who-goes-first, BO1/BO3, combo detector, Horde deck) and
   * the AI opponent config, all driving the same start-game URL React builds.
   * Fresh-install parity: with no deck subsystem every list is empty, Start
   * stays disabled (React's `noDeckSelected` gate), and the AI catalog
   * settles empty — the same surfaces React shows on a cold profile.
   */

  // ── Format & config state ──────────────────────────────────────────────
  let formatPickerOpen = $state(false);
  let selectedFormat = $state<GameFormat | null>(null);
  let formatConfig = $state<FormatConfig | null>(null);
  let playerCount = $state(2);
  let matchType = $state<MatchType>("Bo1");
  let activeDeckName = $state<string | null>(null);
  let firstPlayer = $state<"random" | "play" | "draw">("random");
  let legalAiDeckCount = $state<number | null>(null);
  let setupError = $state<string | null>(null);
  let pile = $state<PileChoice>(DEFAULT_PILE_CHOICE);
  let pileFormat = $state<GameFormat | null>(null);

  const prefsState = $derived(prefs.current);
  const loopDetection = $derived(prefsState.lastLoopDetection);
  const hordeChallengeDeck = $derived(prefsState.hordeChallengeDeck);

  // Bo3 ceiling: React asks the WASM engine (useBestOfThreeCeiling); without
  // it the ceiling is Bo1, so BO3 stays disabled — parity for the default
  // Commander, divergence only for formats whose ceiling would allow Bo3.
  // Function (not const) so the union type survives TS's const narrowing.
  function bo3Ceiling(): "Bo1" | "Bo3" {
    return "Bo1";
  }
  const ceiling = $derived(bo3Ceiling());
  const effectiveMatchType = $derived(matchType === "Bo3" && ceiling === "Bo3" ? "Bo3" : "Bo1");
  const bo3Disabled = $derived(playerCount !== 2 || ceiling !== "Bo3");

  // A pile is picked for one format; any format change returns to the default.
  $effect(() => {
    if (pileFormat !== selectedFormat) {
      pileFormat = selectedFormat;
      pile = DEFAULT_PILE_CHOICE;
    }
  });

  const GROUP_DOT_TONE: Record<string, string> = {
    Constructed: "bg-indigo-300",
    Commander: "bg-amber-300",
    Limited: "bg-emerald-300",
    Multiplayer: "bg-emerald-300",
  };

  // ── Derived config ─────────────────────────────────────────────────────
  const suppliesDeck = $derived(
    selectedFormat ? formatSuppliesDeck(selectedFormat as never) : false,
  );
  const formatSupportsAi = $derived(!isPlanechaseFamilyFormat(selectedFormat as never));
  const noDeckSelected = $derived(!suppliesDeck && activeDeckName === null);
  const deckBlockedForSelectedFormat = false; // no compat scanner yet — no deck can be blocked
  const aiDeckSuppliedByEngine = $derived(selectedFormat === "Horde");
  const noLegalAiDecks = $derived(!suppliesDeck && !aiDeckSuppliedByEngine && legalAiDeckCount === 0);
  const cannotStartAi = $derived(
    !formatSupportsAi ||
      noDeckSelected ||
      deckBlockedForSelectedFormat ||
      noLegalAiDecks ||
      !pile.legal,
  );
  const randomDeckSelected = $derived(isRandomDeckSelection(activeDeckName));

  const meta = $derived(selectedFormat ? formatMetadata(selectedFormat as never) : null);
  const dotTone = $derived(meta ? GROUP_DOT_TONE[meta.group] : "bg-white/30");

  // One shared catalog analysis (React useAiDeckCatalog + settled binding).
  const aiCatalog = $derived(
    useAiDeckCatalog({
      selectedFormat: formatConfig?.format ?? null,
      selectedMatchType: effectiveMatchType,
    }),
  );
  const settledAiCatalog = $derived(
    useSettledAiCatalog(aiCatalog, catalogRequestKey(formatConfig?.format ?? null, effectiveMatchType)),
  );

  // ── Setup restoration (React mount effect) ─────────────────────────────
  onMountSetup();
  function onMountSetup() {
    activeDeckName = loadActiveDeckName();
    // Direct format entry via ?format= search param.
    const fmtParam = router.params.get("format") as GameFormat | null;
    if (fmtParam && FORMAT_DEFAULTS[fmtParam]) {
      applyFormat(fmtParam);
      return;
    }
    // Restore last-used format, or default to Commander.
    const restoredLast = prefsState.lastFormat && FORMAT_DEFAULTS[prefsState.lastFormat]
      ? prefsState.lastFormat
      : null;
    const fmt = restoredLast ?? "Commander";
    const defaults = FORMAT_DEFAULTS[fmt] ?? FORMAT_DEFAULTS.Commander;
    selectedFormat = fmt;
    formatConfig = defaults;
    const restoredCount = restoredLast ? prefsState.lastPlayerCount : defaults.min_players;
    const restoreFloor =
      fmt === "Horde" ? hordeMinimumPlayers(prefsState.hordeChallengeDeck) : 0;
    playerCount = Math.max(restoredCount, restoreFloor);
    matchType = restoredLast ? prefsState.lastMatchType : "Bo1";
    // A picked archenemy seat strands when the table shrinks below it (React
    // clamp effect): clamp to the last seat, preserving intent.
    if (isArchenemyFamilyFormat(fmt) && (defaults.archenemy_player ?? 0) >= playerCount) {
      formatConfig = { ...defaults, archenemy_player: Math.max(0, playerCount - 1) };
    }
  }

  function applyFormat(format: GameFormat) {
    const defaults = FORMAT_DEFAULTS[format];
    if (!defaults) return;
    selectedFormat = format;
    formatConfig = defaults;
    const deckFloor =
      format === "Horde" ? hordeMinimumPlayers(prefs.current.hordeChallengeDeck) : defaults.min_players;
    const count = Math.max(defaults.min_players, deckFloor);
    playerCount = count;
    prefs.setLastFormat(format);
    prefs.setLastPlayerCount(count);
    if (count !== 2) {
      matchType = "Bo1";
      prefs.setLastMatchType("Bo1");
    }
    setupError = null;
  }

  function handleHordeDeckChange(deck: ChallengeDeck) {
    prefs.setHordeChallengeDeck(deck);
    const minimum = hordeMinimumPlayers(deck);
    if (playerCount < minimum) {
      playerCount = minimum;
      prefs.setLastPlayerCount(minimum);
      if (minimum !== 2) {
        matchType = "Bo1";
        prefs.setLastMatchType("Bo1");
      }
    }
  }

  function handleSelectDeck(name: string) {
    activeDeckName = name;
    saveActiveDeckName(name);
  }

  // ── Start (React handleStartAI) ────────────────────────────────────────
  function startGame() {
    const config = formatConfig;
    if (!config) return;
    if (isPlanechaseFamilyFormat(config.format as never)) return;
    if (!activeDeckName && !suppliesDeck) return;
    if (!pile.legal) return;

    const gameId = crypto.randomUUID();
    // Snapshot the per-seat AI config (React re-invokes ensureAiSeatCount
    // defensively at the click boundary).
    const opponentCount = Math.max(1, playerCount - 1);
    prefs.ensureAiSeatCount(opponentCount);
    const prefSeats = prefs.current.aiSeats.slice(0, opponentCount);
    const cedhMode = prefs.current.cedhMode;
    const aiSeats = prefSeats.map((s) => ({
      difficulty: effectiveAiDifficulty(s.difficulty, cedhMode),
      deckId: s.deckId === "Random" ? null : s.deckId,
    }));
    const headDifficulty = aiSeats[0]?.difficulty ?? "Medium";
    // Clamp a stranded archenemy seat at the submit boundary too.
    const submitConfig =
      isArchenemyFamilyFormat(config.format as never) && (config.archenemy_player ?? 0) >= playerCount
        ? { ...config, archenemy_player: playerCount - 1 }
        : config;
    void submitConfig; // engine-side config application lands with the real engine

    // The native server owns fresh AI sessions in React; the port runs the
    // local DemoEngine, so no resume pointer is written (canAttemptNativeEngine
    // is false here — first-player state still rides the URL below).
    void canAttemptNativeEngine(prefs.current.nativeEngineEnabled);

    const first = firstPlayer === "random" ? undefined : firstPlayer;
    const pileName = pileSourceParam(pile.source);
    const loopMode = loopDetectionModeToQuery(loopDetection);
    const loopParam = loopMode ? `&loop=${loopMode}` : "";
    const firstParam = first ? `&first=${first}` : "";
    const hordeDeckParam = config.format === "Horde" ? `&hordeDeck=${hordeChallengeDeck}` : "";
    const pileParam = pileName ? `&pile=${encodeURIComponent(pileName)}` : "";
    router.navigate(
      `/game/${gameId}?mode=ai&difficulty=${headDifficulty}&format=${config.format}&players=${playerCount}&match=${effectiveMatchType.toLowerCase()}${loopParam}${firstParam}${pileParam}${hordeDeckParam}`,
    );
    // React's GamePage initializes the engine from that URL; the port's
    // GameView starts the DemoEngine when the game store flips to started.
    void game.start();
  }

  function setLoopDetection(mode: LoopDetectionMode) {
    prefs.setLastLoopDetection(mode);
  }

  function setBo3(next: MatchType) {
    if (next === "Bo3" && bo3Disabled) return;
    matchType = next;
    prefs.setLastMatchType(next);
  }
</script>

{#snippet formatChipButton()}
  <div class="flex justify-center">
    <button
      type="button"
      onclick={() => (formatPickerOpen = true)}
      aria-haspopup="dialog"
      aria-expanded={formatPickerOpen}
      aria-label={meta
        ? m.gameSetup_formatChip_ariaLabel({ label: meta.label, group: meta.group })
        : m.gameSetup_formatChip_ariaLabelEmpty()}
      class="group flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[8px] border border-white/10 bg-slate-950/72 px-4 py-2.5 transition-colors hover:border-white/20 hover:bg-slate-900/88"
    >
      <span class="text-[0.62rem] font-medium uppercase tracking-[0.22em] text-slate-500">
        {m.gameSetup_formatChip_kicker()}
      </span>
      <span class="flex items-center gap-2">
        <span class="h-2 w-2 rounded-full {dotTone}" aria-hidden="true"></span>
        <span class="text-base font-medium text-white">
          {meta?.label ?? m.gameSetup_formatChip_choosePlaceholder()}
        </span>
      </span>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
        fill="currentColor"
        class="h-4 w-4 text-slate-500 transition-colors group-hover:text-slate-300"
        aria-hidden="true"
      >
        <path
          fill-rule="evenodd"
          d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.06l3.71-3.83a.75.75 0 1 1 1.08 1.04l-4.25 4.39a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z"
          clip-rule="evenodd"
        />
      </svg>
    </button>
  </div>
{/snippet}

<!--
  The page renders inside App's menu-scene (SceneParticles/vignette/sigils
  already owned by the shell, exactly like React's useInShell path where
  ScreenChrome renders null).
-->
<MenuShell
  eyebrow={m.gameSetup_eyebrow()}
  title={m.gameSetup_title()}
  layout="stacked"
  aside={formatChipButton}
>
  <!-- grid-cols-1 REQUIRED at mobile (React comment): without an explicit
       base template the grid falls back to an auto column sized by the deck
       grid's min-content and overflows the viewport. -->
  <div class="grid w-full grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_280px]">
    <!-- Deck grid -->
    <MyDecksSelect
      selectedFormat={selectedFormat}
      activeDeckName={activeDeckName}
      onSelect={handleSelectDeck}
    />

    <!-- Sidebar: first on mobile, last on desktop. -->
    <div class="order-first md:sticky md:top-8 md:order-last md:self-start">
      <div class="flex flex-col gap-4 rounded-[14px] border border-white/10 bg-slate-950/72 px-4 py-4 shadow-[0_18px_60px_rgba(0,0,0,0.24)] backdrop-blur-md">
        <!-- Primary CTA — single dominant action on this page. -->
        <button
          type="button"
          onclick={startGame}
          disabled={cannotStartAi}
          class={menuButtonClass({
            tone: "emerald",
            size: "lg",
            disabled: cannotStartAi,
            // No whitespace-nowrap: the label grows with player count and must
            // wrap within the fixed 280px sidebar instead of scrolling the page.
            className: "w-full px-6 text-center",
          })}
        >
          {playerCount > 2
            ? m.gameSetup_startMatchWithOpponents({ count: String(playerCount - 1) })
            : m.gameSetup_startMatch()}
        </button>

        <div class="border-t border-white/8"></div>

        <!-- Deck preview: React branches random / active deck / empty. With no
             deck records the active-deck branch never renders, so the empty
             placeholder is the state a fresh profile shows. -->
        {#if randomDeckSelected}
          <div>
            <div
              class="flex aspect-[5/3] items-center justify-center overflow-hidden rounded-xl border border-indigo-300/25 bg-indigo-500/10"
            >
              <div
                class="flex h-16 w-16 items-center justify-center rounded-full bg-black/30 text-indigo-100 ring-1 ring-indigo-200/25"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="h-8 w-8">
                  <path
                    d="M5.75 3.5a3.25 3.25 0 0 0-3.25 3.25.75.75 0 0 0 1.5 0A1.75 1.75 0 0 1 5.75 5h6.69l-1.22 1.22a.75.75 0 1 0 1.06 1.06l2.5-2.5a.75.75 0 0 0 0-1.06l-2.5-2.5a.75.75 0 0 0-1.06 1.06L12.44 3.5H5.75Zm8.25 9.75A1.75 1.75 0 0 1 12.25 15H5.56l1.22-1.22a.75.75 0 1 0-1.06-1.06l-2.5 2.5a.75.75 0 0 0 0 1.06l2.5 2.5a.75.75 0 0 0 1.06-1.06L5.56 16.5h6.69a3.25 3.25 0 0 0 3.25-3.25.75.75 0 0 0-1.5 0Z"
                  />
                </svg>
              </div>
            </div>
            <div class="mt-3">
              <h3 class="text-base font-semibold text-white">{m.gameSetup_deckPreview_randomTitle()}</h3>
              <p class="mt-1 text-xs leading-5 text-slate-400">
                {m.gameSetup_deckPreview_randomDescription()}
              </p>
            </div>
          </div>
        {:else if activeDeckName}
          <div>
            <div class="flex aspect-[5/3] items-center justify-center overflow-hidden rounded-xl bg-gray-800">
              <div class="h-full w-full animate-pulse bg-gray-800"></div>
            </div>
            <div class="mt-3 flex items-center gap-2">
              <h3 class="min-w-0 flex-1 truncate text-base font-semibold text-white">{activeDeckName}</h3>
            </div>
            <div class="mt-1 flex items-center gap-2">
              <span class="text-xs text-gray-300">{m.gameSetup_deckPreview_cardCount_one({ count: "0" })}</span>
            </div>
          </div>
        {:else}
          <div
            class="flex aspect-[5/3] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/12 text-center"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" class="h-10 w-10 fill-current text-slate-600">
              <path
                d="M7 3h9a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm1 3v9h7V6H8Zm-2 15h11v-2H6v2Z"
              />
            </svg>
            <p class="mt-2 text-sm text-slate-500">{m.gameSetup_selectDeckPrompt()}</p>
          </div>
        {/if}

        <div class="border-t border-white/8"></div>

        <!-- Config -->
        {#if formatConfig}
          {@const config = formatConfig}
          <div class="flex flex-col gap-3">
            <label class="flex items-center justify-between">
              <span class="text-xs text-slate-400">{m.gameSetup_config_startingLife()}</span>
              <IntegerField
                value={config.starting_life}
                min={1}
                onCommit={(starting_life) => (formatConfig = { ...config, starting_life })}
                className="w-16 rounded-lg border border-gray-700 bg-gray-800/60 px-2 py-1 text-right text-sm text-white"
              />
            </label>

            {#if config.commander_damage_threshold != null}
              <label class="flex items-center justify-between">
                <span class="text-xs text-slate-400">{m.gameSetup_config_commanderDamage()}</span>
                <IntegerField
                  value={config.commander_damage_threshold}
                  min={1}
                  onCommit={(commander_damage_threshold) =>
                    (formatConfig = { ...config, commander_damage_threshold })}
                  className="w-16 rounded-lg border border-gray-700 bg-gray-800/60 px-2 py-1 text-right text-sm text-white"
                />
              </label>
            {/if}

            {#if config.poison_counter_threshold != null}
              <label class="flex items-center justify-between">
                <span class="text-xs text-slate-400">{m.gameSetup_config_poisonCounters()}</span>
                <IntegerField
                  value={config.poison_counter_threshold}
                  min={1}
                  max={U8_MAX}
                  onCommit={(poison_counter_threshold) =>
                    (formatConfig = { ...config, poison_counter_threshold })}
                  className="w-16 rounded-lg border border-gray-700 bg-gray-800/60 px-2 py-1 text-right text-sm text-white"
                />
              </label>
            {/if}

            {#if !config.team_based && config.max_players > 2}
              <label class="flex flex-col gap-1">
                <div class="flex items-center justify-between">
                  <span class="text-xs text-slate-400">{m.gameSetup_config_players()}</span>
                  <span class="text-sm font-medium text-white">{playerCount}</span>
                </div>
                <input
                  type="range"
                  min={config.format === "Horde"
                    ? Math.max(config.min_players, hordeMinimumPlayers(hordeChallengeDeck))
                    : config.min_players}
                  max={config.max_players}
                  value={playerCount}
                  oninput={(e) => {
                    const next = Number((e.currentTarget as HTMLInputElement).value);
                    playerCount = next;
                    prefs.setLastPlayerCount(next);
                    if (next !== 2) {
                      matchType = "Bo1";
                      prefs.setLastMatchType("Bo1");
                    }
                  }}
                  class="w-full"
                />
              </label>
            {/if}

            {#if isArchenemyFamilyFormat(config.format as never)}
              <div class="flex flex-col gap-1">
                <span class="text-xs text-slate-400">{m.gameSetup_config_archenemySeat()}</span>
                <div
                  class="flex flex-wrap gap-1 rounded-[10px] border border-gray-700 bg-gray-950/70 p-1"
                >
                  {#each Array.from({ length: playerCount }, (_, seat) => seat) as seat (seat)}
                    <button
                      type="button"
                      onclick={() => (formatConfig = { ...config, archenemy_player: seat })}
                      class="min-w-0 flex-1 whitespace-nowrap rounded-[7px] px-3 py-1.5 text-xs font-medium transition-colors {(config.archenemy_player ?? 0) === seat
                        ? 'bg-indigo-600 text-white'
                        : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'}"
                    >
                      {seat === 0
                        ? m.gameSetup_config_archenemyYou()
                        : m.gameSetup_config_archenemyOpponent({ number: String(seat) })}
                    </button>
                  {/each}
                </div>
              </div>
            {/if}

            <!-- BO1 / BO3 -->
            <div class="grid grid-cols-2 gap-1 rounded-[10px] border border-gray-700 bg-gray-950/70 p-1">
              <button
                type="button"
                onclick={() => setBo3("Bo1")}
                class="rounded-[7px] px-3 py-1.5 text-xs font-medium transition-colors {effectiveMatchType === 'Bo1'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'}"
              >
                BO1
              </button>
              <button
                type="button"
                onclick={() => setBo3("Bo3")}
                disabled={bo3Disabled}
                class="rounded-[7px] px-3 py-1.5 text-xs font-medium transition-colors {effectiveMatchType === 'Bo3'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'} {bo3Disabled
                  ? 'cursor-not-allowed opacity-40'
                  : ''}"
              >
                BO3
              </button>
            </div>

            <!-- CR 732.2a: combo (infinite-loop) detector opt-in, immutable
                 once the game starts. -->
            <label class="flex flex-col gap-1">
              <span class="text-xs text-slate-400" title={m.comboDetector_title()}>
                {m.comboDetector_label()}
              </span>
              <div class="grid grid-cols-2 gap-1 rounded-[10px] border border-gray-700 bg-gray-950/70 p-1">
                <button
                  type="button"
                  onclick={() => setLoopDetection({ type: "Off" })}
                  class="rounded-[7px] px-3 py-1.5 text-xs font-medium transition-colors {loopDetection.type === 'Off'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'}"
                >
                  {m.comboDetector_off()}
                </button>
                <button
                  type="button"
                  onclick={() => setLoopDetection({ type: "Interactive" })}
                  class="rounded-[7px] px-3 py-1.5 text-xs font-medium transition-colors {loopDetection.type === 'Interactive'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'}"
                >
                  {m.comboDetector_interactive()}
                </button>
              </div>
            </label>

            <!-- Who goes first -->
            <label class="flex flex-col gap-1">
              <span class="text-xs text-slate-400">{m.gameSetup_config_whoGoesFirst()}</span>
              <div class="grid grid-cols-3 gap-1 rounded-[10px] border border-gray-700 bg-gray-950/70 p-1">
                {#each ["random", "play", "draw"] as opt (opt)}
                  <button
                    type="button"
                    onclick={() => (firstPlayer = opt as typeof firstPlayer)}
                    class="rounded-[7px] px-3 py-1.5 text-xs font-medium capitalize transition-colors {firstPlayer === opt
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'}"
                  >
                    {opt === "random"
                      ? m.gameSetup_config_firstPlayer_random()
                      : opt === "play"
                        ? m.gameSetup_config_firstPlayer_play()
                        : m.gameSetup_config_firstPlayer_draw()}
                  </button>
                {/each}
              </div>
            </label>

            {#if config.commander_damage_threshold != null}
              <div
                class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
              >
                {m.gameSetup_commanderNote({ threshold: String(config.commander_damage_threshold) })}
              </div>
            {/if}
          </div>
        {/if}

        <div class="border-t border-white/8"></div>

        <!-- Horde: pick the self-piloting deck the survivors face. -->
        {#if selectedFormat === "Horde"}
          <HordeDeckSelector value={hordeChallengeDeck} onChange={handleHordeDeckChange} />
          <div class="border-t border-white/8"></div>
        {/if}

        <PileSourceChoice
          format={selectedFormat}
          value={pile.source}
          onChange={(next) => (pile = next)}
        />

        <!-- AI opponent configuration -->
        <AiOpponentConfig
          selectedFormat={formatConfig?.format ?? null}
          selectedMatchType={effectiveMatchType}
          opponentCount={Math.max(1, playerCount - 1)}
          onCandidateCountChange={(count) => (legalAiDeckCount = count)}
          catalog={settledAiCatalog}
        />

        {#if setupError}
          <div class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {setupError}
          </div>
        {/if}

        {#if noLegalAiDecks}
          <div class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {formatConfig?.format
              ? m.gameSetup_noLegalAiDecks_withFormat({ format: formatConfig.format })
              : m.gameSetup_noLegalAiDecks_generic()}
          </div>
        {/if}

        {#if !formatSupportsAi}
          <div class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {m.gameSetup_aiUnsupportedFormat({ format: selectedFormat ?? "" })}
          </div>
        {/if}
      </div>
    </div>
  </div>
</MenuShell>

<!-- Format picker modal -->
{#if formatPickerOpen}
  <ModalPanelShell
    eyebrow={m.gameSetup_eyebrow()}
    title={m.gameSetup_formatPicker_title()}
    subtitle={m.gameSetup_formatPicker_subtitle()}
    onClose={() => (formatPickerOpen = false)}
    maxWidthClassName="max-w-3xl"
    bodyClassName="overflow-y-auto px-4 pt-4 lg:px-6 lg:pt-6"
  >
    <div class="pb-4 lg:pb-6">
      <FormatPicker
        formats={SETUP_FORMATS}
        onFormatSelect={(format) => {
          applyFormat(format);
          formatPickerOpen = false;
        }}
      />
    </div>
  </ModalPanelShell>
{/if}
