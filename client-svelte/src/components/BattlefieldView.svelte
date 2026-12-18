<script lang="ts">
  import type { GameAction, GameObject, GameState } from "../lib/engine/types";
  import { battlefieldFor } from "../lib/viewmodel/board";
  import Card from "./Card.svelte";

  /**
   * Battlefield rows with the React client's grouping grammar
   * (GroupedPermanent + groupRenderMode.ts): identical permanents render as a
   * staggered overlap (20px creature slots / 10px land slots), and a pile at
   * the collapse threshold (5+) shows one card behind an ×N badge.
   */

  let {
    state,
    side,
    actionFor,
    oncard,
    show = "all",
  }: {
    state: GameState;
    side: "theirs" | "mine";
    actionFor: (obj: GameObject) => GameAction | null;
    oncard: (action: GameAction, obj: GameObject) => void;
    /**
     * all = full seat (opponent pane): middle row [lands | support] above the
     * creatures row. creatures/lands/support = single-bucket cells; the local
     * seat splits them across PlayerArea's middle row (lands — HUD — support).
     */
    show?: "all" | "creatures" | "lands" | "support";
  } = $props();

  const rows = $derived(battlefieldFor(state, 0));
  const group = $derived(side === "theirs" ? rows.theirs : rows.mine);

  const COLLAPSE_THRESHOLD = 5;

  interface PGroup {
    key: string;
    objs: GameObject[];
  }

  function groupObjects(objs: GameObject[]): PGroup[] {
    const map = new Map<string, GameObject[]>();
    for (const o of objs) {
      const key = `${o.name}|${o.face_down === true ? "fd" : ""}`;
      const arr = map.get(key);
      if (arr) arr.push(o);
      else map.set(key, [o]);
    }
    return [...map.entries()].map(([key, members]) => ({ key, objs: members }));
  }

  const creatureGroups = $derived(groupObjects(group.creatures));
  const landGroups = $derived(groupObjects(group.lands));
  // React's `support` cell carries every non-creature non-land permanent.
  const supportGroups = $derived(groupObjects(group.other));

  function click(obj: GameObject) {
    const action = actionFor(obj);
    if (action) oncard(action, obj);
  }

  // groupRenderMode.ts's stagger table: creatures 20px, lands 10px.
  function staggerFor(row: "creatures" | "lands"): number {
    return row === "creatures" ? 20 : 10;
  }
</script>

<div class="zone {side}">
  {#if show === "creatures"}
    <div class="row creatures">
      {#each creatureGroups as g (g.key)}
        {#if g.objs.length === 1}
          <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
        {:else if g.objs.length < COLLAPSE_THRESHOLD}
          <div class="stagger" data-grouped-ids={g.objs.map((o) => o.id).join(" ")} style:--stagger="{staggerFor('creatures')}px">
            {#each g.objs as obj (obj.id)}
              <Card {obj} {state} size="field" onplay={() => click(obj)} />
            {/each}
          </div>
        {:else}
          <div class="collapsed-group" data-grouped-ids={g.objs.map((o) => o.id).join(" ")}>
            <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
            <span class="count-badge" title="{g.objs.length}× {g.objs[0].name}">×{g.objs.length}</span>
          </div>
        {/if}
      {/each}
    </div>
  {:else if show === "lands"}
    <div class="row lands">
      {#each landGroups as g (g.key)}
        {#if g.objs.length === 1}
          <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
        {:else if g.objs.length < COLLAPSE_THRESHOLD}
          <div class="stagger" data-grouped-ids={g.objs.map((o) => o.id).join(" ")} style:--stagger="{staggerFor('lands')}px">
            {#each g.objs as obj (obj.id)}
              <Card {obj} {state} size="field" onplay={() => click(obj)} />
            {/each}
          </div>
        {:else}
          <div class="collapsed-group" data-grouped-ids={g.objs.map((o) => o.id).join(" ")}>
            <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
            <span class="count-badge" title="{g.objs.length}× {g.objs[0].name}">×{g.objs.length}</span>
          </div>
        {/if}
      {/each}
    </div>
  {:else if show === "support"}
    <div class="row support">
      {#each supportGroups as g (g.key)}
        {#if g.objs.length === 1}
          <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
        {:else}
          <div class="stagger" data-grouped-ids={g.objs.map((o) => o.id).join(" ")} style:--stagger="14px">
            {#each g.objs as obj (obj.id)}
              <Card {obj} {state} size="field" onplay={() => click(obj)} />
            {/each}
          </div>
        {/if}
      {/each}
    </div>
  {:else}
    <!-- Seat view (opponent): PlayerArea's middle row (lands — support) sits
         at the seat's back edge, creatures row in front of it. -->
    <div class="row middle">
      <div class="cell lands-cell">
        {#each landGroups as g (g.key)}
          {#if g.objs.length === 1}
            <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
          {:else if g.objs.length < COLLAPSE_THRESHOLD}
            <div class="stagger" data-grouped-ids={g.objs.map((o) => o.id).join(" ")} style:--stagger="{staggerFor('lands')}px">
              {#each g.objs as obj (obj.id)}
                <Card {obj} {state} size="field" onplay={() => click(obj)} />
              {/each}
            </div>
          {:else}
            <div class="collapsed-group" data-grouped-ids={g.objs.map((o) => o.id).join(" ")}>
              <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
              <span class="count-badge" title="{g.objs.length}× {g.objs[0].name}">×{g.objs.length}</span>
            </div>
          {/if}
        {/each}
      </div>
      <div class="cell support-cell">
        {#each supportGroups as g (g.key)}
          {#if g.objs.length === 1}
            <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
          {:else}
            <div class="stagger" data-grouped-ids={g.objs.map((o) => o.id).join(" ")} style:--stagger="14px">
              {#each g.objs as obj (obj.id)}
                <Card {obj} {state} size="field" onplay={() => click(obj)} />
              {/each}
            </div>
          {/if}
        {/each}
      </div>
    </div>
    <div class="row creatures">
      {#each creatureGroups as g (g.key)}
        {#if g.objs.length === 1}
          <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
        {:else if g.objs.length < COLLAPSE_THRESHOLD}
          <div class="stagger" data-grouped-ids={g.objs.map((o) => o.id).join(" ")} style:--stagger="{staggerFor('creatures')}px">
            {#each g.objs as obj (obj.id)}
              <Card {obj} {state} size="field" onplay={() => click(obj)} />
            {/each}
          </div>
        {:else}
          <div class="collapsed-group" data-grouped-ids={g.objs.map((o) => o.id).join(" ")}>
            <Card obj={g.objs[0]} {state} size="field" onplay={() => click(g.objs[0])} />
            <span class="count-badge" title="{g.objs.length}× {g.objs[0].name}">×{g.objs.length}</span>
          </div>
        {/if}
      {/each}
      {#each group.other as obj (obj.id)}
        <Card {obj} {state} size="field" />
      {/each}
    </div>
  {/if}
</div>

<style>
  .zone {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    min-height: 40px;
  }

  .row {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    min-height: 36px;
    perspective: 900px;
  }

  .row.lands {
    min-height: 30px;
    opacity: 0.96;
  }

  /* PlayerArea middle row: lands cell hugs the left edge, support the right
     (the local seat's HUD sits between them in GameView's bottom bar). */
  .row.middle {
    display: flex;
    width: 100%;
    gap: 7px;
    align-items: center;
    min-height: 30px;
  }

  .cell {
    display: flex;
    align-items: center;
    gap: 7px;
    flex: 1 1 0;
    min-width: 0;
    flex-wrap: wrap;
  }

  .lands-cell {
    justify-content: flex-start;
  }

  .support-cell {
    justify-content: flex-end;
  }

  /* Staggered overlap: each next card peeks out by the row's stagger px. */
  .stagger {
    display: flex;
    align-items: center;
  }

  .stagger > :global(* + *) {
    margin-left: calc(var(--stagger, 20px) - var(--card-w, 5rem) * 0.82);
  }

  .collapsed-group {
    position: relative;
    display: inline-flex;
  }

  .count-badge {
    position: absolute;
    bottom: -7px;
    right: -7px;
    z-index: 20;
    background: rgba(11, 16, 32, 0.95);
    border: 1px solid rgba(255, 255, 255, 0.22);
    color: var(--color-fg, #fff);
    font-size: 10px;
    font-weight: 700;
    line-height: 1;
    padding: 3px 6px;
    border-radius: 9999px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.55);
    pointer-events: none;
  }

  /* The opponent's row reads slightly tilted, like the real table. */
  .zone.theirs .row.creatures > :global(*) {
    transform: rotate(-1.5deg);
  }

  .zone.theirs .row.creatures > :global(*:nth-child(even)) {
    transform: rotate(1.2deg);
  }
</style>
