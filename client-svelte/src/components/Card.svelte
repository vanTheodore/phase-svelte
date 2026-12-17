<script lang="ts">
  import type { GameObject, GameState } from "../lib/engine/types";
  import { isSick } from "../lib/viewmodel/board";

  let {
    obj,
    state = null,
    size = "normal",
    playable = false,
    onplay,
  }: {
    obj: GameObject;
    state?: GameState | null;
    size?: "small" | "normal";
    playable?: boolean;
    onplay?: (() => void) | undefined;
  } = $props();

  const hidden = $derived(
    obj.face_down === true || obj.display_visible_to_viewer === false,
  );
  const sick = $derived(state ? isSick(obj, state) : false);
  const costLabel = $derived(
    obj.mana_cost.type === "Cost"
      ? `{${[...obj.mana_cost.shards.map(() => ""), `${obj.mana_cost.generic}`].filter(Boolean).join("")}}`.replace(
          "{}",
          "",
        ) || String(obj.mana_cost.generic)
      : "",
  );
  const isLand = $derived(obj.card_types.core_types.includes("Land"));
  const isCreature = $derived(obj.card_types.core_types.includes("Creature"));
  const counters = $derived(Object.entries(obj.counters).filter(([, v]) => (v ?? 0) !== 0));

  function typeColor(): string {
    if (isLand) return "#3d5a2c";
    if (obj.card_types.core_types.includes("Instant")) return "#2c4a6b";
    if (obj.card_types.core_types.includes("Sorcery")) return "#6b4a2c";
    if (isCreature) return "#33415a";
    return "#4a3a5c";
  }
</script>

{#if hidden}
  <div class="card back {size}" aria-label="Face-down card">
    <div class="back-pattern"></div>
  </div>
{:else}
  <button
    type="button"
    class="card {size}"
    class:playable
    class:tapped={obj.tapped}
    class:sick
    style:background={typeColor()}
    onclick={() => onplay?.()}
    disabled={!playable && !onplay}
    title={obj.name}
  >
    <span class="name">{obj.name}</span>
    {#if costLabel && !isLand}
      <span class="cost">{costLabel}</span>
    {/if}
    <span class="types">
      {#each obj.card_types.supertypes as st}{st}
      {/each}{#each obj.card_types.core_types as ct}{ct}
      {/each}
    </span>
    {#if obj.abilities.length > 0}
      <span class="ability-dot" title="Has abilities">✦</span>
    {/if}
    {#if isCreature && obj.power !== null}
      <span class="pt">{obj.power}/{obj.toughness ?? 0}</span>
    {/if}
    {#if obj.damage_marked > 0}
      <span class="damage">{obj.damage_marked}</span>
    {/if}
    {#if counters.length > 0}
      <span class="counters">
        {#each counters as [k, v]}
          <span class="counter">{k}: {v}</span>
        {/each}
      </span>
    {/if}
  </button>
{/if}

<style>
  .card {
    position: relative;
    width: 92px;
    height: 128px;
    border: 1px solid rgba(255, 255, 255, 0.22);
    border-radius: 8px;
    padding: 6px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    text-align: left;
    color: #f2f5f8;
    font-size: 11px;
    line-height: 1.2;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
    transition:
      transform 0.15s ease,
      box-shadow 0.15s ease;
    overflow: hidden;
  }

  .card.small {
    width: 72px;
    height: 100px;
    font-size: 10px;
    padding: 4px;
  }

  .card.back {
    background: repeating-linear-gradient(
      45deg,
      #1b2a44,
      #1b2a44 8px,
      #16233a 8px,
      #16233a 16px
    );
    display: grid;
    place-items: center;
    cursor: default;
  }

  .back-pattern {
    width: 70%;
    height: 80%;
    border: 2px solid rgba(120, 160, 255, 0.35);
    border-radius: 6px;
  }

  .card.tapped {
    transform: rotate(90deg) scale(0.94);
  }

  .card.sick {
    filter: saturate(0.55) brightness(0.8);
  }

  .card.playable {
    border-color: #3fb96f;
    box-shadow:
      0 0 0 2px rgba(63, 185, 111, 0.45),
      0 2px 6px rgba(0, 0, 0, 0.45);
    cursor: pointer;
  }

  .card.playable:hover {
    transform: translateY(-6px);
    box-shadow:
      0 0 0 2px rgba(63, 185, 111, 0.7),
      0 8px 16px rgba(0, 0, 0, 0.5);
  }

  .name {
    font-weight: 600;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .cost {
    position: absolute;
    top: 4px;
    right: 5px;
    background: rgba(0, 0, 0, 0.55);
    border-radius: 50%;
    min-width: 18px;
    height: 18px;
    display: grid;
    place-items: center;
    font-weight: 700;
    font-size: 10px;
  }

  .types {
    margin-top: auto;
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.85;
  }

  .pt {
    position: absolute;
    bottom: 4px;
    right: 5px;
    background: rgba(0, 0, 0, 0.7);
    border-radius: 4px;
    padding: 1px 5px;
    font-weight: 700;
    font-size: 11px;
  }

  .damage {
    position: absolute;
    top: 24px;
    right: 5px;
    background: #e5534b;
    border-radius: 50%;
    width: 18px;
    height: 18px;
    display: grid;
    place-items: center;
    font-weight: 700;
    font-size: 10px;
  }

  .counters {
    position: absolute;
    bottom: 4px;
    left: 5px;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .counter {
    background: rgba(0, 0, 0, 0.65);
    border-radius: 3px;
    padding: 0 3px;
    font-size: 8px;
  }

  .ability-dot {
    position: absolute;
    top: 24px;
    left: 6px;
    font-size: 12px;
  }
</style>
