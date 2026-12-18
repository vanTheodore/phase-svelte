<script lang="ts">
  import type { GameAction, GameLogEntry, GameObject, GameState, ObjectAction } from '../../../../client/src/adapter/types';
  import i18n from '../../../../client/src/i18n/core';
  import { onMount } from 'svelte';
  import { readable } from 'svelte/store';
  import { isDispatchIdle, subscribeDispatchBusy } from '../../../../client/src/game/dispatch';
  import { priorityTrace } from '../../../../client/src/game/priorityTrace';
  const dispatchBusy = readable(false, set => subscribeDispatchBusy(set));
  import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
  import { toReadable } from '../zustand-readable';
  const animation = toReadable(useAnimationStore);
  import { mountPowerToughnessPresentation } from '../kinetics/powerToughnessPresentation';
  import { mountCombatPresentation } from '../kinetics/combatPresentation';
  onMount(mountPowerToughnessPresentation);
  onMount(mountCombatPresentation);
  import PlayerArea from './PlayerArea.svelte';
  import PlayerHand from '../hand/PlayerHand.svelte';
  import PlayerHud from '../hud/PlayerHud.svelte';
  import ZonePile from '../zone/ZonePile.svelte';
  import CardBackFallback from '../card/CardBackFallback.svelte';
  import ActionButton from './ActionButton.svelte';
  import StackDisplay from '../stack/StackDisplay.svelte';
  import StackTargetArcs from '../stack/StackTargetArcs.svelte';
  import PriorityControls from '../controls/PriorityControls.svelte';
  import { game } from '../game/session';
  import coverage from '../../../interaction-coverage.json';
  import { manualPassOffered } from '../../../../client/src/viewmodel/passAdmission';
  import { getCanActForWaitingState, getPlayerId } from '../../../../client/src/hooks/playerIdCore';
  import { autoPassKind } from '../../../../client/src/viewmodel/stateDisplay';
  import { dispatchPassTurn } from '../../../../client/src/game/passTurnRequest';
  let { state: gameState, seq, actions, objectActions, history, busy, language, implementedSelection, oninspect, onview, onact, onclose, label }: {
    state: GameState; seq: number; actions: GameAction[]; objectActions: Record<string, ObjectAction[]>; history: GameLogEntry[]; busy: boolean; language: string; implementedSelection: boolean;
    oninspect: (object: GameObject) => void; onview: (zone: 'library' | 'graveyard' | 'exile', player: number) => void;
    onact: (action: GameAction) => void; onclose: () => void; label: (action: GameAction, index: number) => string | null;
  } = $props();
  let logOpen = $state(false);
  let inspectedStack = $state<number | null>(null);
  let railActions = $derived(actions.filter(action => {
    if (action.type !== 'PlayLand' && action.type !== 'CastSpell') return true;
    // Only move an action off the rail when the engine also offers it on that card.
    return !(objectActions[String(action.data.object_id)] ?? []).some(row => {
      const { interactionActionId: _id, ...payload } = row;
      return JSON.stringify(payload) === JSON.stringify(action);
    });
  }));
  let canPassTurn = $derived.by(() => { $game; return getCanActForWaitingState() && manualPassOffered($game) && !gameState.derived?.auto_pass_refusal; });
  let canStop = $derived.by(() => {
    const viewer = $game.viewerInteraction;
    if ($game.gameMode === 'spectate') return false;
    const armed = autoPassKind(gameState.auto_pass?.[getPlayerId()]);
    return viewer ? (viewer.passTurnCancelSeats?.length ?? 0) > 0 : armed === 'turnBoundary' || armed === 'myNextTurn';
  });
  // Schema opportunities are not represented by flat legalActions. Until a
  // dedicated bound editor is ported, make that limitation visible too.
  let pendingSchema = $derived(!Object.hasOwn(coverage.entries, `WaitingFor.${gameState.waiting_for.type}`) || (!implementedSelection && !!$game.viewerInteraction?.canSubmit && ($game.viewerInteraction.opportunities.length === 0 || $game.viewerInteraction.opportunities.some(opportunity => opportunity.response.type === 'schema'))));
  let text = $derived.by(() => { language; return { pass: i18n.t('actionButton.pass', { ns: 'game' }), stop: i18n.t('actionButton.stopPassing', { ns: 'game' }), log: i18n.t('log.title', { ns: 'game' }), close: i18n.t('log.closeLog', { ns: 'game' }), pending: i18n.t('unhandledWaitingFor.title', { ns: 'game' }) }; });
  let opponent = $derived(gameState.players.find(player => player.id !== 0));
  let player = $derived(gameState.players.find(player => player.id === 0));
</script>
<div class="game-no-select flex h-[100dvh] w-full flex-col bg-gray-950 lg:flex-row" data-game-page data-turn={gameState.turn_number} data-snapshot={seq}>
  <section aria-label="Battlefield" data-game-board-column class="relative min-h-0 min-w-0 flex-1 overflow-hidden contain-paint">
    <div class="absolute left-2 top-2 z-40 flex gap-2"><button type="button" aria-label="Close session" title="Close session" onclick={onclose} class="grid h-9 w-9 place-items-center rounded-full border border-cyan-800 bg-slate-950 text-slate-300">×</button><button type="button" aria-label={logOpen ? text.close : text.log} onclick={() => logOpen = !logOpen} class="rounded-lg border border-white/15 bg-slate-950 px-2 text-xs text-slate-300">{text.log}</button></div>
    <div data-board-grid class="game-board-grid relative grid h-full min-w-0 grid-rows-[60px_minmax(0,1fr)_120px] sm:grid-rows-[80px_minmax(0,1fr)_150px]">
      <div class="relative z-20 flex min-w-0 justify-center overflow-visible" data-flex-zone="opp-row">
        {#if opponent}<div aria-label="Opponent hand" class="flex justify-center">{#each opponent.hand as id, index (id)}<div data-opponent-hand-card={id} class="h-16 w-11 rounded-lg border border-slate-700" style:margin-left={index ? '-17px' : undefined} style:visibility={$animation.flightVeiledObjectIds.has(id) ? 'hidden' : undefined}><CardBackFallback className="h-full w-full rounded-lg" /></div>{/each}</div><div data-player-zones={opponent.id} class="absolute right-2 top-1 flex gap-1">{#each ['exile', 'library', 'graveyard'] as zone}<ZonePile state={gameState} playerId={opponent.id} zone={zone as 'library' | 'graveyard' | 'exile'} {onview} />{/each}</div>{/if}
      </div>
      <div aria-label="Permanents" role="region" class="relative z-10 flex min-h-0 flex-col" data-flex-zone="battlefield">
        {#if opponent}<PlayerArea state={gameState} player={opponent} {oninspect} /><div class="absolute left-1/2 top-1 z-20 -translate-x-1/2"><PlayerHud state={gameState} player={opponent} {language} /></div>{/if}
        <div class="h-px shrink-0 bg-white/10"></div>
        {#if player}<PlayerArea state={gameState} {player} {oninspect} />{/if}
      </div>
      <div class="game-player-row relative z-20 self-end overflow-visible" data-flex-zone="player-row">
        {#if player}<PlayerHand state={gameState} ids={player.hand} {oninspect} actions={objectActions} onplay={onact} disabled={busy} /><div data-player-zones={player.id} class="game-player-piles absolute bottom-2 left-2 z-30 flex gap-1">{#each ['library', 'graveyard', 'exile'] as zone}<ZonePile state={gameState} playerId={player.id} zone={zone as 'library' | 'graveyard' | 'exile'} {onview} />{/each}</div>{/if}
      </div>
    </div>
    {#if player}<div data-player-bar-layout class="game-player-bar pointer-events-none absolute bottom-1 left-1/2 z-30 w-max max-w-[55%]"><div class="pointer-events-none"><PlayerHud state={gameState} {player} {language} /></div><div class="pointer-events-auto"><PriorityControls state={gameState} {language} /></div></div>{/if}
    <div data-flex-zone="actionRail" class="absolute bottom-3 right-2 z-30 flex w-[min(190px,32vw)] justify-end"><div aria-hidden="true"></div><ActionButton actions={railActions} {busy} passBusy={$dispatchBusy} {label} act={onact} {canPassTurn} {canStop} pending={pendingSchema} passTurn={() => { if (!isDispatchIdle()) { priorityTrace('user.pass-turn-blocked', { reason: 'dispatch-busy' }); return; } void dispatchPassTurn(); }} stopPassing={() => onact({ type: "CancelAutoPass" })} passText={text.pass} stopText={text.stop} pendingText={text.pending} /></div>
    <StackDisplay state={gameState} oninspect={(id) => inspectedStack = id} />
  </section>
  <StackTargetArcs stack={gameState.stack} details={gameState.derived?.stack_entry_details ?? {}} inspected={inspectedStack} />
  {#if logOpen}<aside aria-label="Game history" class="z-40 h-[35dvh] w-full shrink-0 overflow-y-auto border-t border-white/10 bg-slate-900 p-3 text-slate-200 lg:h-full lg:w-80 lg:border-l lg:border-t-0"><header class="mb-4 flex items-center justify-between"><h2 class="text-xs font-bold uppercase tracking-widest">{text.log}</h2><button type="button" aria-label={text.close} onclick={() => logOpen = false}>×</button></header><ol class="space-y-2 text-xs">{#each history as entry (entry.seq)}<li class="border-l-2 border-slate-700 px-2 py-1">{#each entry.segments as segment}{typeof segment.value === 'object' ? ('name' in segment.value ? segment.value.name : '') : segment.value}{/each}</li>{/each}</ol></aside>{/if}
</div>

<style>
  .game-player-bar { transform: translateX(-50%); }
  @media (width < 64rem) and (orientation: portrait) {
    .game-player-row :global([aria-label="Your hand"]) { transform: translateY(-54px); }
    .game-player-piles { bottom: 160px; }
    [data-player-bar-layout] { left: 8px; bottom: 4px; max-width: 46%; transform: none; }
  }
</style>
