import { describe, expect, it } from 'vitest';
import { legsTotal, sessionStats, type BacOperation } from '@/lib/baccaratStats';

const op = (result: string | null, pnl: number, status = 'settled'): BacOperation => ({ id: Math.random().toString(), status, result, pnl, side: 'player', stage: 0, cycle: 0, created: 10, strategy_id: null });

describe('baccarat stats', () => {
  it('counts only settled operations and ignores pushes in accuracy', () => {
    const s = sessionStats([op('green', 100), op('loss', -100), op('push', 0), op(null, 0, 'open')]);
    expect(s.operations).toBe(3);
    expect(s.greens).toBe(1);
    expect(s.losses).toBe(1);
    expect(s.accuracy).toBe(0.5);
    expect(s.pnlCents).toBe(0);
  });
  it('sums every leg of an entry', () => expect(legsTotal({ banker: 100, tie: 10 })).toBe(110));
});
