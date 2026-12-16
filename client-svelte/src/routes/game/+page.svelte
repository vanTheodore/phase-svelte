<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { GameAction, GameObject, ObjectId } from '../../../../client/src/adapter/types';
  import { game, GameSession } from '../../lib/game/session';
  import CardImage from '../../lib/card/CardImage.svelte';
  import PlayerArea from '../../lib/board/PlayerArea.svelte';
  import PlayerHand from '../../lib/hand/PlayerHand.svelte';
  import ZoneViewer from '../../lib/zone/ZoneViewer.svelte';
  import ActionButton from '../../lib/board/ActionButton.svelte';
  import StackDisplay from '../../lib/stack/StackDisplay.svelte';

  let session: GameSession | undefined;
  let playerDeck = $state('60 Island');
  let opponentDeck = $state('60 Forest');
  let seed = $state(117);
  let busy = $state(false);
  let error = $state('');
  let started = $state(false);
  let inspectedId = $state<ObjectId | null>(null);
  let viewingZone = $state<{ zone: 'library' | 'graveyard' | 'exile'; player: number } | null>(null);

  // The original engine enumerates simultaneous mulligan choices for every
  // pending seat. The flat viewer result can consequently contain the exact
  // same payload more than once; this UI always submits for seat 0. Collapse
  // only byte-identical mulligan payloads, not distinct decisions or actions.
  let displayedActions = $derived.by(() => {
    const seen = new Set<string>();
    return $game.legalActions.filter(action => {
      if (action.type !== 'MulliganDecision') return true;
      const key = JSON.stringify(action);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });

  async function start() {
    if (busy || session) return;
    busy = true;
    error = '';
    try {
      const current = new GameSession(seed);
      session = current;
      await current.start(playerDeck, opponentDeck);
      if (session === current) started = true;
    } catch (cause) {
      session?.close();
      session = undefined;
      error = cause instanceof Error ? cause.message : String(cause);
    } finally { busy = false; }
  }
  async function act(action: GameAction) {
    if (!session || busy) return;
    busy = true;
    error = '';
    try { await session.act(action); }
    catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  function close() {
    session?.close();
    session = undefined;
    started = false;
    inspectedId = null;
    viewingZone = null;
  }
  function visibleName(object: GameObject | undefined): string {
    return object?.display_visible_to_viewer ? object.name : 'Hidden card';
  }
  function cardName(id: ObjectId): string {
    return visibleName($game.gameState?.objects[id]);
  }
  function actionLabel(action: GameAction): string {
    if (action.type === 'MulliganDecision') {
      const choice = action.data.choice;
      return choice.type === 'UseSerumPowder'
        ? `Mulligan: ${choice.type} (${cardName(choice.data.object_id)} #${choice.data.object_id})`
        : `Mulligan: ${choice.type}`;
    }
    if (action.type === 'PlayLand' || action.type === 'CastSpell') return `${action.type}: ${cardName(action.data.object_id)}`;
    if (action.type === 'ActivateAbility') return `ActivateAbility: ${cardName(action.data.source_id)} #${action.data.ability_index + 1}`;
    if (action.type === 'ChooseTarget') {
      const target = action.data.target;
      return target === null ? 'ChooseTarget: none' : 'Object' in target ? `ChooseTarget: ${cardName(target.Object)} #${target.Object}` : `ChooseTarget: Player ${target.Player + 1}`;
    }
    if (action.type === 'ChooseOption') return `ChooseOption: ${action.data.choice}`;
    if (action.type === 'ChooseBranch' || action.type === 'ChooseReplacement' || action.type === 'ChooseCastingVariant') return `${action.type}: ${action.data.index + 1}`;
    return 'data' in action ? `${action.type}: ${JSON.stringify(action.data)}` : action.type;
  }
  onDestroy(close);
</script>

<svelte:head><title>Game · Phase</title></svelte:head>
<section aria-label="Game setup" class="space-y-5">
  <a href="/foundation" class="text-sm text-slate-400">Foundation status</a>
  <p class="text-xs uppercase tracking-widest text-amber-200">First contact · experimental</p>
  <h1 class="text-3xl font-semibold">Play Phase</h1>
  {#if !started}
    <p class="text-stone-300">A local game using the original Phase engine and AI. An original card-data.json must be installed in client/public.</p>
    <div class="grid gap-4 sm:grid-cols-2">
      <label class="grid gap-2">Your deck<textarea class="rounded border border-stone-600 bg-stone-900 p-3" rows="5" bind:value={playerDeck} disabled={busy}></textarea></label>
      <label class="grid gap-2">Opponent deck<textarea class="rounded border border-stone-600 bg-stone-900 p-3" rows="5" bind:value={opponentDeck} disabled={busy}></textarea></label>
    </div>
    <label class="flex items-center gap-3">Game seed <input class="w-32 rounded border border-stone-600 bg-stone-900 p-2" type="number" min="0" step="1" bind:value={seed} disabled={busy} /></label>
    <button class="rounded bg-amber-200 px-4 py-2 font-semibold text-stone-950 disabled:opacity-50" onclick={start} disabled={busy}>{busy ? 'Starting…' : 'Start game'}</button>
  {:else}
    <button class="rounded border border-stone-500 px-4 py-2" onclick={close}>Close session</button>
  {/if}
  {#if error}<p role="alert" class="rounded border border-red-500 p-3 text-red-200">{error}</p>{/if}
</section>

{#if started && $game.gameState}
  {@const state = $game.gameState}
  <section aria-label="Battlefield" class="mt-8 space-y-6">
    <div class="flex flex-wrap justify-between gap-3 border-y border-stone-700 py-4">
      <span>Turn {state.turn_number} · {state.phase}</span>
      <span>Priority: Player {state.priority_player + 1}</span>
      <span>Snapshot {$game.lastCommittedSeq}</span>
    </div>
    <div aria-label="Permanents" role="region" class="flex min-h-[360px] flex-col gap-2">
      {#each [...state.players].reverse() as player (player.id)}<PlayerArea {state} {player} oninspect={(card) => inspectedId = card.id} onview={(zone, seat) => viewingZone = { zone, player: seat }} />{/each}
    </div>
    <PlayerHand {state} ids={state.players[0]?.hand ?? []} oninspect={(card) => inspectedId = card.id} />
    {#if viewingZone}<ZoneViewer {state} zone={viewingZone.zone} playerId={viewingZone.player} onclose={() => viewingZone = null} oninspect={(card) => { viewingZone = null; inspectedId = card.id; }} />{/if}
    {#if inspectedId !== null && state.objects[inspectedId]}
      {@const inspected = state.objects[inspectedId]}
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" role="presentation" onclick={() => inspectedId = null}>
        <div role="dialog" tabindex="-1" aria-modal="true" aria-label="Card inspection" class="max-h-full overflow-auto rounded-lg bg-slate-950 p-4" onclick={(event) => event.stopPropagation()} onkeydown={(event) => { if (event.key === 'Escape') inspectedId = null; }}>
          <button type="button" class="mb-2 block rounded border border-slate-500 px-3 py-1" onclick={() => inspectedId = null}>Close</button>
          <CardImage object={inspected} className="h-auto w-64 max-w-full rounded-lg" />
          {#if ($game.legalActionsByObject[String(inspected.id)] ?? []).length}
            <div class="mt-3 flex flex-col gap-2" aria-label="Card actions">{#each $game.legalActionsByObject[String(inspected.id)] as action, index (index)}
              <button type="button" class="rounded border border-amber-500/60 px-3 py-2 text-left disabled:opacity-50" disabled={busy} onclick={() => { const { interactionActionId: _id, ...offered } = action; inspectedId = null; void act(offered as GameAction); }}>{actionLabel(action)}</button>
            {/each}</div>
          {/if}
        </div>
      </div>
    {/if}
    <div class="grid gap-3 md:grid-cols-[1fr_20rem] items-start"><ActionButton actions={displayedActions} {busy} label={actionLabel} {act} /><StackDisplay {state} /></div>
    <section aria-label="Game history">
      <h2 class="mb-3 text-xl font-semibold">Game history</h2>
      <ol class="space-y-1 text-sm text-stone-300">{#each $game.logHistory.slice(-12) as entry (entry.seq)}<li>{#each entry.segments as segment}{typeof segment.value === 'object' ? ('name' in segment.value ? segment.value.name : '') : segment.value}{/each}</li>{/each}</ol>
    </section>
  </section>
{/if}
