<script lang="ts">
  import { onMount } from "svelte";
  import { router } from "../lib/router.svelte";
  import { connectivity } from "../lib/store/connectivity.svelte";
  import {
    hasSavedGame,
    inspectActiveNativeDraft,
    loadActiveDraftGuest,
    loadActiveDraftPod,
    loadActiveQuickDraft,
    type ActiveDraftGuestMeta,
    type ActiveDraftPodMeta,
    type ActiveDraftPodPhase,
    type ActiveNativeDraftPointer,
    type ActiveQuickDraftMeta,
  } from "../lib/services/draftLanding";
  import { COMMANDER_DRAFT_ENTRY, WINSTON_DRAFT_ENTRY, draftKindLabels } from "../lib/draft/draftKind";
  import MenuShell from "./menu/MenuShell.svelte";
  import MenuActionTile from "./menu/MenuActionTile.svelte";
  import PodIcon from "./draft/PodIcon.svelte";
  import * as m from "../lib/paraglide/messages.js";

  /**
   * Draft landing (port of `pages/DraftLandingPage.tsx`): resume cards for
   * saved quick/pod/guest/native drafts above the six start-new bento tiles.
   * ScreenChrome renders null inside the shell (rail + ChromeControls own the
   * chrome) and the shell paints the scene, so neither mounts here.
   */

  const SET_LABELS: Record<string, string> = {
    otj: "Outlaws of Thunder Junction",
    mkm: "Murders at Karlov Manor",
    lci: "The Lost Caverns of Ixalan",
    woe: "Wilds of Eldraine",
    mom: "March of the Machine",
    one: "Phyrexia: All Will Be One",
    bro: "The Brothers' War",
    dmu: "Dominaria United",
    snc: "Streets of New Capenna",
    dsk: "Duskmourn",
    blb: "Bloomburrow",
    fdn: "Foundations",
  };

  const DIFFICULTY_NAMES = ["VeryEasy", "Easy", "Medium", "Hard", "VeryHard"] as const;
  const DIFFICULTY_LABELS = ["Very Easy", "Easy", "Medium", "Hard", "Very Hard"] as const;

  function formatSetLabel(code: string, name?: string): string {
    return name ?? SET_LABELS[code.toLowerCase()] ?? code.toUpperCase();
  }

  /** The set whose icon stands for a draft (first set of a multi-set join). */
  function primarySetCode(code: string): string {
    return code.split("+")[0] ?? code;
  }

  function formatRelativeTime(timestamp: number): string {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return m.draft_relative_time_just_now();
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return m.draft_relative_time_minutes({ count: String(minutes) });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return m.draft_relative_time_hours({ count: String(hours) });
    return m.draft_relative_time_days({ count: String(Math.floor(hours / 24)) });
  }

  function seatCount(count: number): string {
    return count === 1
      ? m.draft_landing_seat_count_one({ count: String(count) })
      : m.draft_landing_seat_count_other({ count: String(count) });
  }

  function cardsPicked(count: number): string {
    return count === 1
      ? m.draft_landing_cards_picked_one({ count: String(count) })
      : m.draft_landing_cards_picked_other({ count: String(count) });
  }

  const effectiveOffline = $derived(connectivity.effectiveOffline);

  let activeDraft = $state<ActiveQuickDraftMeta | null>(null);
  let activePod = $state<ActiveDraftPodMeta | null>(null);
  let activeGuestPod = $state<ActiveDraftGuestMeta | null>(null);
  let activeNativePod = $state<ActiveNativeDraftPointer | null>(null);
  /** The saved run's Scryfall set icon (best-effort fetch). */
  let draftSetIcon = $state<string | null>(null);
  /** Whether the saved run has a readable mid-match game save. */
  let draftMidMatch = $state(false);

  onMount(() => {
    activeDraft = loadActiveQuickDraft();
    activePod = loadActiveDraftPod();
    activeGuestPod = loadActiveDraftGuest();
    const active = inspectActiveNativeDraft();
    activeNativePod =
      active.type === "present" || active.type === "lapsed" ? active.pointer : null;

    const draft = activeDraft;
    if (draft) {
      fetch("https://data.phase-rs.dev/scryfall-sets.json")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: Record<string, { icon_svg_uri?: string }> | null) => {
          const icon = data?.[primarySetCode(draft.setCode).toLowerCase()]?.icon_svg_uri;
          if (icon) draftSetIcon = icon;
        })
        .catch(() => {
          /* no icon — the card falls back to the set code badge */
        });
      if (draft.currentGameId) {
        hasSavedGame(draft.currentGameId)
          .then((saved) => {
            draftMidMatch = saved;
          })
          .catch(() => {
            /* The optional mid-match label can wait for a readable save. */
          });
      }
    }
  });

  /**
   * What the hosted pod card shows for its saved `phase`. A Review reads as
   * drafting (label and pick count alike).
   */
  function activePodCardPresentation(phase: ActiveDraftPodPhase): { label: string; showsPickCount: boolean } {
    switch (phase) {
      case "lobby":
        return { label: m.draft_pod_phase_lobby(), showsPickCount: false };
      case "drafting":
      case "review":
        return { label: m.draft_pod_phase_drafting(), showsPickCount: true };
      case "deckbuilding":
        return { label: m.draft_pod_phase_deckbuilding(), showsPickCount: false };
      case "pairing":
        return { label: m.draft_pod_phase_pairing(), showsPickCount: false };
      case "matchInProgress":
        return { label: m.draft_pod_phase_match_in_progress(), showsPickCount: false };
      case "complete":
        return { label: m.draft_pod_phase_complete(), showsPickCount: false };
    }
  }

  function quickPhaseLabel(meta: ActiveQuickDraftMeta): string {
    switch (meta.phase) {
      case "drafting":
        return m.draft_quick_phase_drafting();
      case "opening":
        return m.draft_quick_phase_opening();
      case "deckbuilding":
        return m.draft_quick_phase_deckbuilding();
      case "playing": {
        const w = meta.runWins ?? 0;
        const l = meta.runLosses ?? 0;
        const matchNum = w + l + (meta.runDraws ?? 0) + 1;
        return draftMidMatch
          ? m.draft_quick_phase_match_record({ number: String(matchNum), wins: String(w), losses: String(l) })
          : m.draft_quick_phase_record({ wins: String(w), losses: String(l) });
      }
      case "complete":
        return m.draft_quick_phase_run_complete({
          wins: String(meta.runWins ?? 0),
          losses: String(meta.runLosses ?? 0),
        });
      default:
        return m.draft_quick_phase_drafting();
    }
  }

  function handleClickDraft(meta: ActiveQuickDraftMeta): void {
    if (draftMidMatch && meta.currentGameId) {
      router.navigate(
        `/game/${meta.currentGameId}?mode=ai&difficulty=${DIFFICULTY_NAMES[meta.difficulty] ?? "Medium"}&format=Limited&match=bo1&source=draft&draftId=${meta.id}`,
      );
    } else {
      router.navigate("/draft/quick?resume=1");
    }
  }
</script>

{#snippet botIcon(cls: string)}
  <svg aria-hidden="true" viewBox="0 0 24 24" class="{cls} fill-current">
    <path
      d="M17.753 14a2.25 2.25 0 0 1 2.25 2.25v.904A3.75 3.75 0 0 1 18.696 20H5.304a3.75 3.75 0 0 1-1.307-2.846v-.904A2.25 2.25 0 0 1 6.247 14h11.506ZM11 15.5H8a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h3a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5Zm5 0h-1.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5H16a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5ZM12 2a4 4 0 0 1 4 4v4a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4Zm-1.5 5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm3 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"
    />
  </svg>
{/snippet}

{#snippet crownIcon(cls: string)}
  <svg aria-hidden="true" viewBox="0 0 24 24" class="{cls} fill-current">
    <path d="M5 18h14l1.6-9.5-4.6 3.2L12 4.5 7.99 11.7 3.4 8.5 5 18Zm0 1.5h14V21H5v-1.5Z" />
  </svg>
{/snippet}

{#snippet cubeIcon(cls: string)}
  <svg aria-hidden="true" viewBox="0 0 24 24" class="{cls} fill-current">
    <path
      d="M12 2.4 3.5 6.8v10.4L12 21.6l8.5-4.4V6.8L12 2.4Zm0 2.25 5.55 2.88L12 10.4 6.45 7.53 12 4.65Zm-6.5 4.5 5.5 2.85v6.8l-5.5-2.85v-6.8Zm7.5 9.65V12l5.5-2.85v6.8L13 18.8Z"
    />
  </svg>
{/snippet}

<!-- Three piles side by side — the shape of a Winston table. -->
{#snippet pilesIcon(cls: string)}
  <svg aria-hidden="true" viewBox="0 0 24 24" class="{cls} fill-current">
    <path
      d="M2.5 7.5h5v11h-5v-11Zm1.5 1.5v8h2v-8H4Zm5.5-3.5h5v14.5h-5V5.5ZM11 7v11.5h2V7h-2Zm5.5.5h5v11h-5v-11ZM18 9v8h2V9h-2Z"
    />
  </svg>
{/snippet}

{#snippet packIcon(cls: string)}
  <svg aria-hidden="true" viewBox="0 0 24 24" class="{cls} fill-current">
    <path
      d="M5.25 2.5h13.5l1.75 19H3.5l1.75-19ZM7.1 4.5 5.72 19.5h12.56L16.9 4.5H7.1Zm4.9 2.25 2.75 3.75L12 14.25 9.25 10.5 12 6.75Z"
    />
  </svg>
{/snippet}

{#snippet resumeCardHeading(text: string)}
  <h2 class="mb-3 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-fg-meta">
    {text}
  </h2>
{/snippet}

<!-- The hosted pod card. -->
{#snippet activePodCard(meta: ActiveDraftPodMeta)}
  <div class="mb-8">
    {@render resumeCardHeading(m.draft_landing_pod_in_progress())}
    <button
      type="button"
      onclick={() => router.navigate("/draft-pod?entry=host")}
      class="group flex w-full cursor-pointer items-center gap-5 rounded-[20px] border border-cyan-300/20 bg-cyan-400/[0.06] p-5 text-left transition-colors hover:border-cyan-300/35 hover:bg-cyan-400/[0.10]"
    >
      <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/8 bg-black/24">
        <PodIcon />
      </div>
      <div class="min-w-0 flex-1">
        <!-- `landing.podLabel` interpolates the kind into a sentence, so a raw
             enum reads "CommanderDraft Pod" — draftKindLabels is the single
             authority for that rendering. -->
        <div class="text-lg font-semibold text-white">
          {m.draft_landing_pod_label({ kind: draftKindLabels()[meta.kind] })}
        </div>
        <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/45">
          <span class="rounded-md border border-cyan-300/20 bg-cyan-400/10 px-2 py-0.5 text-xs font-medium text-cyan-100">
            {activePodCardPresentation(meta.phase).label}
          </span>
          <span>{seatCount(meta.podSize)}</span>
          {#if meta.roomCode}
            <span>{m.draft_landing_room_label({ code: meta.roomCode })}</span>
          {/if}
          {#if activePodCardPresentation(meta.phase).showsPickCount && meta.pickCount > 0}
            <span>{cardsPicked(meta.pickCount)}</span>
          {/if}
          <span>{formatRelativeTime(meta.updatedAt)}</span>
        </div>
      </div>
      <div class="flex items-center self-stretch pl-2">
        <div class="rounded-full border border-cyan-300/15 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-100 transition-colors group-hover:border-cyan-300/30 group-hover:bg-cyan-400/18">
          {m.draft_landing_resume()}
        </div>
      </div>
    </button>
  </div>
{/snippet}

<!-- The guest seat's saved pod, ready to reconnect. -->
{#snippet activeGuestPodCard(meta: ActiveDraftGuestMeta)}
  <div class="mb-8">
    {@render resumeCardHeading(m.draft_landing_guest_pod_in_progress())}
    <button
      type="button"
      onclick={() => router.navigate("/draft-pod?entry=guest")}
      class="group flex w-full cursor-pointer items-center gap-5 rounded-[20px] border border-violet-300/20 bg-violet-400/[0.06] p-5 text-left transition-colors hover:border-violet-300/35 hover:bg-violet-400/[0.10]"
    >
      <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/8 bg-black/24">
        <PodIcon />
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-lg font-semibold text-white">{m.draft_landing_guest_pod_label()}</div>
        <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/45">
          <span>{m.draft_landing_room_label({ code: meta.roomCode })}</span>
          <span>{formatRelativeTime(meta.timestamp)}</span>
        </div>
      </div>
      <div class="flex items-center self-stretch pl-2">
        <div class="rounded-full border border-violet-300/15 bg-violet-400/10 px-4 py-2 text-sm font-medium text-violet-100 transition-colors group-hover:border-violet-300/30 group-hover:bg-violet-400/18">
          {m.draft_landing_reconnect()}
        </div>
      </div>
    </button>
  </div>
{/snippet}

<!-- The tab's server-hosted seat; the native route's seat recovery reopens it. -->
{#snippet activeNativePodCard(pointer: ActiveNativeDraftPointer)}
  <div class="mb-8">
    {@render resumeCardHeading(m.draft_landing_server_pod_in_progress())}
    <button
      type="button"
      onclick={() => router.navigate("/draft-pod?entry=native")}
      class="group flex w-full cursor-pointer items-center gap-5 rounded-[20px] border border-emerald-300/20 bg-emerald-400/[0.06] p-5 text-left transition-colors hover:border-emerald-300/35 hover:bg-emerald-400/[0.10]"
    >
      <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/8 bg-black/24">
        <PodIcon />
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-lg font-semibold text-white">{m.draft_landing_server_pod_label()}</div>
        <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/45">
          <span>{m.draft_landing_room_label({ code: pointer.draftCode })}</span>
          <span>{formatRelativeTime(pointer.timestamp)}</span>
        </div>
      </div>
      <div class="flex items-center self-stretch pl-2">
        <div class="rounded-full border border-emerald-300/15 bg-emerald-400/10 px-4 py-2 text-sm font-medium text-emerald-100 transition-colors group-hover:border-emerald-300/30 group-hover:bg-emerald-400/18">
          {m.draft_landing_reconnect()}
        </div>
      </div>
    </button>
  </div>
{/snippet}

<!-- The saved quick-draft run: set icon, phase chip, resume CTA. -->
{#snippet activeDraftCard(meta: ActiveQuickDraftMeta)}
  {@const resumeLabel = draftMidMatch && meta.currentGameId
    ? m.draft_landing_resume_match()
    : meta.phase === "complete"
      ? m.draft_landing_view_results()
      : m.draft_landing_resume()}
  {@const heading =
    meta.phase === "complete" ? m.draft_landing_draft_complete() : m.draft_landing_draft_in_progress()}
  <div class="mb-8">
    {@render resumeCardHeading(heading)}
    <button
      type="button"
      onclick={() => handleClickDraft(meta)}
      class="group flex w-full cursor-pointer items-center gap-5 rounded-[20px] border border-amber-400/20 bg-amber-500/[0.06] p-5 text-left transition-colors hover:border-amber-400/35 hover:bg-amber-500/[0.10]"
    >
      <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/8 bg-black/24">
        {#if draftSetIcon}
          <img
            src={draftSetIcon}
            alt={m.draft_landing_set_icon_alt({ code: meta.setCode })}
            class="h-8 w-8 opacity-80 invert"
          />
        {:else}
          <span class="text-lg font-bold tracking-wider text-white/60">
            {meta.setCode.toUpperCase()}
          </span>
        {/if}
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-lg font-semibold text-white">
          {formatSetLabel(meta.setCode, meta.setName)}
        </div>
        <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/45">
          <span class="rounded-md border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-200">
            {quickPhaseLabel(meta)}
          </span>
          <span>{DIFFICULTY_LABELS[meta.difficulty] ?? "Medium"}</span>
          {#if meta.phase === "drafting" && meta.pickCount > 0}
            <span>{cardsPicked(meta.pickCount)}</span>
          {/if}
          <span>{formatRelativeTime(meta.updatedAt)}</span>
        </div>
      </div>
      <div class="flex items-center self-stretch pl-2">
        <div class="rounded-full border border-amber-400/15 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-200 transition-colors group-hover:border-amber-400/30 group-hover:bg-amber-500/18">
          {resumeLabel}
        </div>
      </div>
    </button>
  </div>
{/snippet}

<div class="menu-scene relative flex min-h-screen flex-col overflow-hidden">
  <!-- ScreenChrome: renders null inside the shell; the shell's rail and
       ChromeControls own the chrome exactly once. -->
  <div class="menu-scene__vignette"></div>
  <div class="menu-scene__haze"></div>

  <MenuShell
    eyebrow={m.draft_landing_eyebrow()}
    title={m.draft_landing_title()}
    description={m.draft_landing_description()}
    layout="stacked"
    contentWidthClass="max-w-3xl"
  >
    <div class="flex w-full flex-col">
      {#if activeDraft}
        {@render activeDraftCard(activeDraft)}
      {/if}
      {#if activePod}
        {@render activePodCard(activePod)}
      {/if}
      {#if activeGuestPod}
        {@render activeGuestPodCard(activeGuestPod)}
      {/if}
      {#if activeNativePod}
        {@render activeNativePodCard(activeNativePod)}
      {/if}

      <div class="flex flex-col gap-3">
        <h2 class="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-fg-meta">
          {m.draft_landing_start_new()}
        </h2>

        <!-- Same bento action tiles as the home dashboard — one accent tone per
             mode — so the draft landing shares the home card grammar. -->
        <div class="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
          <MenuActionTile
            tone="arcane"
            motif="pack"
            title={m.draft_landing_quick_draft_title()}
            description={m.draft_landing_quick_draft_description()}
            enterLabel={m.menu_enter()}
            onclick={() => router.navigate("/draft/quick")}
          >
            {#snippet renderIcon(cls: string)}
              {@render botIcon(cls)}
            {/snippet}
          </MenuActionTile>
          <MenuActionTile
            tone="ember"
            motif="pack"
            title={m.draft_landing_sealed_title()}
            description={m.draft_landing_sealed_description()}
            enterLabel={m.menu_enter()}
            onclick={() => router.navigate("/draft/quick?mode=sealed")}
          >
            {#snippet renderIcon(cls: string)}
              {@render packIcon(cls)}
            {/snippet}
          </MenuActionTile>
          <MenuActionTile
            tone="ember"
            motif="pack"
            title={m.draft_landing_cube_draft_title()}
            description={m.draft_landing_cube_draft_description()}
            enterLabel={m.menu_enter()}
            onclick={() => router.navigate("/draft/quick?mode=cube")}
          >
            {#snippet renderIcon(cls: string)}
              {@render cubeIcon(cls)}
            {/snippet}
          </MenuActionTile>
          <MenuActionTile
            tone="jade"
            motif="network"
            title={m.draft_landing_pod_draft_title()}
            description={effectiveOffline
              ? m.draft_offline_start_unavailable()
              : m.draft_landing_pod_draft_description()}
            enterLabel={m.menu_enter()}
            onclick={() => router.navigate("/draft-pod")}
            disabled={effectiveOffline}
          >
            {#snippet renderIcon(cls: string)}
              <PodIcon className={cls} />
            {/snippet}
          </MenuActionTile>
          <MenuActionTile
            tone="arcane"
            motif="network"
            title={m.draft_landing_commander_draft_title()}
            description={effectiveOffline
              ? m.draft_offline_start_unavailable()
              : m.draft_landing_commander_draft_description()}
            enterLabel={m.menu_enter()}
            onclick={() => router.navigate(`/draft-pod?kind=${COMMANDER_DRAFT_ENTRY}`)}
            disabled={effectiveOffline}
          >
            {#snippet renderIcon(cls: string)}
              {@render crownIcon(cls)}
            {/snippet}
          </MenuActionTile>
          <MenuActionTile
            tone="ember"
            motif="network"
            title={m.draft_landing_winston_draft_title()}
            description={effectiveOffline
              ? m.draft_offline_start_unavailable()
              : m.draft_landing_winston_draft_description()}
            enterLabel={m.menu_enter()}
            onclick={() => router.navigate(`/draft-pod?kind=${WINSTON_DRAFT_ENTRY}`)}
            disabled={effectiveOffline}
          >
            {#snippet renderIcon(cls: string)}
              {@render pilesIcon(cls)}
            {/snippet}
          </MenuActionTile>
        </div>
      </div>
    </div>
  </MenuShell>
</div>
