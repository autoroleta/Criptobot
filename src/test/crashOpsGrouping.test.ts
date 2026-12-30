import { describe, expect, it } from 'vitest';
import { groupCrashOperations, type CrashOpRow } from '@/lib/crashOps';

const row = (id: string, name: string, step: number, t: string, result: 'win' | 'loss'): CrashOpRow =>
  ({ id, strategy_id: null, strategy_name: name, game: 'crash', slot: 0, gale_step: step, stake: 2 ** step, auto_cash_out: 2, crash: 1.5, result, profit: 0, created_at: t });

describe('groupCrashOperations', () => {
  it('does not merge gales of different deleted strategies', () => {
    const g = groupCrashOperations([
      row('a0', 'A', 0, '2026-10-18T18:03:00Z', 'loss'),
      row('b1', 'B', 1, '2026-10-18T18:03:10Z', 'loss'),
      row('a1', 'A', 1, '2026-10-18T18:03:20Z', 'win'),
    ], []);
    const a = g.find((x) => x.strategy_name === 'A')!;
    expect(a.entries.map((e) => e.gale_step)).toEqual([0, 1]);
  });
});
