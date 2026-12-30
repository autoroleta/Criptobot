import { describe, it, expect } from 'vitest';
import { backtestPattern, suggestCrashStrategies } from '@/lib/crashSuggest';
import { FIXED_CRASH_RANGES } from '@/lib/crashBets';

const [lt2] = FIXED_CRASH_RANGES;

describe('sugestão Crash', () => {
  it('backtest aposta só na vela seguinte ao padrão', () => {
    // padrão "Abaixo de 2x" casa em 1.2 e 1.1; apostas em 1.1 (loss) e 3 (win alvo 2x)
    expect(backtestPattern([5, 1.2, 1.1, 3], [lt2], 2)).toEqual({ entries: 2, wins: 1, profit: 0 });
  });
  it('usa só as últimas 50 velas e devolve apenas padrões com lucro', () => {
    const velas = Array.from({ length: 80 }, (_, i) => (i % 2 ? 3 : 1.5));
    const s = suggestCrashStrategies(velas, 2);
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((x) => x.profit > 0)).toBe(true);
    expect(s[0].entries).toBeLessThanOrEqual(50);
  });
});
