<script lang="ts">
  import { onMount } from 'svelte';
  import type { BlockSelectionOffer } from '../../../../client/src/viewmodel/blockSelection';
  import { blockOfferKey, canSubmitBlockDraft, canToggleBlock, toggleBlock, type BlockOffer } from '../../../../client/src/game/choiceDraftCore';
  import { getCanActForWaitingState } from '../../../../client/src/hooks/playerIdCore';
  import { useGameStore } from '../../../../client/src/stores/gameStoreCore';
  import { useUiStore, type BlockerAssignments } from '../../../../client/src/stores/uiStoreCore';
  import { toReadable } from '../zustand-readable';
  import ChoiceOverlay from './ChoiceOverlay.svelte';
  let { offer, busy, onconfirm }: { offer: BlockSelectionOffer; busy: boolean; onconfirm: (offer: BlockSelectionOffer, draft: BlockOffer, assignments: BlockerAssignments) => void } = $props();
  const ui = toReadable(useUiStore);
  let draft = $state.raw<BlockOffer | null>(null);
  onMount(() => {
    const game = useGameStore.getState();
    if (game.waitingFor?.type !== 'DeclareBlockers' || !getCanActForWaitingState() || game.pendingUndoId !== null) return;
    // Identical binding to React's useBindBlockOffer, preserving the original
    // core's live-offer, capacity and stale checks.
    const bound: BlockOffer = { key: blockOfferKey(game.waitingFor, game.gameSessionGeneration, game.viewerInteraction, game.rewindCount), prompt: game.waitingFor, rooms: game.waitingFor.data.block_draft_rooms ?? {} };
    useUiStore.setState({ combatMode: 'blockers', blockOffer: bound, blockerAssignments: new Map(), pendingBlocker: null });
    draft = bound;
    return () => {
      if (useUiStore.getState().blockOffer === bound) useUiStore.setState({ combatMode: null, blockOffer: null, blockerAssignments: new Map(), pendingBlocker: null });
    };
  });
</script>
<ChoiceOverlay title="Declare blockers" subtitle="Choose from the engine's offered blocker-to-attacker pairs.">
  {#snippet children()}
    <div class="max-h-[55vh] space-y-3 overflow-y-auto" data-block-selection>
      {#each offer.blockers as blocker (blocker.id)}
        <fieldset class="rounded border border-slate-700 p-2" data-blocker={blocker.objectId}>
          <legend>{blocker.name} #{blocker.objectId}</legend>
          {#each blocker.targets as target (target.id)}
            <label class="flex gap-2 p-1"><input type="checkbox" checked={$ui.blockerAssignments.get(blocker.objectId)?.has(target.objectId) ?? false} disabled={busy || !draft || !canToggleBlock(draft, $ui.blockerAssignments, blocker.objectId, target.objectId)} onchange={() => draft && toggleBlock(draft, blocker.objectId, target.objectId)} /> Block {target.name} #{target.objectId}</label>
          {/each}
        </fieldset>
      {/each}
    </div>
  {/snippet}
  {#snippet footer()}
    <div class="flex justify-end"><button type="button" data-confirm-block class="rounded bg-cyan-700 px-4 py-2 disabled:opacity-50" disabled={busy || !draft || !canSubmitBlockDraft(draft, $ui.blockerAssignments)} onclick={() => draft && onconfirm(offer, draft, $ui.blockerAssignments)}>Confirm blockers</button></div>
  {/snippet}
</ChoiceOverlay>
