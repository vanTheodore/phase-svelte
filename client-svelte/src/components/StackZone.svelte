<script lang="ts">
  import type { GameState } from "../lib/engine/types";

  let { state }: { state: GameState } = $props();

  const entries = $derived(
    state.stack.map((e) => ({
      entry: e,
      obj: state.objects[String(e.source_id)],
    })),
  );
</script>

{#if entries.length > 0 || state.has_pending_cast}
  <div class="stack">
    <span class="label">Stack</span>
    <div class="entries">
      {#each entries as { entry, obj } (entry.id)}
        <div class="entry">
          <span class="kind">{entry.kind.type}</span>
          <span class="name">{obj?.name ?? `#${entry.source_id}`}</span>
        </div>
      {/each}
    </div>
  </div>
{/if}

<style>
  .stack {
    display: flex;
    align-items: center;
    gap: 10px;
    background: rgba(212, 167, 44, 0.08);
    border: 1px dashed rgba(212, 167, 44, 0.5);
    border-radius: 8px;
    padding: 6px 12px;
    min-height: 38px;
  }

  .label {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--warn);
  }

  .entries {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .entry {
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 3px 8px;
    font-size: 12px;
    display: flex;
    gap: 6px;
  }

  .kind {
    color: var(--warn);
    font-size: 10px;
    text-transform: uppercase;
  }

  .name {
    font-weight: 600;
  }
</style>
