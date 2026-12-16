<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { GameAction, GameObject, ObjectId } from '../../../../client/src/adapter/types';
  import { game, GameSession } from '../../lib/game/session';
  import CardImage from '../../lib/card/CardImage.svelte';
  import PermanentCard from '../../lib/board/PermanentCard.svelte';

  let session: GameSession | undefined;
  let playerDeck = $state('60 Island');
  let opponentDeck = $state('60 Forest');
  let seed = $state(117);
  let busy = $state(false);
  let error = $state('');
  let started = $state(false);
  let inspectedId = $state<ObjectId | null>(null);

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
    return action.type;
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
    <div class="grid gap-3 sm:grid-cols-2">
      {#each state.players as player (player.id)}
        <section aria-label={player.id === 0 ? 'You' : `Opponent ${player.id}`} class="rounded border border-stone-700 p-4">
          <h2 class="font-semibold">{player.id === 0 ? 'You' : `Opponent ${player.id}`}</h2>
          <p>Life: {player.has_no_life_total ? '—' : player.life}</p>
          <p class="text-sm text-stone-400">Library {player.library.length} · Hand {player.hand.length} · Graveyard {player.graveyard.length}</p>
        </section>
      {/each}
    </div>
    <section aria-label="Permanents">
      <h2 class="mb-3 text-xl font-semibold">Battlefield</h2>
      {#if state.battlefield.length === 0}<p class="text-stone-400">No permanents.</p>{/if}
      <ul class="flex flex-wrap gap-2">{#each state.battlefield as id (id)}
        {@const object = state.objects[id]}
        {#if object}<li class="relative p-4"><PermanentCard {object} counterDisplay={state.derived?.counter_display?.[String(id)]} keywordBadges={state.derived?.battlefield_keyword_badges?.[String(id)]} oninspect={(card) => inspectedId = card.id} /></li>{/if}
      {/each}</ul>
    </section>
    <section aria-label="Your hand">
      <h2 class="mb-3 text-xl font-semibold">Your hand</h2>
      <ul class="flex flex-wrap gap-2">{#each state.players[0]?.hand ?? [] as id (id)}
        {@const object = state.objects[id]}
        {#if object}<li><button type="button" aria-label={`Inspect ${cardName(id)}`} onclick={() => inspectedId = id} class="rounded-lg focus-visible:outline-2 focus-visible:outline-cyan-300"><CardImage {object} className="h-36 w-24 rounded-lg border border-slate-600" /></button></li>{/if}
      {/each}</ul>
    </section>
    {#if inspectedId !== null && state.objects[inspectedId]}
      {@const inspected = state.objects[inspectedId]}
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" role="presentation" onclick={() => inspectedId = null}>
        <div role="dialog" tabindex="-1" aria-modal="true" aria-label="Card inspection" class="max-h-full overflow-auto rounded-lg bg-slate-950 p-4" onclick={(event) => event.stopPropagation()} onkeydown={(event) => { if (event.key === 'Escape') inspectedId = null; }}>
          <button type="button" class="mb-2 block rounded border border-slate-500 px-3 py-1" onclick={() => inspectedId = null}>Close</button>
          <CardImage object={inspected} className="h-auto w-64 max-w-full rounded-lg" />
        </div>
      </div>
    {/if}
    <section aria-label="Available actions">
      <h2 class="mb-3 text-xl font-semibold">Legal actions</h2>
      {#if !$game.legalActions.length}<p class="text-stone-400">Waiting for the engine or opponent.</p>{/if}
      <div class="flex flex-wrap gap-2">{#each displayedActions as action, index (`${index}-${action.type}`)}<button class="rounded border border-amber-600 px-3 py-2 disabled:opacity-50" disabled={busy} onclick={() => act(action)}>{actionLabel(action)}</button>{/each}</div>
    </section>
    <section aria-label="Game history">
      <h2 class="mb-3 text-xl font-semibold">Game history</h2>
      <ol class="space-y-1 text-sm text-stone-300">{#each $game.logHistory.slice(-12) as entry (entry.seq)}<li>{#each entry.segments as segment}{typeof segment.value === 'object' ? ('name' in segment.value ? segment.value.name : '') : segment.value}{/each}</li>{/each}</ol>
    </section>
  </section>
{/if}
