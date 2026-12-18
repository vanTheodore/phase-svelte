<script lang="ts">
  import type { GameState, PlayerId } from "../lib/engine/types";
  import { cardFaceUrl, CARD_BACK_URL } from "../lib/cards/cardImages";

  /**
   * Zone pile rail — port of zone/ExilePile.tsx + LibraryPile.tsx +
   * GraveyardPile.tsx: the three-pile widget with stack layers, count badges
   * and the exact surface treatments (indigo exile panel, card-back library,
   * top-face graveyard).
   */

  let {
    state: gameState,
    player,
    size = "lg",
  }: {
    state: GameState;
    player: PlayerId;
    /** mini = split-seat zone rail; lg = the local seat's bottom-left cluster. */
    size?: "mini" | "lg";
  } = $props();

  const p = $derived(gameState.players.find((pl) => pl.id === player));

  // Desktop pile box from GamePage's playerZoneRailStyle (verbatim):
  //   --card-w: max(clamp(45px, 4.5vw, 70px), min(6.48vh, 3.65vw))
  //   --card-h: max(clamp(63px, 6.3vw, 98px), min(9.07vh, 5.11vw))
  // mini = OpponentSeatPane's zoneRailStyle clamp pair (screen-scale = 1).
  const dims = $derived(
    size === "mini"
      ? { w: "clamp(26px, 2.2vw, 38px)", h: "clamp(36px, 3.1vw, 53px)" }
      : {
          w: "max(clamp(45px, 4.5vw, 70px), min(6.48vh, 3.65vw))",
          h: "max(clamp(63px, 6.3vw, 98px), min(9.07vh, 5.11vw))",
        },
  );

  const libraryCount = $derived(p?.library.length ?? 0);
  const graveyardCount = $derived(p?.graveyard.length ?? 0);
  const exileCount = $derived(gameState.exile.length);

  const gyTopId = $derived(
    graveyardCount > 0 ? (p?.graveyard[graveyardCount - 1] ?? null) : null,
  );
  const gyTop = $derived(gyTopId !== null ? gameState.objects[String(gyTopId)] : null);

  const stackLayers = (count: number, max: number) => Array.from({ length: Math.min(count - 1, max) });

  const labelFont = $derived(
    `min(calc(10px * var(--screen-scale, 1)), calc(${dims.w} * 0.24))`,
  );

  // React's LibraryPile swaps a failed back-image for a painted fallback —
  // never the alt text (which would clip as "LIBRA" in a mini pile).
  let backFailed = $state(false);
</script>

{#snippet exilePile()}
  <!-- Exile: indigo radial panel + wordmark + indigo count.
       ExilePile.tsx renders nothing at zero (count === 0 → null). -->
  {#if exileCount > 0}
    <button type="button" class="pile exile" title={`Exile · ${exileCount}`}>
      <span class="exile-surface">
        <span class="exile-label" style:font-size={labelFont}>Exile</span>
      </span>
      <span class="count exile-count">{exileCount}</span>
    </button>
  {/if}
{/snippet}

{#snippet libraryPile()}
  <!-- Library: card back over stack layers + gray count. -->
  <button type="button" class="pile library" title={`Library · ${libraryCount}`}>
    {#each stackLayers(libraryCount, 4) as _, i (i)}
      <span class="stack-layer" style:bottom="{(i + 1) * 3}px" style:left="{(i + 1) * 1}px"></span>
    {/each}
    <span class="face">
      {#if backFailed}
        <span class="back-fallback" aria-label="Library"></span>
      {:else}
        <img
          src={CARD_BACK_URL}
          alt=""
          draggable="false"
          onerror={() => (backFailed = true)}
        />
      {/if}
    </span>
    <span class="count">{libraryCount}</span>
  </button>
{/snippet}

{#snippet graveyardPile()}
  <!-- Graveyard: top card face over stack layers (hidden while empty). -->
  {#if graveyardCount > 0}
    <button type="button" class="pile graveyard" title={`Graveyard · ${graveyardCount}`}>
      {#each stackLayers(graveyardCount, 3) as _, i (i)}
        <span class="stack-layer gy" style:bottom="{(i + 1) * 3}px" style:left="{(i + 1) * -1}px"></span>
      {/each}
      <span class="face">
        {#if gyTop}
          <img src={cardFaceUrl(gyTop.name)} alt={gyTop.name} draggable="false" />
        {/if}
        <span class="gy-veil"></span>
      </span>
      <span class="count">{graveyardCount}</span>
    </button>
  {/if}
{/snippet}

<!-- Pile order mirrors React: the local player's cluster is
     Exile → Graveyard → Library (GamePage playerPiles), the split-seat
     opponent rail is Exile → Library → Graveyard (OpponentSeatPane). -->
<div class="rail" class:rail-lg={size === "lg"} style:--pw={dims.w} style:--ph={dims.h}>
  {@render exilePile()}
  {#if player === 0}
    {@render graveyardPile()}
    {@render libraryPile()}
  {:else}
    {@render libraryPile()}
    {@render graveyardPile()}
  {/if}
</div>

<style>
  .rail {
    display: flex;
    align-items: flex-start;
    justify-content: flex-end;
    gap: calc(0.25rem * var(--screen-scale, 1));
  }

  /* GamePage playerPiles row: `flex items-end gap-2` (8px) + p-3 padding. */
  .rail.rail-lg {
    align-items: flex-end;
    gap: 0.5rem;
  }

  .pile {
    position: relative;
    width: var(--pw);
    height: var(--ph);
    padding: 0;
    background: transparent;
    border: none;
    cursor: pointer;
    flex: none;
  }

  .face {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 8px;
    border: 1px solid #4b5563;
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.45);
    background: #111827;
    transition:
      border-color 0.15s ease,
      transform 0.15s ease;
  }

  .pile:hover .face {
    border-color: #9ca3af;
  }

  .face img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    border-radius: inherit;
    pointer-events: none;
  }

  /* Painted card-back fallback (CardArtFallback equivalent) for blocked art. */
  .back-fallback {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: inherit;
    background:
      repeating-linear-gradient(
        45deg,
        #1f2937 0 6px,
        #111827 6px 12px
      ),
      #111827;
    box-shadow: inset 0 0 0 3px #1f2937, inset 0 0 0 4px #374151;
  }

  .stack-layer {
    position: absolute;
    width: 100%;
    height: 100%;
    pointer-events: none;
    border-radius: 8px;
    border: 1px solid #374151;
    background: #1f2937;
  }

  .stack-layer.gy {
    border-color: #4b5563;
  }

  .count {
    position: absolute;
    bottom: -4px;
    right: -4px;
    z-index: 10;
    display: grid;
    place-items: center;
    height: 20px;
    min-width: 20px;
    padding: 0 4px;
    border-radius: 9999px;
    background: #111827;
    font-size: 9px;
    font-weight: 700;
    color: #d1d5db;
    box-shadow: 0 0 0 1px #4b5563;
    pointer-events: none;
  }

  .exile-count {
    background: #1e1b4b;
    color: #c7d2fe;
    box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.6);
  }

  /* Exile surface — ExilePile.tsx's radial indigo panel. */
  .exile-surface {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 8px;
    border: 1px solid rgba(99, 102, 241, 0.4);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.45);
    background: radial-gradient(
      ellipse at center,
      rgba(99, 102, 241, 0.25) 0%,
      rgba(15, 10, 30, 0.95) 70%
    );
    transition: border-color 0.15s ease;
  }

  .pile:hover .exile-surface {
    border-color: rgba(129, 140, 248, 0.6);
  }

  .exile-surface::after {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 50%, rgba(139, 92, 246, 0.3) 0%, transparent 50%);
    animation: exile-pulse 3s ease-in-out infinite;
  }

  @keyframes exile-pulse {
    50% {
      opacity: 0.4;
    }
  }

  .exile-label {
    position: relative;
    z-index: 1;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: rgba(165, 180, 252, 0.8);
  }

  .gy-veil {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.2);
    transition: background 0.15s ease;
  }

  .pile:hover .gy-veil {
    background: transparent;
  }
</style>
