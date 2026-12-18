import { useEffect, useState } from "react";
import { getCachedPreconDeckMap, loadPreconDeckMap, type DeckMap } from "../services/preconDeckMap";

export { isCommanderPreconDeck, loadPreconDeckMap } from "../services/preconDeckMap";
export type { DeckCardEntry, DeckEntry, DeckMap } from "../services/preconDeckMap";

export type UseDecksStatus = "loading" | "success" | "error";

export interface UseDecksResult {
  /** Catalog entries keyed by MTGJSON filename stem; `null` until the first fetch settles. */
  decks: DeckMap | null;
  status: UseDecksStatus;
}

/**
 * Returns the preconstructed deck catalog keyed by deck id (MTGJSON filename
 * stem, e.g. `RedDeckB_10E`). Includes every deck above MIN_DECK_CARDS — each
 * entry carries a `coveragePct`, so consumers (e.g. the precon picker) can
 * apply their own coverage-floor filter rather than dropping decks at build
 * time.
 */
export function useDecks(): UseDecksResult {
  const [decks, setDecks] = useState<DeckMap | null>(getCachedPreconDeckMap());
  const [status, setStatus] = useState<UseDecksStatus>(getCachedPreconDeckMap() ? "success" : "loading");

  useEffect(() => {
    if (getCachedPreconDeckMap()) return;
    loadPreconDeckMap().then((d) => {
      if (d) {
        setDecks(d);
        setStatus("success");
        return;
      }
      setStatus("error");
    });
  }, []);

  return { decks, status };
}
