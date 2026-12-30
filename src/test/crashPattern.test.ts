import { describe, expect, it } from 'vitest';
import { parseCashOut, parseCrashValue, valueStep } from '@/lib/crashPattern';
import { matchesPattern } from '@/lib/crashBets';

describe('padrão crash com valores livres', () => {
  it('aceita decimais quebrados com vírgula ou x', () => {
    expect(parseCrashValue('23,52x')).toBe(23.52);
    expect(parseCrashValue('1.17')).toBe(1.17);
    expect(parseCrashValue('0.9')).toBeNull();
  });
  it('alvo de saída começa em 1.01x', () => {
    expect(parseCashOut('1.01')).toBe(1.01);
    expect(parseCashOut('1.00')).toBeNull();
  });
  it('1.17x ou mais casa com 1.17 e não com 1.16', () => {
    const p = [valueStep(1.17, 'gte')];
    expect(matchesPattern([1.17], p)).toBe(true);
    expect(matchesPattern([1.16], p)).toBe(false);
  });
});

import { crashStrategySig, pickBestCrashCandidate } from '@/lib/crashPattern';
describe('uma entrada por vela e sem duplicata', () => {
  const base = { game: 'lucky_jet', pattern: [{ min: 2, max: null }], slots: [{ slot: 0, autoCashOut: 2 }], stake: 1, gales: 0, gale_multiplier: 2 };
  it('mesma configuração gera a mesma assinatura', () => {
    expect(crashStrategySig(base)).toBe(crashStrategySig({ ...base }));
    expect(crashStrategySig(base)).not.toBe(crashStrategySig({ ...base, stake: 2 }));
  });
  it('escolhe a de maior assertividade', () => {
    const best = pickBestCrashCandidate([
      { id: 'a', stats_entries: 10, stats_wins: 6, stats_profit: 5, created_at: '1' },
      { id: 'b', stats_entries: 10, stats_wins: 8, stats_profit: 1, created_at: '2' },
    ]);
    expect(best?.id).toBe('b');
  });
});
