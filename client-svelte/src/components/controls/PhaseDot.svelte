<script lang="ts">
  import type { Phase, PhaseStopScope } from "../../lib/engine/types";
  import { game } from "../../lib/store/game.svelte";
  import PhaseIcon from "./PhaseIcon.svelte";

  /**
   * One phase tile — port of PhaseStopBar.tsx's PhaseDot (row density, the
   * compact-height desktop's stacked row). Reads the engine's phase +
   * steps_started_this_turn tally, the store's phase stops, and flashes the
   * active tile for 600ms when the step changes.
   */

  let { phase }: { phase: Phase } = $props();

  // PHASE_TILE_ORDER: every step that can grant priority, in turn order.
  const PHASE_TILE_ORDER: Phase[] = [
    "Upkeep",
    "Draw",
    "PreCombatMain",
    "BeginCombat",
    "DeclareAttackers",
    "DeclareBlockers",
    "CombatDamage",
    "EndCombat",
    "PostCombatMain",
    "End",
    "Cleanup",
  ];

  const PHASE_SHORT_NAME: Record<Phase, string> = {
    Untap: "Untap",
    Upkeep: "Upkeep",
    Draw: "Draw",
    PreCombatMain: "Main 1",
    BeginCombat: "Combat",
    DeclareAttackers: "Attackers",
    DeclareBlockers: "Blockers",
    CombatDamage: "Damage",
    EndCombat: "End Combat",
    PostCombatMain: "Main 2",
    End: "End",
    Cleanup: "Cleanup",
  };

  // EN strings from game.json's phaseStop group.
  const PHASE_LABEL: Record<Phase, string> = {
    Untap: "Untap step",
    Upkeep: "Upkeep step",
    Draw: "Draw step",
    PreCombatMain: "First main phase",
    BeginCombat: "Beginning of combat step",
    DeclareAttackers: "Declare attackers step",
    DeclareBlockers: "Declare blockers step",
    CombatDamage: "Combat damage step",
    EndCombat: "End of combat step",
    PostCombatMain: "Second main phase",
    End: "End step",
    Cleanup: "Cleanup step",
  };

  const PHASE_DESCRIPTION: Record<Phase, string> = {
    Untap: "Your permanents untap. No player receives priority.",
    Upkeep: "Upkeep triggers and recurring costs happen here.",
    Draw: "You draw for turn here.",
    PreCombatMain: "Play lands and cast spells before combat.",
    BeginCombat: "Last priority window before attackers are chosen.",
    DeclareAttackers: "The attacking player chooses attackers.",
    DeclareBlockers: "Defending players choose blockers.",
    CombatDamage: "Creatures assign and deal combat damage.",
    EndCombat: "Last combat priority window after damage.",
    PostCombatMain: "Play lands or cast spells after combat.",
    End: "End-step triggers and end-of-turn actions happen here.",
    Cleanup:
      "Stop only if a trigger or state-based action gives players priority during cleanup.",
  };

  const SCOPE_TEXT: Record<PhaseStopScope, string> = {
    AllTurns: "Stops on every turn.",
    OwnTurn: "Stops only on your turns.",
    OpponentsTurns: "Stops only on opponents' turns.",
  };

  const gameState = $derived(game.snapshot?.state);
  const currentPhase = $derived(gameState?.phase);
  // The one progress authority: the engine's own count of this step begun
  // this turn (steps_started_this_turn).
  const startedThisTurn = $derived(gameState?.steps_started_this_turn?.[phase] ?? 0);
  const stop = $derived(game.phaseStops.find((s) => s.phase === phase));

  const isActive = $derived(phase === currentPhase);
  const hasStop = $derived(stop !== undefined);
  const tileIndex = $derived(PHASE_TILE_ORDER.indexOf(phase));
  const currentIndex = $derived(
    currentPhase === undefined ? -1 : PHASE_TILE_ORDER.indexOf(currentPhase),
  );
  const isDone = $derived(!isActive && startedThisTurn > 0);
  const isLater = $derived(
    !isActive &&
      !isDone &&
      tileIndex >= 0 &&
      currentPhase !== undefined &&
      tileIndex > currentIndex,
  );

  // Flash the newly-active tile for PHASE_FLASH_MS; the first render at the
  // current phase never flashes (React usePhaseFlash). Speed preference is
  // not yet ported — fixed at 1×.
  const PHASE_FLASH_MS = 600;
  let flash = $state(false);
  let seenPhase: Phase | undefined;

  $effect(() => {
    const previous = seenPhase;
    seenPhase = currentPhase;
    if (!isActive || previous === undefined || previous === currentPhase) {
      flash = false;
      return;
    }
    flash = true;
    const timer = window.setTimeout(() => (flash = false), PHASE_FLASH_MS);
    return () => window.clearTimeout(timer);
  });

  const tooltip = $derived(
    `Phase stop: ${PHASE_LABEL[phase]}. ${PHASE_DESCRIPTION[phase]} ${
      stop ? SCOPE_TEXT[stop.scope] : "No stop set: click to pause auto-pass here."
    }${isActive ? " Current phase." : ""}`,
  );

  const fill = $derived(
    isActive
      ? "bg-cyan-950/82 text-white"
      : isDone
        ? "bg-cyan-400/10 text-cyan-200"
        : hasStop
          ? "bg-white/8 text-slate-200 hover:border-white/20 hover:text-white"
          : "bg-transparent text-slate-500 hover:border-white/10 hover:bg-white/5 hover:text-slate-200",
  );

  const SCOPE_BORDER: Record<PhaseStopScope, string> = {
    AllTurns: "border-amber-400",
    OwnTurn: "border-emerald-400",
    OpponentsTurns: "border-rose-400",
  };

  // Scope hue for the stop bar under the tile (SCOPE_DOT_CLASS).
  const SCOPE_DOT: Record<PhaseStopScope, string> = {
    AllTurns: "bg-amber-400",
    OwnTurn: "bg-emerald-400",
    OpponentsTurns: "bg-rose-400",
  };

  const border = $derived(
    stop
      ? SCOPE_BORDER[stop.scope]
      : isActive
        ? "border-cyan-300/45"
        : "border-transparent",
  );
</script>

<button
  type="button"
  onclick={() => game.cyclePhaseStop(phase)}
  onkeydown={(e) => {
    if (e.key === " " || e.key === "Enter") e.stopPropagation();
  }}
  aria-label={tooltip}
  aria-pressed={hasStop}
  data-phase-current={isActive ? "true" : undefined}
  data-phase-done={isDone ? "true" : undefined}
  data-phase-dimmed={isLater && !hasStop ? "true" : undefined}
  data-phase-stop={stop?.scope}
  title={tooltip}
  class="group relative flex items-center justify-center border transition-colors duration-150 {fill} {border} {isLater &&
  !hasStop
    ? 'opacity-55'
    : ''} {flash ? 'phase-tile-flash' : ''} h-6 w-6 gap-1.5 rounded-[7px] lg:h-8 lg:p-1 {isActive
    ? 'lg:w-auto lg:min-w-8 lg:px-2'
    : 'lg:w-8'}"
  style={flash ? `animation-duration: ${PHASE_FLASH_MS}ms` : undefined}
>
  <PhaseIcon {phase} className="h-3 w-3 shrink-0 lg:h-4 lg:w-4" />
  {#if isActive}
    <span
      aria-hidden="true"
      class="hidden whitespace-nowrap text-[11px] font-bold lg:inline"
    >
      {PHASE_SHORT_NAME[phase]}
    </span>
  {/if}
  {#if isDone && !isActive}
    <span
      aria-hidden="true"
      data-phase-done-underline
      class="pointer-events-none absolute inset-x-0.5 bottom-0.5 h-0.5 rounded-sm bg-cyan-400/55"
    ></span>
  {/if}
  {#if stop}
    <span
      aria-hidden="true"
      data-phase-stop-bar
      class="pointer-events-none absolute inset-x-0.5 -bottom-1 h-1 rounded-sm {SCOPE_DOT[
        stop.scope
      ]}"
    ></span>
  {/if}
</button>
