export interface DeckCardEntry {
  name: string;
  count: number;
}

export interface DeckEntry {
  code: string;
  name: string;
  type: string;
  releaseDate?: string;
  /** Share of mainboard+commander copies (counting duplicates) the engine
   *  can play right now, rounded to the nearest percent. 100 = fully
   *  playable; lower values mean some cards will silently no-op. */
  coveragePct: number;
  /** Unique card names the engine can't play yet. Empty/omitted at 100%. */
  unsupported?: string[];
  mainBoard: DeckCardEntry[];
  sideBoard?: DeckCardEntry[];
  commander?: DeckCardEntry[];
}

export type DeckMap = Record<string, DeckEntry>;

export function isCommanderPreconDeck(deck: DeckEntry): boolean {
  return deck.type === "Commander Deck";
}

let cached: DeckMap | null = null;
let fetchPromise: Promise<DeckMap | null> | null = null;

function isDeckMap(value: unknown): value is DeckMap {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Object.keys(value).length) {
    return false;
  }

  const isCardList = (cards: unknown) => Array.isArray(cards) && cards.every((card) => {
    if (!card || typeof card !== "object" || Array.isArray(card)) return false;
    const entry = card as Partial<DeckCardEntry>;
    return typeof entry.name === "string" && typeof entry.count === "number";
  });

  return Object.values(value).every((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const deck = value as Partial<DeckEntry>;
    return typeof deck.code === "string"
      && typeof deck.name === "string"
      && typeof deck.type === "string"
      && typeof deck.coveragePct === "number"
      && (deck.releaseDate === undefined || typeof deck.releaseDate === "string")
      && isCardList(deck.mainBoard)
      && (deck.sideBoard === undefined
        || isCardList(deck.sideBoard))
      && (deck.commander === undefined
        || isCardList(deck.commander));
  });
}

export function loadPreconDeckMap(): Promise<DeckMap | null> {
  if (!fetchPromise) {
    const pending = (async () => {
      const response = await fetch(__DECKS_URL__);
      if (!response.ok) return null;
      const data: unknown = await response.json();
      if (!isDeckMap(data)) return null;
      cached = data;
      return data;
    })()
      .catch(() => null);
    fetchPromise = pending;
    void pending.then((data) => {
      if (!data && fetchPromise === pending) fetchPromise = null;
    });
  }
  return fetchPromise;
}

export function getCachedPreconDeckMap(): DeckMap | null {
  return cached;
}
