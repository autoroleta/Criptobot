import { describe, expect, it } from 'vitest';
import { DOCUMENTED_ROULETTES, DOCUMENTED_ROULETTE_IDS, isBacBoIdentity, isFreshVerification } from '@/lib/rouletteCatalog';

describe('roulette documented catalog', () => {
  it('contains exactly the 24 unique supplied roulette ids', () => {
    expect(DOCUMENTED_ROULETTES).toHaveLength(24);
    expect(DOCUMENTED_ROULETTE_IDS.size).toBe(24);
  });

  it('includes the three VPS-proven Pragmatic destinations', () => {
    for (const id of ['v_pragmatic:speedroulette2', 'v_pragmatic:roulette1', 'v_pragmatic:1winportugueseroulette']) {
      expect(DOCUMENTED_ROULETTE_IDS.has(id)).toBe(true);
    }
  });

  it('never includes Bac Bo in the roulette catalog', () => {
    expect(DOCUMENTED_ROULETTES.some((entry) => isBacBoIdentity(entry.join(':')))).toBe(false);
    expect(isBacBoIdentity('v_evolution:bacbo')).toBe(true);
    expect(isBacBoIdentity('bacboaovivo')).toBe(true);
  });

  it('expires feed verification after fifteen minutes', () => {
    const now = Date.parse('2026-09-24T17:00:00Z');
    expect(isFreshVerification('2026-09-24T16:50:01Z', now)).toBe(true);
    expect(isFreshVerification('2026-09-24T16:44:59Z', now)).toBe(false);
  });

  it('keeps ambiguous generic Roulette identities provider-specific', () => {
    expect(DOCUMENTED_ROULETTE_IDS.has('v_pragmatic:roulette1')).toBe(true);
    expect(DOCUMENTED_ROULETTE_IDS.has('v_evolution:roulette')).toBe(false);
  });
});