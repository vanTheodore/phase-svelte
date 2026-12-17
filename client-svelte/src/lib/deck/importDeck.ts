import { freeDeckName, profileReplacementGeneration, stampDeckMeta, writeSavedDeckData } from '../../../../client/src/constants/storage';
import { canonicalizeDeckNames } from '../../../../client/src/services/canonicalCardNames';
import { resolveCommander } from '../../../../client/src/services/commanderResolution';
import { deriveImportedDeckName, detectAndParseDeck, parsedDeckHasCards, type ParsedDeck } from '../../../../client/src/services/deckParser';
import { withSavedDeckLibrary } from '../../../../client/src/services/savedDeckTransaction';

// Keep untrusted input bounded before it reaches the parser or engine.
export const MAX_IMPORT_BYTES = 1024 * 1024;
const MAX_COUNTED_CARDS = 10000;
const GENERIC_NAMES = new Set(['Imported Deck', 'Untitled Deck']);

export function parseLocalImport(content: string): ParsedDeck {
  if (new TextEncoder().encode(content).byteLength > MAX_IMPORT_BYTES) throw new Error('Deck list exceeds the 1 MiB import limit.');
  const deck = detectAndParseDeck(content);
  const counts = [...deck.main, ...deck.sideboard].map(entry => entry.count);
  if (counts.some(count => !Number.isSafeInteger(count) || count <= 0) || counts.reduce((a, b) => a + b, 0) > MAX_COUNTED_CARDS) {
    throw new Error('Deck list has invalid or excessive card counts.');
  }
  if (!parsedDeckHasCards(deck)) throw new Error('No cards found in the deck list.');
  return deck;
}

/** Original import pipeline; engine canonicalization and commander inference are best effort. */
export async function prepareLocalImport(content: string, manualName: string, fallbackName?: string): Promise<{ name: string; deck: ParsedDeck }> {
  const deck = await resolveCommander(await canonicalizeDeckNames(parseLocalImport(content)));
  const derived = deriveImportedDeckName(content, deck);
  const name = manualName.trim() || (fallbackName && GENERIC_NAMES.has(derived) ? fallbackName : derived);
  return { name: name.trim() || derived, deck };
}

/** Pick a free name under the library lock, without publishing into a replaced profile. */
export async function saveLocalImport(name: string, deck: ParsedDeck, profile: number, isCurrent: () => boolean): Promise<string> {
  return withSavedDeckLibrary(txn => {
    if (!isCurrent()) throw new Error('Import cancelled.');
    if (profileReplacementGeneration() !== profile) throw new Error('Profile changed during import. Try again.');
    const unique = freeDeckName(txn, name);
    writeSavedDeckData(txn, unique, JSON.stringify(deck));
    stampDeckMeta(txn, unique);
    return unique;
  });
}
