import { commanderNames, expandParsedDeck, type ParsedDeck } from '../../../../client/src/services/deckParser';
import { isCardCommanderEligibleForFormat, signatureSpellSelectionPolicy } from '../../../../client/src/services/engineRuntime';

export async function oathbreakerCandidates(deck: ParsedDeck, current: () => boolean = () => true): Promise<string[]> {
  const names = [...new Set([...deck.main.map(entry => entry.name), ...commanderNames(deck.commander)])];
  // Keep engine queries bounded and sequential rather than flooding its worker.
  const candidates: string[] = [];
  for (const name of names) {
    if (!current()) break;
    if (await isCardCommanderEligibleForFormat(name, 'Oathbreaker')) candidates.push(name);
  }
  return candidates;
}
export async function signatureCandidates(deck: ParsedDeck, oathbreaker: string): Promise<string[]> {
  const expanded = expandParsedDeck(deck);
  const policy = await signatureSpellSelectionPolicy({ ...expanded, main_deck: [...expanded.main_deck, ...(deck.signature_spell ?? [])], commander: [oathbreaker], selected_format: 'Oathbreaker' });
  return policy.type === 'Required' ? policy.data.candidates : [];
}
export function initialSignature(deck: ParsedDeck, candidates: string[]): string {
  const declared = deck.signature_spell?.[0];
  return declared && candidates.includes(declared) ? declared : candidates.length === 1 ? candidates[0] : '';
}
