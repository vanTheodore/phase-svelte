<script lang="ts">
  import type { Phase } from "../../lib/engine/types";

  /**
   * Turn-phase glyphs — port of controls/phaseIcons.tsx: hand-written SVG on a
   * 24-unit grid, stroked with `currentColor`, always decorative (aria-hidden).
   * Geometry adapted from Tabler Icons (MIT); paths kept in-repo.
   */

  let { phase, className = "h-4 w-4" }: { phase: Phase; className?: string } = $props();

  // One path group per phase; exhaustive over Phase.
  const GLYPHS: Record<Phase, string[]> = {
    // Untap: a clockwise arrow.
    Untap: ["M4.05 11a8 8 0 1 1 .5 4m-.5 5v-5h5"],
    // Upkeep: a gear, for the turn-based housekeeping step.
    Upkeep: [
      "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 0 0-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 0 0-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 0 0-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 0 0-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 0 0 1.066-2.573c-.94-1.543.826-3.31 2.37-2.37c1 .608 2.296.07 2.572-1.065",
      "M9 12a3 3 0 1 0 6 0a3 3 0 0 0-6 0",
    ],
    // Draw: a card back, for the draw step.
    Draw: [
      "M19 5v14a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-14a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2",
      "M12 16l-3-4l3-4l3 4l-3 4",
    ],
    // Pre-combat main phase: a boxed "1".
    PreCombatMain: [
      "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2v-14",
      "M10 10l2-2v8",
    ],
    // Begin combat: crossed swords.
    BeginCombat: [
      "M21 3v5l-11 9l-4 4l-3-3l4-4l9-11l5 0",
      "M5 13l6 6",
      "M14.32 17.32l3.68 3.68l3-3l-3.365-3.365",
      "M10 5.5l-2-2.5h-5v5l3 2.5",
    ],
    // Declare attackers: a single raised sword (distinct from crossed swords).
    DeclareAttackers: ["M20 4v5l-9 7l-4 4l-3-3l4-4l7-9l5 0", "M6.5 11.5l6 6"],
    // Declare blockers: a shield.
    DeclareBlockers: ["M12 3l7 2.5v5.5c0 5.5-7 9-7 9s-7-3.5-7-9v-5.5l7-2.5"],
    // Combat damage: a flame.
    CombatDamage: [
      "M12 10.941c2.333-3.308.167-7.823-1-8.941c0 3.395-2.235 5.299-3.667 6.706c-1.43 1.408-2.333 3.294-2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7-3.002 7-6.706c0-1.712-1.232-4.403-2.333-5.588c-2.084 3.353-3.257 3.353-4.667 2.235",
    ],
    // End combat: a pennant.
    EndCombat: ["M5 14h14l-4.5-4.5l4.5-4.5h-14v16"],
    // Post-combat main phase: a boxed "2".
    PostCombatMain: [
      "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2v-14",
      "M10 8h3a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-2a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h3",
    ],
    // End step: an hourglass.
    End: ["M7 3h10M7 21h10M8 3v3l4 4l4-4V3M8 21v-3l4-4l4 4v3"],
    // Cleanup: a brush.
    Cleanup: [
      "M3 21v-4a4 4 0 1 1 4 4h-4",
      "M21 3a16 16 0 0 0-12.8 10.2",
      "M21 3a16 16 0 0 1-10.2 12.8",
      "M10.6 9a9 9 0 0 1 4.4 4.4",
    ],
  };

  const paths = $derived(GLYPHS[phase]);
</script>

<svg
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={2}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  class={className}
>
  {#each paths as d (d)}
    <path {d} />
  {/each}
</svg>
