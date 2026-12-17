<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { audioManager } from '../../../../client/src/audio/AudioManager';
  import type { GameAction, GameObject, ObjectId } from '../../../../client/src/adapter/types';
  import { game, GameSession } from '../../lib/game/session';
  import CardImage from '../../lib/card/CardImage.svelte';
  import RichLabel from '../../lib/mana/RichLabel.svelte';
  import { abilityChoiceLabel } from '../../../../client/src/viewmodel/costLabel';
  import GameBoard from '../../lib/board/GameBoard.svelte';
  import { visibleMulliganActions } from '../../lib/board/mulliganActions';
  import i18n from '../../../../client/src/i18n/core';
  import { focusDialog } from '../../lib/dialog/focusDialog';
  import ZoneViewer from '../../lib/zone/ZoneViewer.svelte';
  import DiscardChoice from '../../lib/choice/DiscardChoice.svelte';
  import MulliganBottom from '../../lib/choice/MulliganBottom.svelte';
  import ChooseX from '../../lib/choice/ChooseX.svelte';
  import { chooseXOffer, chooseXSubmission, type ChooseXOffer } from '../../lib/choice/chooseX';
  import { mulliganBottomOffer, mulliganBottomSubmission } from '../../lib/choice/mulliganBottom';
  import type { ExactCardSelectionOffer } from '../../../../client/src/viewmodel/discardSelection';
  import AttackChoice from '../../lib/choice/AttackChoice.svelte';
  import BlockChoice from '../../lib/choice/BlockChoice.svelte';
  import TargetChoice from '../../lib/choice/TargetChoice.svelte';
  import ManaPayment from '../../lib/choice/ManaPayment.svelte';
  import ScryChoice from '../../lib/choice/ScryChoice.svelte';
  import { scryOffer, scrySubmission, type ScryOffer } from '../../../../client/src/viewmodel/scrySelection';
  import { manaPaymentOffer, manaPaymentSubmission, type ManaPaymentOffer } from '../../../../client/src/viewmodel/manaPaymentSelection';
  import { preferencesStore, type SpellPaymentMode } from '../../../../client/src/stores/preferencesStoreCore';
  import { toReadable } from '../../lib/zustand-readable';
  import { targetSelectionOffer, targetSelectionSubmission, type TargetSelectionOffer } from '../../../../client/src/viewmodel/targetSelection';
  import { blockSelectionOffer, blockSelectionSubmission, type BlockSelectionOffer } from '../../../../client/src/viewmodel/blockSelection';
  import { canSubmitBlockDraft, type BlockOffer } from '../../../../client/src/game/choiceDraftCore';
  import type { BlockerAssignments } from '../../../../client/src/stores/uiStoreCore';
  import { attackSelectionOffer, attackSelectionSubmission, type AttackSelectionOffer } from '../../../../client/src/viewmodel/attackSelection';
  import type { InteractionRelation } from '../../../../client/src/adapter/generated/interaction';
  import { discardSelectionOffer, discardSelectionSubmission, type DiscardSelectionOffer } from '../../../../client/src/viewmodel/discardSelection';
  import type { InteractionChoiceId } from '../../../../client/src/adapter/generated/interaction';
  import { dispatchInteraction } from '../../../../client/src/game/dispatch';
  import { getCanActForWaitingState, getPlayerId } from '../../../../client/src/hooks/playerIdCore';
  import { useGameStore } from '../../../../client/src/stores/gameStoreCore';
  const preferences = toReadable(preferencesStore);
  let language = $state(i18n.language);
  $effect(() => { const changed = (value: string) => { language = value; }; i18n.on('languageChanged', changed); return () => { i18n.off('languageChanged', changed); }; });
  function t(key: string) { language; return i18n.t(key, { ns: 'game' }); }

  import { ACTIVE_DECK_KEY, captureSavedDeck, listSavedDeckNames, loadSavedDeck } from '../../../../client/src/constants/storage';
  import { FORMAT_REGISTRY } from '../../../../client/src/data/formatRegistry';
  import { AI_DIFFICULTIES, type SelectableAiDifficulty } from '../../../../client/src/constants/ai';
  import { evaluateDeckCompatibility } from '../../../../client/src/services/deckCompatibility';
  import { detectAndParseDeck } from '../../../../client/src/services/deckParser';
  // This path currently supports only two-player constructed formats; other setup families stay explicit.
  const constructedFormats = FORMAT_REGISTRY.filter(m => m.group === 'Constructed' && m.default_config.min_players <= 2 && m.default_config.max_players >= 2 && !m.default_config.command_zone && !m.default_config.supplies_fixed_deck);
  let chosenFormat = $state('Standard');
  let difficulty = $state<SelectableAiDifficulty>('Medium');
  let firstPlayer = $state<'random' | 'play' | 'draw'>('random');
  function chooseSavedDeck(name: string) {
    selectedDeck = name;
    if (!name) return;
    const snapshot = captureSavedDeck(name);
    try {
      const raw = snapshot.raw ? JSON.parse(snapshot.raw) as { format?: unknown } : {};
      const parsed = loadSavedDeck(name);
      chosenFormat = typeof raw.format === 'string' ? raw.format : parsed?.commander?.length ? 'Commander' : 'Standard';
    } catch { chosenFormat = ''; }
  }
  onMount(() => {
    savedDeckNames = listSavedDeckNames();
    const active = localStorage.getItem(ACTIVE_DECK_KEY);
    if (active && savedDeckNames.includes(active)) chooseSavedDeck(active);
  });

  let startGeneration = 0;
  let session: GameSession | undefined;
  let playerDeck = $state('60 Island');
  let savedDeckNames = $state<string[]>([]);
  let selectedDeck = $state('');
  let opponentDeck = $state('60 Forest');
  let seed = $state(117);
  let busy = $state(false);
  let error = $state('');
  let started = $state(false);
  $effect(() => {
    audioManager.setContext(started ? 'battlefield' : 'menu');
  });
  $effect(() => {
    if (!started || !$game.gameState) return;
    const { mid, late } = audioManager.getPhaseBreakpoints();
    const turn = $game.gameState.turn_number;
    audioManager.setBattlefieldPhase(turn >= late ? 'late' : turn >= mid ? 'mid' : 'early');
  });
  let inspectedId = $state<ObjectId | null>(null);
  let reviewingGame = $state(false);
  let viewingZone = $state<{ zone: 'library' | 'graveyard' | 'exile'; player: number } | null>(null);

  function liveChooseX() {
    const current = useGameStore.getState();
    return chooseXOffer(current.waitingFor, current.viewerInteraction, current.gameState, getPlayerId(), current.gameSessionGeneration, current.engineCommitEpoch, current.legalActions.some(action => action.type === 'CancelCast'));
  }
  let xOffer = $derived.by(() => { $game; return getCanActForWaitingState() ? liveChooseX() : null; });

  let bottomOffer = $derived.by(() => {
    const current = $game;
    return getCanActForWaitingState() ? mulliganBottomOffer(current.waitingFor, current.viewerInteraction, current.gameState, getPlayerId(), current.gameSessionGeneration, current.engineCommitEpoch) : null;
  });

  let discardOffer = $derived(discardSelectionOffer($game.waitingFor, $game.viewerInteraction, $game.gameState, $game.gameSessionGeneration, $game.engineCommitEpoch));

  let attackOffer = $derived.by(() => {
    const current = $game;
    return getCanActForWaitingState() ? attackSelectionOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch) : null;
  });

  let blockOffer = $derived.by(() => {
    const current = $game;
    return getCanActForWaitingState() ? blockSelectionOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch) : null;
  });

  let targetOffer = $derived.by(() => {
    const current = $game;
    return getCanActForWaitingState() ? targetSelectionOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch, current.legalActions.some(action => action.type === 'CancelCast')) : null;
  });

  let manaOffer = $derived.by(() => {
    const current = $game;
    return getCanActForWaitingState() ? manaPaymentOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch) : null;
  });

  let scry = $derived.by(() => {
    const current = $game;
    return getCanActForWaitingState() ? scryOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch) : null;
  });

  // The original engine enumerates simultaneous mulligan choices for every
  // pending seat. The flat viewer result can consequently contain the exact
  // same payload more than once; this UI always submits for seat 0. Collapse
  // only byte-identical mulligan payloads, not distinct decisions or actions.
  let displayedActions = $derived.by(() => {
    const seen = new Set<string>();
    return visibleMulliganActions($game.legalActions, $game.waitingFor, $game.viewerInteraction, getPlayerId()).filter(action => {
      if (action.type === 'SelectCards' && (bottomOffer || discardOffer || scry || (targetOffer && $game.waitingFor?.type === 'MultiTargetSelection'))) return false;
      if (targetOffer && (action.type === 'ChooseTarget' || action.type === 'CancelCast')) return false;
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
    const generation = ++startGeneration;
    try {
      const snapshot = selectedDeck ? captureSavedDeck(selectedDeck) : null;
      const saved = selectedDeck ? loadSavedDeck(selectedDeck) : null;
      if (selectedDeck && (!saved || !snapshot?.raw)) throw new Error('The selected saved deck no longer exists.');
      const selected = saved ? constructedFormats.find(m => m.format === chosenFormat) : undefined;
      if (saved && !selected) throw new Error('This saved format is not yet supported by this setup. Select a supported format or return to the builder.');
      if (saved && selected) {
        const opponent = detectAndParseDeck(opponentDeck);
        const [humanCheck, opponentCheck] = await Promise.all([
          evaluateDeckCompatibility(saved, { selectedFormat: selected.format, selectedMatchType: 'Bo1', playerCount: 2 }),
          evaluateDeckCompatibility(opponent, { selectedFormat: selected.format, selectedMatchType: 'Bo1', playerCount: 2 }),
        ]);
        if (generation !== startGeneration) return;
        for (const [label, verdict] of [['Your deck', humanCheck], ['Opponent deck', opponentCheck]] as const) {
          if (verdict.selected_format_compatible !== true) throw new Error(`${label}: ${verdict.selected_format_reasons.join('; ') || 'compatibility is unavailable for this format.'}`);
        }
        if (captureSavedDeck(selectedDeck).raw !== snapshot!.raw) throw new Error('The saved deck changed during validation. Review it and try again.');
      }
      const current = new GameSession(seed);
      session = current;
      await current.start(saved ?? playerDeck, opponentDeck, selected ? { format: selected.default_config, difficulty, loopDetection: preferencesStore.getState().lastLoopDetection, firstPlayer: firstPlayer === 'play' ? 0 : firstPlayer === 'draw' ? 1 : undefined } : undefined);
      if (session === current) started = true;
    } catch (cause) {
      if (generation !== startGeneration) return;
      session?.close();
      session = undefined;
      error = cause instanceof Error ? cause.message : String(cause);
    } finally { if (generation === startGeneration) busy = false; }
  }
  async function act(action: GameAction) {
    if (!session || busy) return;
    busy = true;
    error = '';
    try { await session.act(action); }
    catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  async function confirmDiscard(offer: DiscardSelectionOffer, selected: InteractionChoiceId[]) {
    if (!session || busy) return;
    const current = useGameStore.getState();
    const live = discardSelectionOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch);
    const submission = discardSelectionSubmission(offer, selected);
    if (!live || live.key !== offer.key || !submission || !getCanActForWaitingState()) {
      error = 'This decision is no longer available.';
      return;
    }
    busy = true;
    error = '';
    try {
      const result = await dispatchInteraction(submission, getPlayerId());
      if (result.status !== 'applied') error = 'This decision is no longer available.';
    } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  async function confirmX(offer: ChooseXOffer, value: number) {
    if (!session || busy) return;
    const live = liveChooseX();
    const submission = chooseXSubmission(offer, value);
    if (!live || live.key !== offer.key || !submission || !getCanActForWaitingState()) { error = 'This decision is no longer available.'; return; }
    busy = true; error = '';
    try {
      const result = await dispatchInteraction(submission, getPlayerId());
      if (result.status !== 'applied') error = 'This decision was not accepted.';
    } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  async function cancelX(offer: ChooseXOffer) {
    if (!session || busy) return;
    const live = liveChooseX();
    if (!live || live.key !== offer.key || !live.canCancel || !getCanActForWaitingState()) { error = 'This decision is no longer available.'; return; }
    await act({ type: 'CancelCast' });
  }
  async function confirmBottom(offer: ExactCardSelectionOffer, selected: InteractionChoiceId[]) {
    if (!session || busy) return;
    const current = useGameStore.getState();
    const live = mulliganBottomOffer(current.waitingFor, current.viewerInteraction, current.gameState, getPlayerId(), current.gameSessionGeneration, current.engineCommitEpoch);
    const submission = mulliganBottomSubmission(offer, selected);
    if (!live || live.key !== offer.key || !submission || !getCanActForWaitingState()) { error = 'This decision is no longer available.'; return; }
    busy = true; error = '';
    try {
      const result = await dispatchInteraction(submission, getPlayerId());
      if (result.status !== 'applied') error = 'This decision was not accepted.';
    } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  async function confirmAttack(offer: AttackSelectionOffer, relations: InteractionRelation[]) {
    if (!session || busy) return;
    const current = useGameStore.getState();
    const live = attackSelectionOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch);
    const submission = attackSelectionSubmission(offer, relations);
    if (!live || live.key !== offer.key || !submission || !getCanActForWaitingState()) { error = 'This decision is no longer available.'; return; }
    busy = true; error = '';
    try {
      const result = await dispatchInteraction(submission, getPlayerId());
      if (result.status !== 'applied') error = 'This decision was not accepted.';
    } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  async function confirmBlock(offer: BlockSelectionOffer, draft: BlockOffer, assignments: BlockerAssignments) {
    if (!session || busy) return;
    const current = useGameStore.getState();
    const live = blockSelectionOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch);
    const submission = blockSelectionSubmission(offer, assignments);
    if (!live || live.key !== offer.key || !submission || !canSubmitBlockDraft(draft, assignments)) { error = 'This decision is no longer available.'; return; }
    busy = true; error = '';
    try {
      const result = await dispatchInteraction(submission, getPlayerId());
      if (result.status !== 'applied') error = 'This decision was not accepted.';
    } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  async function confirmScry(offer: ScryOffer, kept: InteractionChoiceId[]) {
    if (!session || busy) return;
    const current = useGameStore.getState();
    const live = scryOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch);
    const submission = scrySubmission(offer, kept);
    if (!live || live.key !== offer.key || !submission || !getCanActForWaitingState()) { error = 'This decision is no longer available.'; return; }
    busy = true; error = '';
    try {
      const result = await dispatchInteraction(submission, getPlayerId());
      if (result.status !== 'applied') error = 'This decision was not accepted.';
    } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  async function chooseMana(offer: ManaPaymentOffer, id: InteractionChoiceId) {
    if (!session || busy) return;
    const current = useGameStore.getState();
    const live = manaPaymentOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch);
    const submission = manaPaymentSubmission(offer, id);
    if (!live || live.key !== offer.key || !submission || !getCanActForWaitingState()) { error = 'This decision is no longer available.'; return; }
    busy = true; error = '';
    try {
      const result = await dispatchInteraction(submission, getPlayerId());
      if (result.status !== 'applied') error = 'This decision was not accepted.';
    } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  function liveTargetOffer() {
    const current = useGameStore.getState();
    return targetSelectionOffer(current.waitingFor, current.viewerInteraction, current.gameState, current.gameSessionGeneration, current.engineCommitEpoch, current.legalActions.some(action => action.type === 'CancelCast'));
  }
  async function confirmTarget(offer: TargetSelectionOffer, selected: InteractionChoiceId[]) {
    if (!session || busy) return;
    const live = liveTargetOffer();
    const submission = targetSelectionSubmission(offer, selected);
    if (!live || live.key !== offer.key || !submission || !getCanActForWaitingState()) { error = 'This decision is no longer available.'; return; }
    busy = true; error = '';
    try {
      const result = await dispatchInteraction(submission, getPlayerId());
      if (result.status !== 'applied') error = 'This decision was not accepted.';
    } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
    finally { busy = false; }
  }
  async function cancelTarget(offer: TargetSelectionOffer) {
    if (!session || busy) return;
    const live = liveTargetOffer();
    if (!live || live.key !== offer.key || !live.canCancel || !getCanActForWaitingState()) { error = 'This decision is no longer available.'; return; }
    await act({ type: 'CancelCast' });
  }
  function close() {
    startGeneration++;
    busy = false;
    session?.close();
    session = undefined;
    started = false;
    inspectedId = null;
    viewingZone = null;
    reviewingGame = false;
  }
  function visibleName(object: GameObject | undefined): string {
    return object?.display_visible_to_viewer ? object.name : 'Hidden card';
  }
  function cardName(id: ObjectId): string {
    return visibleName($game.gameState?.objects[id]);
  }
  function actionLabel(action: GameAction, _index: number): string | null {
    if (action.type === 'MulliganDecision') {
      const choice = action.data.choice;
      if (choice.type === 'Keep') return t('gamePage.mulligan.keepHand');
      if (choice.type === 'Mulligan') return t('gamePage.mulligan.mulligan');
      if (choice.type === 'UseSerumPowder') return `${cardName(choice.data.object_id)} #${choice.data.object_id}`;
    }
    if (action.type === 'PassPriority') {
      const destination = $game.gameState?.derived?.pass_destination;
      return destination?.type === 'Step' ? t(`phaseName.${destination.data}`) : destination?.type === 'NextTurn' ? t('advance.toNextTurn') : t('advance.passPriority');
    }
    if (action.type === 'PlayLand' || action.type === 'CastSpell') return cardName(action.data.object_id);
    if (action.type === 'ActivateAbility') {
      const object = $game.gameState?.objects[action.data.source_id];
      if (!object?.display_visible_to_viewer) return `${cardName(action.data.source_id)} #${action.data.ability_index + 1}`;
      const { label, description } = abilityChoiceLabel(action, object, $game.gameState?.objects);
      return `${object.name}: ${label}${description ? ` — ${description}` : ''}`;
    }
    // These decisions need their original context, choice bindings and
    // confirmation UI. Never present their internal payload as a playable UI.
    return null;
  }
  onDestroy(close);
</script>

<svelte:head><title>Game · Phase</title></svelte:head>
{#if !started}
<section aria-label="Game setup" class="mx-auto max-w-3xl space-y-5 px-6 py-10">
  <a href="/foundation" class="text-sm text-slate-400">Foundation status</a>
  <p class="text-xs uppercase tracking-widest text-amber-200">First contact · experimental</p>
  <h1 class="text-3xl font-semibold">Play Phase</h1>
  {#if !started}
    <p class="text-stone-300">A local game using the original Phase engine and AI. An original card-data.json must be installed in client/public.</p>
    <div class="grid gap-4 sm:grid-cols-2">
      <label class="grid gap-2">Saved deck<select class="rounded border border-stone-600 bg-stone-900 p-3" value={selectedDeck} onchange={(event) => chooseSavedDeck(event.currentTarget.value)} disabled={busy}><option value="">Pasted list</option>{#each savedDeckNames as savedName}<option value={savedName}>{savedName}</option>{/each}</select></label>
      {#if selectedDeck}<label class="grid gap-2">Format<select aria-label="Game format" bind:value={chosenFormat} disabled={busy} class="rounded border border-stone-600 bg-stone-900 p-3">{#if !constructedFormats.some(m => m.format === chosenFormat)}<option value={chosenFormat}>Unsupported saved format: {chosenFormat || 'unknown'}</option>{/if}{#each constructedFormats as item}<option value={item.format}>{item.label}</option>{/each}</select></label><label class="grid gap-2">AI difficulty<select bind:value={difficulty} disabled={busy} class="rounded border border-stone-600 bg-stone-900 p-3">{#each AI_DIFFICULTIES as level}<option value={level.id}>{level.id}</option>{/each}</select></label><label class="grid gap-2">First player<select bind:value={firstPlayer} disabled={busy} class="rounded border border-stone-600 bg-stone-900 p-3"><option value="random">Random</option><option value="play">You play first</option><option value="draw">Opponent plays first</option></select></label><label class="grid gap-2">Loop detection<select aria-label="Loop detection" value={$preferences.lastLoopDetection.type} disabled={busy} onchange={(event) => preferencesStore.getState().setLastLoopDetection(event.currentTarget.value === 'Interactive' ? { type: 'Interactive' } : { type: 'Off' })} class="rounded border border-stone-600 bg-stone-900 p-3"><option value="Off">Off</option><option value="Interactive">Interactive</option></select></label><p class="text-sm text-amber-200">Two-player constructed, best-of-one only. Both lists are checked by the engine before starting; other setup families are not yet available here.</p>{:else}<p class="text-sm text-amber-200">Legacy sandbox: pasted lists start without format or legality validation.</p><label class="grid gap-2">Your deck<textarea class="rounded border border-stone-600 bg-stone-900 p-3" rows="5" bind:value={playerDeck} disabled={busy}></textarea></label>{/if}
      <label class="grid gap-2">Opponent deck<textarea class="rounded border border-stone-600 bg-stone-900 p-3" rows="5" bind:value={opponentDeck} disabled={busy}></textarea></label>
    </div>
    <label class="flex items-center gap-3">Mana payment <select aria-label="Mana payment" class="rounded border border-stone-600 bg-stone-900 p-2" value={$preferences.spellPaymentMode} disabled={busy} onchange={(event) => preferencesStore.getState().setSpellPaymentMode(event.currentTarget.value as SpellPaymentMode)}><option value="auto">Automatic</option><option value="autoExceptSacrificialMana">Automatic except sacrificial sources</option><option value="manual">Manual</option></select></label>
    <label class="flex items-center gap-3">Game seed <input class="w-32 rounded border border-stone-600 bg-stone-900 p-2" type="number" min="0" step="1" bind:value={seed} disabled={busy} /></label>
    <button class="rounded bg-amber-200 px-4 py-2 font-semibold text-stone-950 disabled:opacity-50" onclick={start} disabled={busy}>{busy ? 'Starting…' : 'Start game'}</button>
  {:else}
    <button class="rounded border border-stone-500 px-4 py-2" onclick={close}>Close session</button>
  {/if}
  {#if error}<p role="alert" class="rounded border border-red-500 p-3 text-red-200">{error}</p>{/if}
</section>
{/if}

{#if started && $game.gameState}
  {@const state = $game.gameState}
  <GameBoard {state} seq={$game.lastCommittedSeq} actions={displayedActions} objectActions={$game.legalActionsByObject} history={$game.logHistory} {busy} {language} implementedSelection={!!xOffer || !!bottomOffer || !!discardOffer || !!attackOffer || !!blockOffer || !!targetOffer || !!manaOffer || !!scry} oninspect={(card) => inspectedId = card.id} onview={(zone, seat) => viewingZone = { zone, player: seat }} onact={(action) => void act(action)} onclose={close} label={actionLabel} />
  {#if xOffer}
    {#key xOffer.key}<ChooseX offer={xOffer} {busy} {language} onconfirm={(offer, value) => void confirmX(offer, value)} oncancel={(offer) => void cancelX(offer)} />{/key}
  {/if}
  {#if bottomOffer}
    {#key bottomOffer.key}<MulliganBottom offer={bottomOffer} {state} {busy} onconfirm={(offer, ids) => void confirmBottom(offer, ids)} />{/key}
  {/if}
  {#if scry}
    {#key scry.key}<ScryChoice offer={scry} {state} {busy} {language} onconfirm={(offer, kept) => void confirmScry(offer, kept)} />{/key}
  {/if}
  {#if manaOffer}
    {#key manaOffer.key}<ManaPayment offer={manaOffer} {busy} onchoose={(offer, id) => void chooseMana(offer, id)} />{/key}
  {/if}
  {#if targetOffer}
    {#key targetOffer.key}<TargetChoice offer={targetOffer} {busy} onconfirm={(offer, ids) => void confirmTarget(offer, ids)} oncancel={(offer) => void cancelTarget(offer)} />{/key}
  {/if}
  {#if blockOffer}
    {#key blockOffer.key}<BlockChoice offer={blockOffer} {busy} onconfirm={(offer, draft, assignments) => void confirmBlock(offer, draft, assignments)} />{/key}
  {/if}
  {#if attackOffer}
    {#key attackOffer.key}<AttackChoice offer={attackOffer} {busy} onconfirm={(offer, relations) => void confirmAttack(offer, relations)} />{/key}
  {/if}
  {#if discardOffer}
    {#key discardOffer.key}<DiscardChoice offer={discardOffer} {state} {busy} {language} onconfirm={(offer, ids) => void confirmDiscard(offer, ids)} />{/key}
  {/if}
  {#if state.waiting_for.type === 'GameOver' && !reviewingGame}
    <div role="presentation" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-5">
      <div use:focusDialog role="dialog" tabindex="-1" aria-modal="true" aria-label={t('gamePage.gameOver.complete')} class="rounded-xl border border-cyan-700 bg-slate-950 p-8 text-center text-white shadow-2xl">
        <h2 class="text-3xl font-bold">{t(state.waiting_for.data.winner === null ? 'gamePage.gameOver.draw' : state.waiting_for.data.winner === 0 ? 'gamePage.gameOver.victory' : 'gamePage.gameOver.defeat')}</h2>
        <button type="button" class="mt-6 rounded border border-slate-500 px-4 py-2" onclick={() => reviewingGame = true}>{t('gamePage.gameOver.viewBoard')}</button>
        <button type="button" class="mt-6 rounded border border-slate-500 px-4 py-2" onclick={close}>Close session</button>
      </div>
    </div>
  {/if}
  {#if error}<p role="alert" class="fixed left-1/2 top-4 z-[60] -translate-x-1/2 rounded border border-red-500 bg-slate-950 p-3 text-red-200">{error}</p>{/if}
    {#if viewingZone}<ZoneViewer {state} zone={viewingZone.zone} playerId={viewingZone.player} onclose={() => viewingZone = null} oninspect={(card) => { viewingZone = null; inspectedId = card.id; }} />{/if}
    {#if inspectedId !== null && state.objects[inspectedId]}
      {@const inspected = state.objects[inspectedId]}
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" role="presentation" onclick={() => inspectedId = null}>
        <div use:focusDialog role="dialog" tabindex="-1" aria-modal="true" aria-label="Card inspection" class="max-h-full overflow-auto rounded-lg bg-slate-950 p-4" onclick={(event) => event.stopPropagation()} onkeydown={(event) => { if (event.key === 'Escape') inspectedId = null; }}>
          <button type="button" class="mb-2 block rounded border border-slate-500 px-3 py-1" onclick={() => inspectedId = null}>Close</button>
          <CardImage object={inspected} className="h-auto w-64 max-w-full rounded-lg" />
          {#if ($game.legalActionsByObject[String(inspected.id)] ?? []).length}
            <div class="mt-3 flex flex-col gap-2" aria-label="Card actions">{#each $game.legalActionsByObject[String(inspected.id)].filter((action, index) => actionLabel(action, index) !== null) as action, index (index)}
              <button type="button" data-action-type={action.type} class="rounded border border-amber-500/60 px-3 py-2 text-left disabled:opacity-50" disabled={busy} onclick={() => { const { interactionActionId: _id, ...offered } = action; inspectedId = null; void act(offered as GameAction); }}><RichLabel text={actionLabel(action, index) ?? ''} /></button>
            {/each}</div>
          {/if}
        </div>
      </div>
    {/if}
{/if}
