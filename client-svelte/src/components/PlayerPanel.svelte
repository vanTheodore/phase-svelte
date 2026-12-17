<script lang="ts">
  import type { GameState, PlayerId } from "../lib/engine/types";

  let {
    state,
    player,
    label,
  }: {
    state: GameState;
    player: PlayerId;
    label: string;
  } = $props();

  const p = $derived(state.players.find((pl) => pl.id === player));
  const active = $derived(state.active_player === player);
  const hasPriority = $derived(state.priority_player === player);
</script>

{#if p}
  <div class="panel" class:active class:hasPriority>
    <div class="head">
      <span class="label">{label}</span>
      {#if active}<span class="badge">active</span>{/if}
      {#if hasPriority}<span class="badge prio">priority</span>{/if}
    </div>
    <div class="life" class:no-life={p.has_no_life_total}>{p.life}</div>
    <div class="stats">
      <span title="Library">📚 {p.library.length}</span>
      <span title="Hand">🂠 {p.hand.length}</span>
      <span title="Graveyard">🗑 {p.graveyard.length}</span>
      {#if p.poison_counters > 0}
        <span class="poison" title="Poison">☠ {p.poison_counters}</span>
      {/if}
      {#if p.energy}
        <span class="energy" title="Energy">⚡ {p.energy}</span>
      {/if}
    </div>
  </div>
{/if}

<style>
  .panel {
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px 14px;
    min-width: 170px;
    transition: border-color 0.15s ease;
  }

  .panel.active {
    border-color: var(--accent);
  }

  .panel.hasPriority {
    box-shadow: 0 0 0 1px rgba(79, 140, 255, 0.5);
  }

  .head {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: space-between;
  }

  .label {
    font-weight: 600;
    color: var(--text-dim);
    text-transform: uppercase;
    font-size: 11px;
    letter-spacing: 0.06em;
  }

  .badge {
    font-size: 9px;
    text-transform: uppercase;
    background: var(--accent-dim);
    color: #cfe1ff;
    border-radius: 4px;
    padding: 1px 5px;
  }

  .badge.prio {
    background: #2c5a3c;
    color: #c9f2d6;
  }

  .life {
    font-size: 34px;
    font-weight: 700;
    line-height: 1.1;
    margin: 4px 0;
  }

  .life.no-life {
    color: var(--text-dim);
    font-size: 20px;
  }

  .stats {
    display: flex;
    gap: 10px;
    font-size: 13px;
    color: var(--text-dim);
  }

  .poison {
    color: #7fd47f;
  }

  .energy {
    color: #d4d42c;
  }
</style>
