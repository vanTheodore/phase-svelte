import { describe, expect, it, vi } from 'vitest';
import { assignOathbreakerSlots, detectAndParseDeck } from '../../../../client/src/services/deckParser';
import { initialSignature, oathbreakerCandidates, signatureCandidates } from './oathbreaker';
import { isCardCommanderEligibleForFormat, signatureSpellSelectionPolicy } from '../../../../client/src/services/engineRuntime';
vi.mock('../../../../client/src/services/engineRuntime', () => ({ isCardCommanderEligibleForFormat: vi.fn(), signatureSpellSelectionPolicy: vi.fn() }));

describe('Oathbreaker staging', () => {
  it('uses engine eligibility and signature policy, preserving declarations and printings', async () => {
    const deck = detectAndParseDeck('[Commander]\n1 Chandra, Torch of Defiance (KLD) 110\n[Main]\n1 Lightning Bolt\n1 Mountain\n[Signature Spell]\n1 Shock');
    vi.mocked(isCardCommanderEligibleForFormat).mockImplementation(async n => n === 'Chandra, Torch of Defiance');
    vi.mocked(signatureSpellSelectionPolicy).mockResolvedValue({ type: 'Required', data: { candidates: ['Lightning Bolt', 'Shock'] } } as never);
    expect(await oathbreakerCandidates(deck)).toEqual(['Chandra, Torch of Defiance']);
    const spells = await signatureCandidates(deck, 'Chandra, Torch of Defiance');
    expect(spells).toEqual(['Lightning Bolt', 'Shock']);
    expect(initialSignature(deck, spells)).toBe('Shock');
    expect(vi.mocked(signatureSpellSelectionPolicy).mock.calls.at(-1)?.[0]).toMatchObject({ commander: ['Chandra, Torch of Defiance'], selected_format: 'Oathbreaker', main_deck: expect.arrayContaining(['Lightning Bolt', 'Shock']) });
    const assigned = assignOathbreakerSlots(deck, 'Chandra, Torch of Defiance', 'Shock');
    expect(assigned.commander?.[0]).toMatchObject({ name: 'Chandra, Torch of Defiance', sourcePrinting: { setCode: 'kld', collectorNumber: '110' } });
    expect(assigned.signature_spell).toEqual(['Shock']);
  });
  it('propagates engine failure and stops candidate iteration after cancellation', async () => {
    const deck = detectAndParseDeck('1 A\n1 B\n1 C');
    vi.mocked(isCardCommanderEligibleForFormat).mockReset().mockRejectedValueOnce(new Error('engine unavailable'));
    await expect(oathbreakerCandidates(deck)).rejects.toThrow('engine unavailable');
    vi.mocked(isCardCommanderEligibleForFormat).mockReset().mockResolvedValue(true);
    let checks = 0;
    expect(await oathbreakerCandidates(deck, () => ++checks < 2)).toEqual(['A']);
  });
});
