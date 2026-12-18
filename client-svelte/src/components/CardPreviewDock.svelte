<script lang="ts">
  import { game } from "../lib/store/game.svelte";
  import { cardFaceUrl } from "../lib/cards/cardImages";

  /**
   * Side-docked card preview — the Svelte port's take on CardPreview.tsx's
   * default desktop dock (top-right rail): the enlarged card face with the
   * fixed drop-shadow the React panel carries, mounted while an object is
   * inspected.
   */

  const snapshot = $derived(game.snapshot);
  const obj = $derived.by(() => {
    const id = game.inspectedId;
    if (id == null || !snapshot) return null;
    return snapshot.state.objects[String(id)] ?? null;
  });
  const visible = $derived(
    obj !== null && obj.face_down !== true && obj.display_visible_to_viewer !== false,
  );
  const src = $derived(obj ? cardFaceUrl(obj.name) : "");
  let failed = $state(false);

  // A new inspection re-arms the image fallback.
  $effect(() => {
    void src;
    failed = false;
  });
</script>

{#if visible && obj && !failed}
  <div class="dock" role="presentation">
    <img
      class="zoom"
      {src}
      alt={obj.name}
      draggable="false"
      onerror={() => (failed = true)}
    />
    <div class="plate">
      <span class="name">{obj.name}</span>
      {#if obj.card_types.core_types.includes("Creature") && obj.power !== null}
        <span class="pt">{obj.power}/{obj.toughness ?? 0}</span>
      {/if}
    </div>
  </div>
{/if}

<style>
  .dock {
    position: fixed;
    right: 12px;
    top: 92px;
    z-index: 90;
    width: min(300px, 24vw);
    pointer-events: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
    animation: dock-in 0.14s ease-out;
  }

  @keyframes dock-in {
    from {
      opacity: 0;
      transform: translateX(8px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .dock {
      animation: none;
    }
  }

  .zoom {
    width: 100%;
    aspect-ratio: 63 / 88;
    object-fit: fill;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    filter: drop-shadow(0 22px 28px rgba(0, 0, 0, 0.62));
  }

  .plate {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: rgba(11, 16, 32, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    padding: 5px 10px;
    backdrop-filter: blur(6px);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
  }

  .name {
    font-weight: 600;
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pt {
    font-family: var(--font-mono, monospace);
    font-size: 12px;
    font-weight: 700;
    color: var(--color-ember-soft, #fcd34d);
    flex: none;
  }
</style>
