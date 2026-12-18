<script lang="ts">
  import type { GameObject, GameState, Player } from '../../../../client/src/adapter/types';
  import { partitionByType } from '../../../../client/src/viewmodel/battlefieldProps';
  import BattlefieldRow from './BattlefieldRow.svelte';
  let { state, player, oninspect }: { state: GameState; player: Player; oninspect: (object: GameObject) => void } = $props();
  let owned = $derived(state.battlefield.map(id => state.objects[id]).filter((obj): obj is GameObject => !!obj && obj.controller === player.id));
  let rows = $derived.by(() => {
    const parts = partitionByType(owned);
    // The original renders attachments through their host; until that surface is
    // ported keep them visible, rather than silently dropping game objects.
    const displayed = new Set(Object.values(parts).flat());
    parts.other.push(...owned.filter(obj => !displayed.has(obj.id)).map(obj => obj.id));
    return parts;
  });
</script>
<section data-testid={`player-area-${player.id}`} aria-label={player.id === 0 ? 'You' : `Opponent ${player.id}`} class="relative flex min-h-0 min-w-0 flex-1 flex-col justify-center overflow-auto px-2">
  <div class="flex min-h-0 flex-1 flex-col justify-center"><BattlefieldRow ids={rows.creatures} {state} rowType="creatures" {oninspect} /><div class="flex min-w-0 flex-wrap items-center justify-between"><BattlefieldRow ids={rows.lands} {state} rowType="lands" {oninspect} /><BattlefieldRow ids={rows.support} {state} rowType="support" {oninspect} /><BattlefieldRow ids={rows.planeswalkers} {state} rowType="planeswalkers" {oninspect} /><BattlefieldRow ids={rows.other} {state} rowType="other" {oninspect} /></div></div>
</section>
