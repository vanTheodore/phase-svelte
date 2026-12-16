<script lang="ts">
  import type { GameObject, GameState, Player } from '../../../../client/src/adapter/types';
  import { partitionByType } from '../../../../client/src/viewmodel/battlefieldProps';
  import { lifeReadout, formatLifeReadout, lifeTierClass } from '../../../../client/src/hooks/displayedLifeCore';
  import { lifeBarModel } from '../../../../client/src/viewmodel/lifeBar';
  import BattlefieldRow from './BattlefieldRow.svelte';
  import LifeBarTrack from '../controls/LifeBarTrack.svelte';
  import ZonePile from '../zone/ZonePile.svelte';
  let { state, player, oninspect, onview }: { state: GameState; player: Player; oninspect: (object: GameObject) => void; onview: (zone: 'library' | 'graveyard' | 'exile', player: number) => void } = $props();
  let owned = $derived(state.battlefield.map(id => state.objects[id]).filter((obj): obj is GameObject => !!obj && obj.controller === player.id));
  let rows = $derived.by(() => {
    const parts = partitionByType(owned);
    // The original renders attachments through their host; until that surface is
    // ported keep them visible, rather than silently dropping game objects.
    const displayed = new Set(Object.values(parts).flat());
    parts.other.push(...owned.filter(obj => !displayed.has(obj.id)).map(obj => obj.id));
    return parts;
  });
  let life = $derived(lifeReadout(state, player.id));
  let bar = $derived(lifeBarModel(life));
</script>
<section data-testid={`player-area-${player.id}`} aria-label={player.id === 0 ? 'You' : `Opponent ${player.id}`} class="relative flex min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-lg border border-white/10 bg-black/20 px-2 py-3">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="rounded-lg border border-white/10 bg-slate-950/80 px-3 py-2"><span class="text-xs font-semibold uppercase tracking-wide text-slate-300">{player.id === 0 ? 'You' : `Opponent ${player.id}`}</span><span class={`ml-3 text-xl font-bold tabular-nums ${lifeTierClass(life)}`}>{player.has_no_life_total ? '—' : formatLifeReadout(life)}</span>{#if bar && !player.has_no_life_total}<LifeBarTrack model={bar} />{/if}</div>
    <div class="flex items-center gap-3"><ZonePile {state} playerId={player.id} zone="library" {onview} /><ZonePile {state} playerId={player.id} zone="graveyard" {onview} /><ZonePile {state} playerId={player.id} zone="exile" {onview} /></div>
  </div>
  <div class="flex min-w-0 flex-1 flex-col justify-center"><BattlefieldRow ids={rows.creatures} {state} rowType="creatures" {oninspect} /><div class="flex flex-wrap items-center justify-between"><BattlefieldRow ids={rows.lands} {state} rowType="lands" {oninspect} /><BattlefieldRow ids={rows.support} {state} rowType="support" {oninspect} /><BattlefieldRow ids={rows.planeswalkers} {state} rowType="planeswalkers" {oninspect} /><BattlefieldRow ids={rows.other} {state} rowType="other" {oninspect} /></div></div>
</section>
