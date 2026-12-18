<script lang="ts">
  import type { GameState } from "../lib/engine/types";
  import { cardFaceUrl } from "../lib/cards/cardImages";

  let { state }: { state: GameState } = $props();

  const entries = $derived(
    state.stack.map((e) => ({
      entry: e,
      obj: state.objects[String(e.source_id)],
    })),
  );
</script>

{#if entries.length > 0 || state.has_pending_cast}
  <div class="stack-panel">
    <div class="head">
      <span class="title">Stack</span>
      <span class="count">{entries.length}</span>
    </div>
    <div class="entries">
      {#each entries as { entry, obj } (entry.id)}
        <div class="entry">
          <div class="entry-text">
            <span class="kind">{entry.kind.type}</span>
            <span class="name">{obj?.name ?? `#${entry.source_id}`}</span>
          </div>
          {#if obj}
            <img class="thumb" src={cardFaceUrl(obj.name)} alt="" draggable="false" />
          {/if}
        </div>
      {/each}
    </div>
  </div>
{/if}

<style>
  .stack-panel {
    background: rgba(11, 16, 32, 0.92);
    border: 1px solid var(--color-hairline);
    border-radius: var(--radius-panel);
    padding: 10px 12px;
    box-shadow: var(--shadow-panel);
    backdrop-filter: blur(8px);
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    padding-bottom: 7px;
    border-bottom: 1px solid var(--color-hairline-faint, rgba(255, 255, 255, 0.06));
  }

  .title {
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 15px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--color-stone);
  }

  .count {
    background: var(--color-ember);
    color: #1c1204;
    font-weight: 700;
    font-size: 11px;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    border-radius: 9999px;
    display: grid;
    place-items: center;
  }

  .entries {
    display: flex;
    flex-direction: column;
    gap: 5px;
    max-height: 40vh;
    overflow-y: auto;
  }

  .entry {
    background: rgba(0, 0, 0, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 8px;
    padding: 5px 8px;
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .entry-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
    flex: 1;
  }

  .kind {
    color: var(--color-ember-soft);
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }

  .name {
    font-weight: 600;
    color: var(--color-fg);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .thumb {
    width: 30px;
    height: 42px;
    object-fit: cover;
    border-radius: 4px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
    flex: none;
    pointer-events: none;
  }
</style>
