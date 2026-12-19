/**
 * Pile choice vocabulary (port of `services/pileSource.ts` reader surface).
 * The host's pile picker — `PileSourceChoice` — renders only when the engine
 * says the host supplies the pile; the Svelte port has no WASM engine yet, so
 * `deckSupplyForFormat` answers the failure path ("PlayerBuilt", no pile) for
 * every format, exactly like React's catch branch.
 */

export type PileSource = { type: "Default" } | { type: "SavedDeck"; name: string };

export const DEFAULT_PILE_SOURCE: PileSource = { type: "Default" };

/** The host's pile pick as a start form holds it. */
export interface PileChoice {
  source: PileSource;
  /** False while a named pile's engine verdict is pending or refuses it. */
  legal: boolean;
}

export const DEFAULT_PILE_CHOICE: PileChoice = { source: DEFAULT_PILE_SOURCE, legal: true };

/** The `pile` URL parameter names a saved deck; absence = the default pile. */
export function pileSourceFromParam(pile: string | null | undefined): PileSource {
  return pile ? { type: "SavedDeck", name: pile } : DEFAULT_PILE_SOURCE;
}

export function pileSourceParam(source: PileSource): string | null {
  return source.type === "SavedDeck" ? source.name : null;
}

/** What the engine supplies for a format's pile (`engineRuntime.deckSupplyForFormat`). */
export type DeckSupply = "PlayerBuilt" | "HostPile";

/**
 * The engine's deck supply for `format`. React awaits the WASM export; the
 * Svelte port has no engine module, so it mirrors the failure path the React
 * catch takes — "PlayerBuilt" offers no pile picker. When the real engine
 * lands, replace this with its export.
 */
export async function deckSupplyForFormat(_format: string): Promise<DeckSupply> {
  return "PlayerBuilt";
}
