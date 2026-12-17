<script lang="ts">
  import type { GameLogEntry } from "../lib/engine/types";

  let { entries }: { entries: GameLogEntry[] } = $props();

  let box: HTMLDivElement | undefined = $state();

  $effect(() => {
    // Follow the tail of the log.
    void entries.length;
    if (box) box.scrollTop = box.scrollHeight;
  });
</script>

<div class="log" bind:this={box}>
  <div class="label">Game log</div>
  {#each entries as e (e.seq)}
    <div class="entry">
      <span class="meta">T{e.turn}·{e.phase}</span>
      {#each e.segments as seg, i (i)}
        {#if seg.type === "Text"}
          <span>{seg.value}</span>
        {:else if seg.type === "CardName"}
          <span class="card-ref">{seg.value.name}</span>
        {:else if seg.type === "PlayerName"}
          <span class="player-ref">{seg.value.name}</span>
        {:else if seg.type === "Number"}
          <span class="num">{seg.value}</span>
        {:else if seg.type === "Mana"}
          <span class="mana">{seg.value}</span>
        {:else if seg.type === "Keyword"}
          <span class="kw">{seg.value}</span>
        {/if}
      {/each}
    </div>
  {:else}
    <div class="empty">No events yet.</div>
  {/each}
</div>

<style>
  .log {
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px;
    overflow-y: auto;
    height: 100%;
    min-height: 200px;
    font-size: 12px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .label {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-dim);
    position: sticky;
    top: -10px;
    background: var(--bg-panel);
    padding: 2px 0;
  }

  .entry {
    line-height: 1.5;
    color: var(--text);
    border-bottom: 1px solid rgba(42, 53, 66, 0.4);
    padding-bottom: 3px;
  }

  .meta {
    color: var(--text-dim);
    font-size: 10px;
    margin-right: 6px;
    opacity: 0.8;
  }

  .card-ref {
    color: #9ecbff;
    font-weight: 600;
  }

  .player-ref {
    color: #c9f2d6;
    font-weight: 600;
  }

  .num {
    color: var(--warn);
    font-weight: 600;
  }

  .mana {
    color: #d4a7ff;
  }

  .kw {
    color: #ffb38a;
    font-weight: 600;
  }

  .empty {
    color: var(--text-dim);
  }
</style>
