<script lang="ts">
  import ModalPanelShell from "../ui/ModalPanelShell.svelte";
  import ConfirmDialog from "../ui/ConfirmDialog.svelte";
  import MenuSelect from "../ui/MenuSelect.svelte";
  import LanguageFlag from "../ui/LanguageFlag.svelte";
  import SettingsSection from "./SettingsSection.svelte";
  import SettingGroup from "./SettingGroup.svelte";
  import {
    prefs,
    settings,
    ANIMATION_SPEED_DEFAULT,
    ANIMATION_SPEED_MAX,
    ANIMATION_SPEED_MIN,
    ANIMATION_SPEED_STEP,
    PACING_CATEGORIES,
    PACING_DEFAULT,
    PACING_MAX,
    PACING_MIN,
    PACING_STEP,
    CARD_PREVIEW_HOVER_DELAY_MIN,
    CARD_PREVIEW_HOVER_DELAY_MAX,
    CARD_PREVIEW_HOVER_DELAY_STEP,
  } from "../../lib/store/prefs.svelte";
  import * as m from "../../lib/paraglide/messages.js";
  import { currentLocale } from "../../lib/i18n/locale.svelte";

  /**
   * PreferencesModal.tsx — Svelte twin: shell + 8-tab nav + every settings
   * group bound to the prefs store (localStorage `phase-preferences`, shared
   * with React). Deferred ports render as visible "note" rows: LLM opponents
   * (ai tab), sleeve picker library, art-chain set lookup, troubleshooting
   * dialog, offline prep / visual packs, flex-layout edit mode.
   */

  const SETTINGS_TABS = [
    { id: "gameplay" },
    { id: "ai" },
    { id: "experimental" },
    { id: "visual" },
    { id: "combat" },
    { id: "audio" },
    { id: "multiplayer" },
    { id: "data" },
  ] as const;
  type TabId = (typeof SETTINGS_TABS)[number]["id"];

  const LANGUAGE_OPTIONS = [
    { value: "en", label: "English" },
    { value: "es", label: "Español" },
    { value: "fr", label: "Français" },
    { value: "de", label: "Deutsch" },
    { value: "it", label: "Italiano" },
    { value: "pt", label: "Português" },
    { value: "pl", label: "Polski" },
    { value: "ja", label: "日本語" },
    { value: "zh", label: "简体中文" },
  ];

  const CARD_SIZES = ["small", "medium", "large"] as const;
  const COMMAND_ZONE_DISPLAYS = ["auto", "inline", "compact"] as const;
  const ZONE_COLLAPSE_MODES = ["auto", "on", "off"] as const;
  const CARD_PREVIEW_MODES = ["follow", "side", "shift"] as const;
  const DRAFT_CARD_PREVIEW_MODES = ["none", "follow", "side", "shift"] as const;
  const DRAFT_CONFIRM_OPTIONS = ["disabled", "enabled"] as const;
  const SPELL_PAYMENT_MODES = ["auto", "autoExceptSacrificialMana", "manual"] as const;
  const VFX_QUALITIES = ["full", "reduced", "minimal"] as const;

  const BOARD_BACKGROUND_GROUPS: {
    labelKey: string;
    options: { value: string; label?: string; labelKey?: string }[];
  }[] = [
    {
      labelKey: "settings_gameplay_board_background_groups_automatic",
      options: [
        { value: "auto-wubrg", labelKey: "settings_gameplay_board_background_options_auto_match_deck" },
        { value: "random", labelKey: "settings_gameplay_board_background_options_random" },
      ],
    },
    {
      labelKey: "settings_gameplay_board_background_groups_battlefields",
      options: [
        { value: "air_angelic_sky", label: "Angelic Sky (White)" },
        { value: "water_moonlit_ocean_temple", label: "Ocean Temple (Blue)" },
        { value: "shadow_moon_coven_sanctum", label: "Moon Coven Sanctum (Black)" },
        { value: "fire_molten", label: "Molten (Red)" },
        { value: "earth_snowy_forest", label: "Snowy Forest (Green)" },
      ],
    },
    {
      labelKey: "settings_gameplay_board_background_groups_plain",
      options: [
        { value: "plain_slate", label: "Slate" },
        { value: "plain_midnight", label: "Midnight" },
        { value: "plain_charcoal", label: "Charcoal" },
        { value: "plain_forest", label: "Forest" },
        { value: "plain_indigo", label: "Indigo" },
        { value: "plain_crimson", label: "Crimson" },
      ],
    },
    {
      labelKey: "settings_gameplay_board_background_groups_custom",
      options: [{ value: "custom", labelKey: "settings_gameplay_board_background_options_custom_url" }],
    },
    {
      labelKey: "settings_gameplay_board_background_groups_off",
      options: [{ value: "none", labelKey: "settings_gameplay_board_background_options_none" }],
    },
  ];

  const ESCALATE_AFTER_MS = 10_000; // game/priorityAttention.ts
  const CARD_ANIMATION_STYLES = ["webgl", "classic"] as const;
  const ART_CHAIN_RULES = [
    "source_printing",
    "newest",
    "oldest",
    "prefer_borderless",
    "prefer_extended",
  ] as const;
  const prefsState = $derived(prefs.current);

  let activeTab = $state<TabId>("gameplay");
  let confirmResetOpen = $state(false);
  let importFile = $state<File | null>(null);
  let importError = $state("");
  let importStatus = $state("");
  let exportStatus = $state("");
  let exportError = $state("");
  let displayName = $state(prefsState.displayName);
  let themeImportUrl = $state("");
  let themeImportError = $state("");
  let themeImported = $state(false);
  let artChainSetInput = $state("");

  function formatSpeed(value: number, max: number, labels: { instant: string; slowest: string }): string {
    if (value >= max) return labels.instant;
    if (value <= 0) return labels.slowest;
    return `${value.toFixed(2)}×`;
  }

  function labelOf(key: string): string {
    const fn = (m as unknown as Record<string, (() => string) | undefined>)[key];
    return typeof fn === "function" ? fn() : key;
  }

  function optLabel(key: string | undefined, fallback: string): string {
    if (!key) return fallback;
    return labelOf(key);
  }

  const boardBackgroundItems = $derived(
    BOARD_BACKGROUND_GROUPS.flatMap((g) =>
      g.options.map((o) => ({ id: o.value, label: optLabel(o.labelKey, o.label ?? o.value) })),
    ),
  );
  const selectedBoardBackgroundLabel = $derived(
    boardBackgroundItems.find((o) => o.id === prefsState.boardBackground)?.label ?? prefsState.boardBackground,
  );

  const themeItems = $derived([
    { id: "planeswalker", label: "Planeswalker" },
    ...prefsState.customThemeUrls.map((t) => ({ id: t.id, label: t.id })),
  ]);
  const selectedThemeLabel = $derived(
    themeItems.find((t) => t.id === prefsState.audioThemeId)?.label ?? prefsState.audioThemeId,
  );

  const priorityAlertDescription = m.settings_gameplay_priority_alerts_description({
    seconds: String(Math.round(ESCALATE_AFTER_MS / 1000)),
  });

  const allPacingAtDefault = $derived(
    Math.abs(prefsState.animationSpeedMultiplier - ANIMATION_SPEED_DEFAULT) < 1e-9 &&
      PACING_CATEGORIES.every((c) => Math.abs(prefsState.pacingMultipliers[c] - PACING_DEFAULT) < 1e-9),
  );

  function exportBackup() {
    exportError = "";
    try {
      const payload = JSON.stringify({ state: prefsState, version: 42 }, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `phase-preferences-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      exportStatus = m.settings_data_backup_downloaded();
    } catch {
      exportStatus = "";
      exportError = m.settings_data_import_mode_title();
    }
  }

  async function confirmImport(mode: "overwrite" | "merge") {
    const file = importFile;
    importFile = null;
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { state?: Record<string, unknown> };
      const incoming = parsed.state ?? parsed;
      if (mode === "overwrite") prefs.resetAll();
      let count = 0;
      for (const [k, v] of Object.entries(incoming)) {
        if (k in prefs.current) {
          prefs.set(k as keyof typeof prefs.current, v as never);
          count += 1;
        }
      }
      importError = "";
      importStatus = count === 1
        ? m.settings_data_imported_one({ count: String(count) })
        : m.settings_data_imported_other({ count: String(count) });
    } catch {
      importStatus = "";
      importError = m.settings_data_import_mode_message();
    }
  }

  async function importTheme() {
    themeImportError = "";
    themeImported = false;
    const url = themeImportUrl.trim();
    if (!url) return;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (typeof data !== "object" || data === null) throw new Error();
      prefs.set("customThemeUrls", [...prefsState.customThemeUrls, { id: `custom-${Date.now()}`, url }]);
      themeImported = true;
      themeImportUrl = "";
    } catch (err) {
      themeImportError = err instanceof Error && err.message ? err.message : m.settings_audio_theme_import_failed();
    }
  }
</script>

{#snippet note(text: string)}
  <p class="rounded-[8px] border border-white/10 bg-slate-950/50 px-3 py-2 text-xs text-slate-500">{text}</p>
{/snippet}

{#snippet toggleRow(label: string, checked: boolean, onchange: (v: boolean) => void, description = "")}
  <label class="flex min-h-11 cursor-pointer items-start gap-2">
    <input type="checkbox" class="mt-1 accent-cyan-500" {checked} onchange={(e) => onchange(e.currentTarget.checked)} />
    <span class="text-sm text-slate-200">
      {label}
      {#if description}
        <span class="mt-0.5 block text-xs leading-relaxed text-slate-400">{description}</span>
      {/if}
    </span>
  </label>
{/snippet}

{#snippet volumeRow(label: string, value: number, onchange: (v: number) => void)}
  <div class="mb-5">
    <div class="mb-2 flex items-center justify-between gap-3">
      <label class="text-[0.68rem] font-semibold tracking-[0.18em] uppercase text-slate-500">{label}</label>
      <span class="text-xs text-slate-400 sm:w-10 sm:text-right">{value}%</span>
    </div>
    <input
      type="range"
      min="0"
      max="100"
      {value}
      aria-label={label}
      oninput={(e) => onchange(Number(e.currentTarget.value))}
      class="w-full cursor-pointer accent-cyan-500"
    />
  </div>
{/snippet}

{#snippet multiplierRow(
  label: string,
  description: string,
  value: number,
  min: number,
  max: number,
  step: number,
  onchange: (v: number) => void,
  onreset: () => void,
  atDefault: boolean,
)}
  <div>
    <div class="mb-2 flex items-baseline justify-between gap-3">
      <label class="text-[0.68rem] font-semibold tracking-[0.18em] uppercase text-slate-500">{label}</label>
      <span class="font-mono text-xs tabular-nums text-slate-300">
        {formatSpeed(value, max, { instant: m.settings_pacing_instant(), slowest: m.settings_pacing_slowest() })}
      </span>
    </div>
    <div class="flex items-center gap-2">
      <input
        type="range"
        {min}
        {max}
        {step}
        {value}
        aria-label={label}
        oninput={(e) => onchange(Number(e.currentTarget.value))}
        class="h-2 flex-1 cursor-pointer rounded-full bg-slate-700 accent-cyan-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-200 focus-visible:outline-offset-2 focus-visible:ring-2 focus-visible:ring-cyan-400/70"
      />
      <button
        type="button"
        onclick={onreset}
        disabled={atDefault}
        aria-label={m.settings_pacing_reset_slider_label({ label })}
        title={atDefault ? m.settings_pacing_at_default() : m.settings_pacing_reset_to_default()}
        class="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-black/18 text-slate-300 transition-all {atDefault
          ? 'cursor-not-allowed text-slate-700'
          : 'text-slate-300 hover:text-cyan-200'}"
      >
        <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 12a9 9 0 1 0 3-6.7" />
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 4v5h5" />
        </svg>
      </button>
    </div>
    {#if description}
      <p class="mt-2 text-xs text-slate-500">{description}</p>
    {/if}
  </div>
{/snippet}

{#snippet segmentedRow<T extends string>(
  label: string,
  value: T,
  options: readonly T[],
  idLabels: Record<string, string>,
  onchange: (v: T) => void,
  description = "",
)}
  <div class="mb-5">
    <p class="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] uppercase text-slate-500">{label}</p>
    <div class="inline-flex rounded-[8px] border border-white/10 bg-black/20 p-0.5">
      {#each options as opt (opt)}
        <button
          type="button"
          role="radio"
          aria-checked={value === opt}
          onclick={() => onchange(opt)}
          class="rounded-[6px] px-2.5 py-1.5 text-xs font-medium transition {value === opt
            ? 'bg-white/10 text-white'
            : 'text-slate-400 hover:text-slate-200'}"
        >
          {idLabels[opt] ?? opt}
        </button>
      {/each}
    </div>
    {#if description}
      <p class="mt-2 text-xs leading-relaxed text-slate-500">{description}</p>
    {/if}
  </div>
{/snippet}

{#if settings.isOpen}
  {#key currentLocale()}
  <ModalPanelShell
    title={m.settings_modal_title()}
    subtitle={m.settings_modal_subtitle()}
    maxWidthClassName="max-w-5xl"
    bodyClassName="flex min-h-full flex-col md:flex-row md:overflow-y-auto"
    onClose={() => settings.close()}
  >
    <aside
      class="flex shrink-0 gap-2 overflow-x-auto border-b border-white/10 bg-[#090e1a]/85 p-3 md:w-[200px] md:flex-col md:overflow-x-visible md:border-b-0 md:border-r md:p-4"
    >
      {#each SETTINGS_TABS as tab (tab.id)}
        <button
          type="button"
          onclick={() => (activeTab = tab.id)}
          aria-current={activeTab === tab.id ? "true" : undefined}
          class="min-h-11 min-w-fit rounded-[16px] border px-3 py-2.5 text-[11px] font-semibold tracking-[0.16em] uppercase transition {activeTab ===
          tab.id
            ? 'border-sky-400/60 bg-sky-500/14 text-sky-100'
            : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/14 hover:bg-white/[0.05] hover:text-slate-200'}"
        >
          {labelOf(`settings_tabs_${tab.id}`)}
        </button>
      {/each}
      <div class="mt-auto hidden md:block">
        <button
          type="button"
          disabled
          title={m.cmn_troubleshooting()}
          class="min-h-11 w-full rounded-[16px] border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[11px] font-semibold tracking-[0.16em] uppercase text-slate-400"
        >
          {m.cmn_troubleshooting()}
        </button>
        <p class="mt-2 px-1 text-[0.6rem] leading-snug text-slate-600">{m.settings_note_pending()}</p>
      </div>
    </aside>

    <div class="thin-scrollbar min-w-0 flex-1 p-4 md:overflow-y-auto md:p-5">
      {#if activeTab === "gameplay"}
        <h2 id="settings-tab-gameplay" class="sr-only">{m.settings_tabs_gameplay()}</h2>
        <SettingsSection title={m.settings_gameplay_title()}>
          <SettingGroup label={m.settings_gameplay_language()}>
            <div class="flex flex-wrap gap-2">
              {#each LANGUAGE_OPTIONS as opt (opt.value)}
                {@const selected = prefsState.language === opt.value}
                <button
                  type="button"
                  onclick={() => prefs.setLanguage(opt.value)}
                  aria-pressed={selected}
                  aria-label={opt.label}
                  class="flex min-h-11 items-center gap-2 rounded-[14px] border px-3 py-2.5 text-sm transition-colors {selected
                    ? 'border-sky-400/60 bg-sky-400/15 text-white'
                    : 'border-white/10 bg-black/18 text-slate-200 hover:border-white/25 hover:text-white'}"
                >
                  <LanguageFlag lng={opt.value} class="h-4 w-6 shrink-0 rounded-sm" />
                  <span>{opt.label}</span>
                </button>
              {/each}
            </div>
          </SettingGroup>

          <SettingGroup label={m.settings_gameplay_card_size()}>
            <div class="grid grid-cols-3 gap-2">
              {#each CARD_SIZES as size (size)}
                {@const selected = prefsState.cardSize === size}
                <button
                  type="button"
                  onclick={() => prefs.set("cardSize", size)}
                  class="rounded-[12px] border px-2 py-3 text-sm font-semibold transition {selected
                    ? 'border-sky-400/55 bg-sky-500/14 text-sky-100'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/14 hover:bg-white/[0.05]'}"
                >
                  <span class="text-[0.62rem] font-semibold tracking-[0.14em] uppercase opacity-70">A</span>
                  <span class="ml-1">{labelOf(`settings_gameplay_card_size_options_${size}`)}</span>
                </button>
              {/each}
            </div>
          </SettingGroup>

          {@render toggleRow(
            m.settings_gameplay_skip_low_use_priority_windows(),
            prefsState.priorityPassingMode === "SkipLowUseWindows",
            (v) => prefs.set("priorityPassingMode", v ? "SkipLowUseWindows" : "Standard"),
            m.settings_gameplay_skip_low_use_priority_windows_description(),
          )}

          <SettingGroup label={m.settings_gameplay_priority_alerts()} description={priorityAlertDescription}>
            {@render toggleRow(m.settings_gameplay_priority_alert_visual(), prefsState.priorityAlertVisual, (v) =>
              prefs.set("priorityAlertVisual", v))}
            {@render toggleRow(m.settings_gameplay_priority_alert_sound(), prefsState.priorityAlertSound, (v) =>
              prefs.set("priorityAlertSound", v))}
            {@render toggleRow(m.settings_gameplay_priority_alert_title(), prefsState.priorityAlertTitle, (v) =>
              prefs.set("priorityAlertTitle", v))}
          </SettingGroup>

          {@render toggleRow(
            m.settings_gameplay_un_card_actions(),
            prefsState.unCardActionsEnabled,
            (v) => prefs.set("unCardActionsEnabled", v),
            m.settings_gameplay_un_card_actions_description(),
          )}
          {@render toggleRow(
            m.settings_gameplay_confirm_activations(),
            prefsState.confirmActivations,
            (v) => prefs.set("confirmActivations", v),
            m.settings_gameplay_confirm_activations_description(),
          )}
          {@render segmentedRow(
            m.settings_gameplay_command_zone(),
            prefsState.commandZoneDisplay,
            COMMAND_ZONE_DISPLAYS,
            {
              auto: m.settings_gameplay_command_zone_options_auto(),
              inline: m.settings_gameplay_command_zone_options_inline(),
              compact: m.settings_gameplay_command_zone_options_compact(),
            },
            (v) => prefs.set("commandZoneDisplay", v),
          )}
          {@render segmentedRow(m.settings_gameplay_collapse_lands(), prefsState.collapseLands, ZONE_COLLAPSE_MODES, {
            auto: m.settings_gameplay_collapse_zone_options_auto(),
            on: m.settings_gameplay_collapse_zone_options_on(),
            off: m.settings_gameplay_collapse_zone_options_off(),
          }, (v) => prefs.set("collapseLands", v))}
          {@render segmentedRow(m.settings_gameplay_collapse_support(), prefsState.collapseSupport, ZONE_COLLAPSE_MODES, {
            auto: m.settings_gameplay_collapse_zone_options_auto(),
            on: m.settings_gameplay_collapse_zone_options_on(),
            off: m.settings_gameplay_collapse_zone_options_off(),
          }, (v) => prefs.set("collapseSupport", v))}
          {@render segmentedRow(m.settings_gameplay_spell_payment(), prefsState.spellPaymentMode, SPELL_PAYMENT_MODES, {
            auto: m.settings_gameplay_spell_payment_options_auto(),
            autoExceptSacrificialMana: m.settings_gameplay_spell_payment_options_auto_except_sacrificial_mana(),
            manual: m.settings_gameplay_spell_payment_options_manual(),
          }, (v) => prefs.set("spellPaymentMode", v))}

          <SettingGroup label={m.settings_gameplay_board_background()}>
            <div class="min-w-[min(260px,100%)] sm:min-w-72">
              <MenuSelect
                label={selectedBoardBackgroundLabel}
                value={prefsState.boardBackground}
                items={boardBackgroundItems}
                onValueChange={(v) => prefs.set("boardBackground", v)}
                triggerClassName="flex w-full min-h-11 items-center justify-between gap-2 rounded-[14px] border border-white/10 bg-slate-950/82 px-3 py-2.5 text-sm text-white outline-none transition hover:border-white/14 focus-visible:border-sky-300/48 focus-visible:ring-2 focus-visible:ring-sky-400/18"
              />
            </div>
            {#if prefsState.boardBackground === "custom"}
              <input
                type="url"
                placeholder={m.settings_gameplay_board_background_options_custom_url()}
                value={prefsState.customBackgroundUrl}
                oninput={(e) => prefs.set("customBackgroundUrl", e.currentTarget.value)}
                class="mt-2 min-h-11 w-full rounded-[14px] border border-white/10 bg-black/18 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400/40 focus:outline-none"
              />
            {/if}
          </SettingGroup>
        </SettingsSection>

      {:else if activeTab === "ai"}
        <h2 id="settings-tab-ai" class="sr-only">{m.settings_tabs_ai()}</h2>
        <SettingsSection title={m.settings_llm_title()}>
          {@render toggleRow(m.settings_llm_enable(), false, () => {}, m.settings_llm_intro())}
          {@render note(m.settings_note_pending())}
        </SettingsSection>

      {:else if activeTab === "experimental"}
        <h2 id="settings-tab-experimental" class="sr-only">{m.settings_tabs_experimental()}</h2>
        <SettingsSection title={m.settings_experimental_title()}>
          <SettingGroup label={m.settings_experimental_tournaments()}>
            {@render toggleRow(
              m.settings_experimental_show_tournaments(),
              prefsState.experimentalTournamentsEnabled,
              (v) => prefs.set("experimentalTournamentsEnabled", v),
              m.settings_experimental_show_tournaments_description(),
            )}
          </SettingGroup>
        </SettingsSection>

      {:else if activeTab === "visual"}
        <h2 id="settings-tab-visual" class="sr-only">{m.settings_tabs_visual()}</h2>
        <SettingsSection title={m.settings_visual_title()}>
          <SettingGroup label={m.settings_visual_vfx_quality()}>
            {@render segmentedRow(
              m.settings_visual_vfx_quality(),
              prefsState.vfxQuality,
              VFX_QUALITIES,
              {
                full: m.settings_visual_vfx_quality_options_full(),
                reduced: m.settings_visual_vfx_quality_options_reduced(),
                minimal: m.settings_visual_vfx_quality_options_minimal(),
              },
              (v) => prefs.set("vfxQuality", v),
            )}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_card_animation_style()}>
            <div class="grid max-w-sm grid-cols-2 gap-3">
              {#each CARD_ANIMATION_STYLES as style (style)}
                {@const selected = prefsState.cardAnimationStyle === style}
                <button
                  type="button"
                  onclick={() => prefs.set("cardAnimationStyle", style)}
                  class="flex min-w-0 flex-col gap-2 rounded-[16px] border-2 p-2 text-left transition-colors {selected
                    ? 'border-sky-400/70 bg-sky-500/14'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/20'}"
                >
                  <span
                    class="relative block aspect-[390/844] w-full overflow-hidden rounded-[10px] bg-slate-950"
                    aria-hidden="true"
                  >
                    <span
                      class="absolute inset-0 grid place-items-center text-[0.6rem] font-semibold tracking-[0.12em] text-slate-600 uppercase"
                    >
                      {labelOf(`settings_visual_card_animation_style_options_${style}`)}
                    </span>
                  </span>
                  <span class="flex items-center gap-2 text-xs font-medium text-white">
                    {labelOf(`settings_visual_card_animation_style_options_${style}`)}
                    {#if selected}
                      <svg class="h-4 w-4 text-sky-300" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path
                          fill-rule="evenodd"
                          d="M16.7 4.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 8.7a1 1 0 1 1 1.4-1.4l3.8 3.8 6.8-6.8a1 1 0 0 1 1.4 0Z"
                          clip-rule="evenodd"
                        />
                      </svg>
                    {/if}
                  </span>
                </button>
              {/each}
            </div>
            {@render note(m.settings_note_pending())}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_keyword_strip()}>
            {@render toggleRow(m.settings_visual_show_keywords(), prefsState.showKeywordStrip, (v) =>
              prefs.set("showKeywordStrip", v))}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_opponent_hover_preview()}>
            {@render toggleRow(m.settings_visual_show_opponent_board(), prefsState.battlefieldPeekOnHover, (v) =>
              prefs.set("battlefieldPeekOnHover", v))}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_multiplayer_board_layout()}>
            {@render segmentedRow(
              m.settings_visual_multiplayer_board_layout(),
              prefsState.multiplayerBoardLayout,
              ["auto", "focused", "split"],
              {
                auto: m.settings_visual_multiplayer_board_layout_options_auto(),
                focused: m.settings_visual_multiplayer_board_layout_options_focused(),
                split: m.settings_visual_multiplayer_board_layout_options_split(),
              },
              (v) => prefs.set("multiplayerBoardLayout", v),
            )}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_card_preview_delay()} description={m.settings_visual_card_preview_delay_hint()}>
            <div class="flex items-center gap-3">
              <input
                type="range"
                min={CARD_PREVIEW_HOVER_DELAY_MIN}
                max={CARD_PREVIEW_HOVER_DELAY_MAX}
                step={CARD_PREVIEW_HOVER_DELAY_STEP}
                value={prefsState.cardPreviewHoverDelayMs}
                aria-label={m.settings_visual_card_preview_delay()}
                oninput={(e) => prefs.set("cardPreviewHoverDelayMs", Number(e.currentTarget.value))}
                class="h-2 flex-1 cursor-pointer rounded-full bg-slate-700 accent-cyan-500"
              />
              <span class="w-24 text-right font-mono text-xs tabular-nums text-slate-300">
                {prefsState.cardPreviewHoverDelayMs === 0
                  ? m.settings_visual_card_preview_delay_instant()
                  : m.settings_visual_card_preview_delay_value({ ms: String(prefsState.cardPreviewHoverDelayMs) })}
              </span>
            </div>
          </SettingGroup>

          <SettingGroup label={m.settings_visual_card_preview()}>
            {@render segmentedRow(
              m.settings_visual_card_preview(),
              prefsState.cardPreviewMode,
              CARD_PREVIEW_MODES,
              {
                follow: m.settings_visual_card_preview_options_follow(),
                side: m.settings_visual_card_preview_options_side(),
                shift: m.settings_visual_card_preview_options_shift(),
              },
              (v) => prefs.set("cardPreviewMode", v),
              labelOf(`settings_visual_card_preview_hint_${prefsState.cardPreviewMode}`),
            )}
            {@render toggleRow(m.settings_visual_show_card_preview_footer(), prefsState.showCardPreviewFooter, (v) =>
              prefs.set("showCardPreviewFooter", v))}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_draft_card_preview()} description={m.settings_visual_draft_card_preview_hint()}>
            {@render segmentedRow(
              m.settings_visual_draft_card_preview(),
              prefsState.draftCardPreviewMode,
              DRAFT_CARD_PREVIEW_MODES,
              {
                none: m.settings_visual_draft_card_preview_off(),
                follow: m.settings_visual_card_preview_options_follow(),
                side: m.settings_visual_card_preview_options_side(),
                shift: m.settings_visual_card_preview_options_shift(),
              },
              (v) => prefs.set("draftCardPreviewMode", v),
            )}
          </SettingGroup>
          <SettingGroup label={m.settings_visual_draft_double_click_confirm_pick()}>
            {@render segmentedRow(
              m.settings_visual_draft_double_click_confirm_pick(),
              prefsState.draftDoubleClickConfirmPick ? "enabled" : "disabled",
              DRAFT_CONFIRM_OPTIONS,
              {
                disabled: m.settings_visual_draft_double_click_confirm_pick_options_disabled(),
                enabled: m.settings_visual_draft_double_click_confirm_pick_options_enabled(),
              },
              (v) => prefs.set("draftDoubleClickConfirmPick", v === "enabled"),
            )}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_foil_cards()}>
            {@render toggleRow(m.settings_visual_show_foil_effects(), prefsState.showFoilEffects, (v) =>
              prefs.set("showFoilEffects", v), m.settings_visual_foil_effects_hint())}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_owner_card_art()}>
            {@render toggleRow(
              m.settings_visual_show_owner_printings(),
              prefsState.showOwnerPrintings,
              (v) => prefs.set("showOwnerPrintings", v),
              m.settings_visual_owner_printings_hint(),
            )}
          </SettingGroup>

          <SettingGroup label={m.settings_visual_card_art_preferences()}>
            {#if prefsState.artChain.length === 0}
              <p class="mb-3 text-xs text-slate-500">{m.settings_art_chain_empty_state()}</p>
            {/if}
            <div class="mb-3 flex flex-col gap-1">
              {#each prefsState.artChain as _, i (i)}
                <div class="flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-2">
                  <span class="mr-1 font-mono text-[10px] text-slate-600">{i + 1}</span>
                  <span class="flex-1 text-sm text-slate-200">—</span>
                </div>
              {/each}
            </div>
            <div class="flex flex-wrap gap-2">
              {#each ART_CHAIN_RULES as rule (rule)}
                <button
                  type="button"
                  onclick={() => prefs.set("artChain", [...prefsState.artChain, { type: rule }])}
                  class="rounded-[8px] border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/[0.06]"
                >
                  {labelOf(`settings_art_chain_rules_${rule}`)}
                </button>
              {/each}
            </div>
            <p class="mt-2 text-xs text-slate-500">{m.settings_art_chain_rules_priority_note()}</p>
            <div class="mt-3 flex gap-2">
              <input
                type="text"
                placeholder={m.settings_art_chain_set_input_placeholder()}
                bind:value={artChainSetInput}
                class="min-h-10 flex-1 rounded-[8px] border border-white/10 bg-black/18 px-3 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400/40 focus:outline-none"
              />
              <button
                type="button"
                disabled
                title={m.settings_note_pending()}
                class="rounded-[8px] border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-slate-500"
              >
                {m.settings_art_chain_add_set()}
              </button>
            </div>
          </SettingGroup>

          <SettingGroup label={m.settings_flex_layout_title()}>
            <p class="mb-2 text-xs text-slate-500">{m.settings_flex_layout_description()}</p>
            <button
              type="button"
              disabled
              title={m.settings_note_pending()}
              class="rounded-[14px] border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200"
            >
              {m.settings_flex_layout_edit()}
            </button>
          </SettingGroup>
        </SettingsSection>

      {:else if activeTab === "combat"}
        <h2 id="settings-tab-combat" class="sr-only">{m.settings_tabs_combat()}</h2>
        <section
          class="rounded-[20px] border border-white/10 bg-black/18 p-4 shadow-[0_18px_54px_rgba(0,0,0,0.18)] backdrop-blur-md sm:p-5"
        >
          <header class="mb-4 flex items-center justify-between">
            <h3 class="text-[0.68rem] font-semibold tracking-[0.22em] uppercase text-slate-500">
              {m.settings_pacing_title()}
            </h3>
            <button
              type="button"
              disabled={allPacingAtDefault}
              onclick={() => prefs.resetPacing()}
              class="text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors {allPacingAtDefault
                ? 'cursor-not-allowed text-slate-700'
                : 'text-slate-500 hover:text-cyan-200'}"
            >
              {m.settings_pacing_reset_section()}
            </button>
          </header>
          <div class="flex flex-col gap-5">
            {@render multiplierRow(
              m.settings_pacing_animation_speed(),
              m.settings_pacing_animation_speed_description(),
              ANIMATION_SPEED_MAX - prefsState.animationSpeedMultiplier,
              ANIMATION_SPEED_MIN,
              ANIMATION_SPEED_MAX,
              ANIMATION_SPEED_STEP,
              (v) => prefs.set("animationSpeedMultiplier", ANIMATION_SPEED_MAX - v),
              () => prefs.set("animationSpeedMultiplier", ANIMATION_SPEED_DEFAULT),
              Math.abs(prefsState.animationSpeedMultiplier - ANIMATION_SPEED_DEFAULT) < 1e-9,
            )}
            {#each PACING_CATEGORIES as category (category)}
              {@const mult = prefsState.pacingMultipliers[category]}
              {@render multiplierRow(
                labelOf(`settings_pacing_labels_${category}`),
                labelOf(`settings_pacing_descriptions_${category}`),
                PACING_MAX - mult,
                PACING_MIN,
                PACING_MAX,
                PACING_STEP,
                (v) => prefs.setPacingMultiplier(category, PACING_MAX - v),
                () => prefs.setPacingMultiplier(category, PACING_DEFAULT),
                Math.abs(mult - PACING_DEFAULT) < 1e-9,
              )}
            {/each}
          </div>
          <p class="mt-4 text-[0.68rem] leading-relaxed text-slate-500">{m.settings_pacing_hint()}</p>
        </section>

      {:else if activeTab === "audio"}
        <h2 id="settings-tab-audio" class="sr-only">{m.settings_tabs_audio()}</h2>
        <SettingsSection title={m.settings_audio_title()}>
          <SettingGroup label={m.settings_audio_mute_all()}>
            {@render toggleRow(m.settings_audio_mute_all_audio(), prefsState.masterMuted, (v) =>
              prefs.set("masterMuted", v))}
          </SettingGroup>
          <SettingGroup label={m.settings_audio_global_volume()}>
            {@render volumeRow(m.settings_audio_global_volume(), prefsState.masterVolume, (v) =>
              prefs.set("masterVolume", v))}
          </SettingGroup>
          <SettingGroup label={m.settings_audio_sfx_volume()}>
            {@render volumeRow(m.settings_audio_sfx_volume(), prefsState.sfxVolume, (v) => prefs.set("sfxVolume", v))}
          </SettingGroup>
          <SettingGroup label={m.settings_audio_music_volume()}>
            {@render volumeRow(m.settings_audio_music_volume(), prefsState.musicVolume, (v) =>
              prefs.set("musicVolume", v))}
          </SettingGroup>
        </SettingsSection>

        <SettingsSection title={m.settings_audio_theme_title()}>
          <SettingGroup label={m.settings_audio_theme_theme()}>
            <div class="min-w-[min(260px,100%)] sm:min-w-72">
              <MenuSelect
                label={selectedThemeLabel}
                value={prefsState.audioThemeId}
                items={themeItems}
                onValueChange={(v) => prefs.set("audioThemeId", v)}
                triggerClassName="flex w-full min-h-11 items-center justify-between gap-2 rounded-[14px] border border-white/10 bg-slate-950/82 px-3 py-2.5 text-sm text-white outline-none transition hover:border-white/14 focus-visible:border-sky-300/48 focus-visible:ring-2 focus-visible:ring-sky-400/18"
              />
            </div>
          </SettingGroup>

          <SettingGroup label={m.settings_audio_theme_import_theme()}>
            <div class="flex flex-col gap-2">
              <div class="flex gap-2">
                <input
                  type="text"
                  bind:value={themeImportUrl}
                  placeholder="https://example.com/theme.json"
                  class="min-h-11 flex-1 rounded-[14px] border border-white/10 bg-black/18 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400/40 focus:outline-none"
                />
                <button
                  type="button"
                  onclick={importTheme}
                  disabled={!themeImportUrl.trim()}
                  class="rounded-[14px] border border-white/10 bg-sky-600/30 px-4 py-2 text-sm text-white hover:bg-sky-600/50 disabled:opacity-50"
                >
                  {m.settings_audio_theme_import()}
                </button>
              </div>
              {#if themeImportError}
                <p class="text-xs text-red-400">{themeImportError}</p>
              {/if}
              {#if themeImported}
                <p class="text-xs text-emerald-400">{m.settings_audio_theme_import_theme()}</p>
              {/if}
            </div>
          </SettingGroup>

          {#if prefsState.customThemeUrls.length > 0}
            <SettingGroup label={m.settings_audio_theme_custom_themes()}>
              <div class="flex flex-col gap-1">
                {#each prefsState.customThemeUrls as theme (theme.id)}
                  <div class="flex items-center justify-between rounded-lg bg-black/20 px-3 py-2">
                    <span class="text-sm text-slate-300">{theme.id}</span>
                    <button
                      type="button"
                      onclick={() =>
                        prefs.set(
                          "customThemeUrls",
                          prefsState.customThemeUrls.filter((t) => t.id !== theme.id),
                        )}
                      class="text-xs text-red-400 hover:text-red-300"
                    >
                      {m.settings_audio_theme_remove()}
                    </button>
                  </div>
                {/each}
              </div>
            </SettingGroup>
          {/if}
        </SettingsSection>

      {:else if activeTab === "multiplayer"}
        <h2 id="settings-tab-multiplayer" class="sr-only">{m.settings_tabs_multiplayer()}</h2>
        <SettingsSection title={m.settings_multiplayer_title()}>
          <SettingGroup label={m.settings_multiplayer_display_name()}>
            <input
              type="text"
              bind:value={displayName}
              onblur={() => prefs.set("displayName", displayName)}
              placeholder={m.settings_multiplayer_display_name_placeholder()}
              class="min-h-11 w-full rounded-[14px] border border-white/10 bg-slate-950/82 px-3 py-2.5 text-sm text-white outline-none transition focus-visible:border-sky-300/48 focus-visible:ring-2 focus-visible:ring-sky-400/18"
            />
          </SettingGroup>
        </SettingsSection>

      {:else if activeTab === "data"}
        <h2 id="settings-tab-data" class="sr-only">{m.settings_tabs_data()}</h2>
        <SettingsSection title={m.settings_data_title()}>
          <p class="mb-4 text-sm text-slate-400">{m.settings_data_description()}</p>
          <div class="mb-5 flex flex-wrap gap-3">
            <button
              type="button"
              onclick={exportBackup}
              class="min-h-11 rounded-[14px] border border-white/10 bg-white/[0.03] px-4 text-sm font-medium text-white transition hover:bg-white/[0.06]"
            >
              {m.settings_data_export_backup()}
            </button>
            <input
              type="file"
              accept="application/json"
              onchange={(e) => {
                importFile = e.currentTarget.files?.[0] ?? null;
              }}
              class="min-h-11 max-w-full cursor-pointer rounded-[14px] border border-white/10 bg-white/[0.03] px-4 text-sm text-slate-300 file:mr-2 file:cursor-pointer file:rounded file:border-0 file:bg-slate-700 file:px-3 file:py-1.5 file:text-sm file:text-slate-100"
            />
          </div>
          {#if exportStatus}
            <p class="mb-2 text-xs text-emerald-400">{exportStatus}</p>
          {/if}
          {#if exportError}
            <p class="mb-2 text-xs text-rose-400">{exportError}</p>
          {/if}
          {#if importStatus}
            <p class="mb-2 text-xs text-emerald-400">{importStatus}</p>
          {/if}
          {#if importError}
            <p class="mb-2 text-xs text-rose-400">{importError}</p>
          {/if}
          {@render toggleRow(
            m.settings_data_telemetry(),
            prefsState.telemetryEnabled,
            (v) => prefs.set("telemetryEnabled", v),
            m.settings_data_telemetry_description(),
          )}
        </SettingsSection>

        <SettingsSection title={m.settings_offline_preparation_title()}>
          {@render note(m.settings_note_pending())}
        </SettingsSection>

        <SettingsSection title={m.settings_visual_packs_title()}>
          {@render note(m.settings_note_pending())}
        </SettingsSection>
      {/if}

      <div class="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
        <p class="text-xs text-slate-500">{m.settings_reset_all_confirm()}</p>
        <button
          type="button"
          onclick={() => (confirmResetOpen = true)}
          class="shrink-0 text-xs font-medium tracking-[0.18em] uppercase text-slate-500 transition-colors hover:text-rose-300"
        >
          {m.settings_reset_all_button()}
        </button>
      </div>
    </div>
  </ModalPanelShell>

  <ConfirmDialog
    open={confirmResetOpen}
    title={m.settings_reset_all_button()}
    description={m.settings_reset_all_confirm()}
    confirmLabel={m.settings_reset_all_confirm_action()}
    tone="danger"
    onConfirm={() => {
      prefs.resetAll();
      confirmResetOpen = false;
    }}
    onCancel={() => (confirmResetOpen = false)}
  />

  <ConfirmDialog
    open={importFile != null}
    title={m.settings_data_import_mode_title()}
    description={m.settings_data_import_mode_message()}
    confirmLabel={m.settings_data_import_overwrite()}
    secondaryLabel={m.settings_data_import_merge()}
    tone="danger"
    onConfirm={() => confirmImport("overwrite")}
    onSecondary={() => confirmImport("merge")}
    onCancel={() => (importFile = null)}
  />
  {/key}
{/if}
