import { describe, expect, it } from 'vitest';
import { groupCrashOperations, maxProjectedExposure, strategyExposure } from '@/lib/crashOps';

const s = { id: 's1', game: 'lucky_jet', stake: 1, gales: 2, gale_multiplier: 2, slots: [{}], active: true, pending: {} };
const op = (id: string, step: number, result: 'win' | 'loss', t: string) => ({ id, strategy_id: 's1', game: 'lucky_jet', slot: 0, gale_step: step, stake: 2 ** step, auto_cash_out: 2, crash: 1, result, profit: result === 'win' ? 2 ** step : -(2 ** step), created_at: t });

describe('operações do crash', () => {
  it('exposição de 1 ficha com 2 gales em 2x = 7', () => expect(strategyExposure(s)).toBe(7));
  it('exposição máxima soma a pior por jogo', () => expect(maxProjectedExposure([s, { ...s, id: 's2', stake: 2 }, { ...s, id: 's3', game: 'crash' }])).toBe(21));
  it('entrada + gales viram uma operação e WIN no gale fecha como ganhou', () => {
    const g = groupCrashOperations([op('a', 0, 'loss', '1'), op('b', 1, 'win', '2')], [s]);
    expect(g).toHaveLength(1);
    expect(g[0].status).toBe('won');
  });
  it('loss no último gale = perdeu', () => {
    const g = groupCrashOperations([op('a', 0, 'loss', '1'), op('b', 1, 'loss', '2'), op('c', 2, 'loss', '3')], [s]);
    expect(g[0].status).toBe('lost');
  });
});
