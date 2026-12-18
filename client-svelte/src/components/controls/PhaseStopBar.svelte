<script lang="ts">
  import type { Phase } from "../../lib/engine/types";
  import PhaseDot from "./PhaseDot.svelte";

  /**
   * The phase-stop groups above the life HUD — port of PhaseStopBar.tsx's
   * PhaseIndicatorLeft / CombatPhaseIndicator / PhaseIndicatorRight (the
   * compact-height desktop's stacked row). Group classes verbatim.
   */

  let { group }: { group: "left" | "combat" | "right" } = $props();

  const LEFT_PHASES: Phase[] = ["Upkeep", "Draw", "PreCombatMain"];
  const RIGHT_PHASES: Phase[] = ["PostCombatMain", "End", "Cleanup"];
  const COMBAT_PHASES: Phase[] = [
    "BeginCombat",
    "DeclareAttackers",
    "DeclareBlockers",
    "CombatDamage",
    "EndCombat",
  ];

  const phases = $derived(
    group === "left" ? LEFT_PHASES : group === "right" ? RIGHT_PHASES : COMBAT_PHASES,
  );
</script>

{#if group === "combat"}
  <!-- CombatPhaseIndicator (default, non-compact-height copy). -->
  <div
    data-combat-phase-indicator
    class="flex items-center gap-0.5 rounded-[10px] border border-white/10 bg-slate-950/88 px-1 py-1 lg:px-1.5"
  >
    {#each phases as phase (phase)}
      <PhaseDot {phase} />
    {/each}
  </div>
{:else}
  <!-- PhaseIndicatorLeft / PhaseIndicatorRight. -->
  <div
    class="hidden items-center gap-0.5 rounded-[10px] border border-white/10 bg-slate-950/88 px-1 py-1 lg:flex lg:px-1.5"
  >
    {#each phases as phase (phase)}
      <PhaseDot {phase} />
    {/each}
  </div>
{/if}
