<script lang="ts">
  import type { GameObject, GameState } from "../lib/engine/types";
  import { isSick } from "../lib/viewmodel/board";
  import { cardFaceUrl, CARD_BACK_URL } from "../lib/cards/cardImages";
  import { game } from "../lib/store/game.svelte";

  let {
    obj,
    state: gameState = null,
    size = "field",
    playable = false,
    onplay,
  }: {
    obj: GameObject;
    state?: GameState | null;
    /** field = battlefield rows, hand = fan cards, small = compact piles. */
    size?: "field" | "hand" | "small";
    playable?: boolean;
    onplay?: (() => void) | undefined;
  } = $props();

  const hidden = $derived(
    obj.face_down === true || obj.display_visible_to_viewer === false,
  );
  const sick = $derived(gameState ? isSick(obj, gameState) : false);
  const isLand = $derived(obj.card_types.core_types.includes("Land"));

  function enter() {
    if (!hidden) game.inspect(obj.id);
  }

  function leave() {
    if (!hidden) game.uninspect();
  }
  const faceSrc = $derived(cardFaceUrl(obj.name));
  let imgFailed = $state(false);

  function typeColor(): string {
    if (isLand) return "#3d5a2c";
    if (obj.card_types.core_types.includes("Instant")) return "#2c4a6b";
    if (obj.card_types.core_types.includes("Sorcery")) return "#6b4a2c";
    if (obj.card_types.core_types.includes("Creature")) return "#33415a";
    return "#4a3a5c";
  }
</script>

{#if hidden}
  <img
    class="card {size}"
    data-object-id={obj.id}
    class:tapped={obj.tapped}
    src={CARD_BACK_URL}
    alt="Face-down card"
    draggable="false"
    onmouseenter={enter}
    onmouseleave={leave}
  />
{:else if imgFailed}
  <!-- Painted placeholder frame while offline / image unavailable. -->
  <button
    type="button"
    class="card {size} painted"
    data-object-id={obj.id}
    class:playable
    class:tapped={obj.tapped}
    class:sick
    style:background={typeColor()}
    onclick={() => onplay?.()}
    disabled={!playable}
    title={obj.name}
    onmouseenter={enter}
    onmouseleave={leave}
  >
    <span class="ph-name">{obj.name}</span>
    <span class="ph-types">
      {#each obj.card_types.supertypes as st}{st}
      {/each}{#each obj.card_types.core_types as ct}{ct}
      {/each}
    </span>
    {#if obj.card_types.core_types.includes("Creature") && obj.power !== null}
      <span class="ph-pt">{obj.power}/{obj.toughness ?? 0}</span>
    {/if}
  </button>
{:else}
  <button
    type="button"
    class="card {size}"
    data-object-id={obj.id}
    class:playable
    class:tapped={obj.tapped}
    class:sick
    onclick={() => onplay?.()}
    disabled={!playable}
    title={obj.name}
    onmouseenter={enter}
    onmouseleave={leave}
  >
    <img
      class="face"
      src={faceSrc}
      alt={obj.name}
      draggable="false"
      loading="lazy"
      onerror={() => (imgFailed = true)}
    />
    {#if obj.damage_marked > 0}
      <span class="damage">{obj.damage_marked}</span>
    {/if}
    {#if playable}
      <span class="playable-ring" aria-hidden="true"></span>
    {/if}
  </button>
{/if}

<style>
  .card {
    position: relative;
    display: block;
    padding: 0;
    border: 1px solid rgba(0, 0, 0, 0.65);
    border-radius: var(--card-radius);
    background: #0a0e18;
    overflow: hidden;
    line-height: 0;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55);
    transition:
      transform 0.16s ease,
      box-shadow 0.16s ease;
    flex: none;
  }

  .card.field {
    width: calc(var(--card-w) * 0.82);
    aspect-ratio: 63 / 88;
  }

  .card.hand {
    width: var(--hand-card-w, calc(var(--card-w) * var(--hand-card-scale)));
    height: var(--hand-card-h, calc(var(--card-h) * var(--hand-card-scale)));
    aspect-ratio: auto;
  }

  .card.small {
    width: 44px;
    aspect-ratio: 63 / 88;
  }

  .face {
    width: 100%;
    height: 100%;
    object-fit: fill;
    display: block;
    border-radius: inherit;
    pointer-events: none;
  }

  .card.tapped {
    transform: rotate(90deg) scale(0.94);
  }

  .card.sick {
    filter: saturate(0.5) brightness(0.72);
  }

  .card.playable {
    border-color: rgba(52, 211, 153, 0.85);
    box-shadow:
      0 0 0 2px rgba(52, 211, 153, 0.5),
      0 4px 14px rgba(0, 0, 0, 0.55);
    cursor: pointer;
  }

  .card.playable:hover:not(:disabled) {
    transform: translateY(-8px);
    box-shadow:
      0 0 0 2px rgba(52, 211, 153, 0.8),
      0 10px 22px rgba(0, 0, 0, 0.6);
  }

  /* Hand hover lift/scale is owned by Hand.svelte's fan slot (the wrapper
     composes rotate + translateY + scale exactly like PlayerHand's motion). */

  .playable-ring {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 12px rgba(52, 211, 153, 0.35);
    pointer-events: none;
  }

  .damage {
    position: absolute;
    top: 4px;
    right: 4px;
    background: #dc2626;
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.4);
    border-radius: 50%;
    width: 20px;
    height: 20px;
    display: grid;
    place-items: center;
    font-weight: 700;
    font-size: 11px;
    line-height: 1;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
  }

  /* Offline placeholder frame */
  .painted {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    text-align: left;
    color: #f2f5f8;
    font-size: 11px;
    line-height: 1.2;
    padding: 6px;
    cursor: default;
  }

  .ph-name {
    font-weight: 600;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .ph-types {
    margin-top: auto;
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.85;
  }

  .ph-pt {
    position: absolute;
    bottom: 4px;
    right: 5px;
    background: rgba(0, 0, 0, 0.7);
    border-radius: 4px;
    padding: 1px 5px;
    font-weight: 700;
    font-size: 11px;
    line-height: 1.3;
  }
</style>
