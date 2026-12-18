<script lang="ts">
  import type { ManaType } from "../../lib/engine/types";
  import { game } from "../../lib/store/game.svelte";
  import {
    groupManaPoolUnits,
    manaGroupTooltip,
  } from "../../lib/viewmodel/manaPoolGroups";

  /**
   * Mana pool pills — port of hud/ManaPoolSummary.tsx. Groups fungible units
   * by (color, restrictions, grants) and renders one rounded pill per group.
   * Returns nothing while the pool is empty. The unbounded (∞) marker reads
   * designations the demo engine never emits, so it is not ported yet.
   */

  let { playerId, size = "default" }: { playerId: number; size?: "default" | "sm" } =
    $props();

  const MANA_COLORS: Record<ManaType, string> = {
    White: "bg-amber-200 text-amber-950 ring-1 ring-amber-50/60 shadow-[0_0_0_1px_rgba(255,255,255,0.06)]",
    Blue: "bg-blue-500/90 text-white ring-1 ring-blue-200/25 shadow-[0_0_0_1px_rgba(255,255,255,0.06)]",
    Black: "bg-slate-700 text-slate-100 ring-1 ring-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.06)]",
    Red: "bg-rose-500/90 text-white ring-1 ring-rose-200/25 shadow-[0_0_0_1px_rgba(255,255,255,0.06)]",
    Green: "bg-emerald-600/90 text-white ring-1 ring-emerald-200/25 shadow-[0_0_0_1px_rgba(255,255,255,0.06)]",
    Colorless: "bg-slate-300 text-slate-800 ring-1 ring-white/20 shadow-[0_0_0_1px_rgba(255,255,255,0.06)]",
  };

  const manaUnits = $derived(
    game.snapshot?.state.players[playerId]?.mana_pool.mana ?? [],
  );
  const entries = $derived(groupManaPoolUnits(manaUnits));
</script>

{#if entries.length > 0}
  <div data-mana-pool-summary class="flex items-center {size === 'sm' ? 'gap-0.5' : 'gap-1'}">
    {#each entries as group, index (index)}
      {@const title = manaGroupTooltip(group)}
      <span
        {title}
        class="relative inline-flex items-center justify-center rounded-full font-bold tabular-nums {size ===
        'sm'
          ? 'h-5 min-w-5 px-1 text-[10px]'
          : 'h-6 min-w-6 px-1.5 text-[11px]'} {MANA_COLORS[group.color]} {group.special
          ? 'ring-2 ring-dashed ring-white/70'
          : ''}"
      >
        {group.pipIds.length}
        {#if group.special}
          <span
            aria-hidden="true"
            class="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-white/90 ring-1 ring-slate-900/40"
          ></span>
        {/if}
      </span>
    {/each}
  </div>
{/if}
