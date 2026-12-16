import { useLayoutEffect, useMemo } from "react";
import { useCanActForWaitingState } from "../hooks/usePlayerId";
import { useGameStore } from "../stores/gameStore";
import { useUiStore, type BlockerAssignments } from "../stores/uiStore";
import { blockOfferKey, liveBlockOfferKey, type BlockDraft, type BlockOffer } from "./choiceDraftCore";
export * from "./choiceDraftCore";

const EMPTY: BlockerAssignments = new Map();

export function useBlockDraft(): BlockDraft {
  const prompt = useGameStore((s) => s.waitingFor);
  const generation = useGameStore((s) => s.gameSessionGeneration);
  const viewer = useGameStore((s) => s.viewerInteraction);
  const undo = useGameStore((s) => s.pendingUndoId);
  const rewind = useGameStore((s) => s.rewindCount);
  const canAct = useCanActForWaitingState();
  const binding = useUiStore((s) => s.blockOffer);
  const key = useMemo(
    () => (prompt?.type === "DeclareBlockers" ? blockOfferKey(prompt, generation, viewer, rewind) : null),
    [prompt, generation, viewer, rewind],
  );
  const offer = binding !== null && binding.key === key && undo === null && canAct ? binding : null;
  const assignments = useUiStore((s) => (offer ? s.blockerAssignments : EMPTY));
  return { offer, assignments, canAct };
}

/**
 * Bind the live prompt's own rooms as the offer, once per decision. The rooms are
 * read from the prompt, so nothing is awaited and nothing can be withheld.
 *
 * The effect depends on the offer key, not on object identity, so the equal
 * copies every commit installs neither rebind nor wipe the staged blocks. A new
 * key (another prompt, session, acting seat or rewind) starts empty, and the
 * staging is dropped once the prompt is gone. It runs in the layout phase, so the
 * offer is bound in the same commit as the prompt: no click can land before it.
 *
 * A different decision drops the previous one's offer and staging even while this
 * seat cannot act (another seat's prompt is up); only the same decision seen while
 * this seat momentarily cannot act keeps its staging and just hides the offer (see
 * {@link useBlockDraft}). Nothing therefore survives an excursion to another
 * seat's prompt, whatever order a takeback's state and notice arrive in.
 */
export function useBindBlockOffer(enabled: boolean) {
  const prompt = useGameStore((s) => s.waitingFor);
  const generation = useGameStore((s) => s.gameSessionGeneration);
  const viewer = useGameStore((s) => s.viewerInteraction);
  const rewind = useGameStore((s) => s.rewindCount);
  const key = prompt?.type === "DeclareBlockers" ? blockOfferKey(prompt, generation, viewer, rewind) : null;
  useLayoutEffect(() => {
    const bound = useUiStore.getState().blockOffer;
    if (key === null || (bound !== null && bound.key !== key)) {
      if (bound) useUiStore.setState({ blockOffer: null, blockerAssignments: new Map(), pendingBlocker: null });
      if (key === null) return;
    }
    const live = useGameStore.getState().waitingFor;
    if (!enabled || live?.type !== "DeclareBlockers" || liveBlockOfferKey() !== key) return;
    if (useUiStore.getState().blockOffer?.key === key) return;
    const offer: BlockOffer = { key, prompt: live, rooms: live.data.block_draft_rooms ?? {} };
    useUiStore.setState({ blockOffer: offer, blockerAssignments: new Map(), pendingBlocker: null });
  }, [key, enabled]);
}
