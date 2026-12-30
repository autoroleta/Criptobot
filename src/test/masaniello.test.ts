import { describe, expect, it } from 'vitest';
import { INFEASIBLE_MESSAGE, applyOperationEvent, masanielloTable, resolveMasanielloScope, resolveStrategyPayout, simulate, startPlan, targetBank, targetWins, type MasanielloConfig } from '@/lib/masaniello';

const cfg = (o: Partial<MasanielloConfig> = {}): MasanielloConfig => ({ initial_bank: 100, total_operations: 2, target_mode: 'count', target_value: 1, payout: 2, min_stake: 0.01, max_stake: null, ...o });

/** Plays a whole sequence on the ideal path, returning the final state. */
function play(c: MasanielloConfig, seq: boolean[]) {
  let s = startPlan(c);
  for (const won of seq) { const st = s.next_stake!; s = applyOperationEvent(s, won ? 'green' : 'loss_completo', won ? st * (c.payout - 1) : -st); }
  return s;
}

describe('Masaniello formula', () => {
  it('payout 2x, 2 ops / 1 win: stake = bank/3 and target 133.33 on either order', () => {
    expect(startPlan(cfg()).next_stake).toBe(33.33);
    expect(targetBank(cfg())).toBe(133.33);
    expect(play(cfg(), [true]).current_bank).toBeCloseTo(133.33, 1);
    const afterLoss = play(cfg(), [false]);
    expect(afterLoss.next_stake).toBe(66.67);
    expect(play(cfg(), [false, true]).current_bank).toBeCloseTo(133.34, 1);
  });
  it('payout 3x, 2 ops / 1 win: stake 40% and target 180', () => {
    expect(startPlan(cfg({ payout: 3 })).next_stake).toBe(40);
    expect(targetBank(cfg({ payout: 3 }))).toBe(180);
  });
  for (const q of [2, 3, 6, 9, 12, 18]) {
    it(`payout ${q}x reaches the same target whatever the order (10 ops / 3 wins)`, () => {
      const c = cfg({ payout: q, total_operations: 10, target_value: 3, initial_bank: 1000 });
      const t = targetBank(c)!;
      for (const seq of [[true, true, true], [false, true, false, true, false, true], [false, false, false, false, false, false, false, true, true, true]]) {
        const s = play(c, seq);
        expect(s.status).toBe('completed');
        expect(Math.abs(s.current_bank - t) / t).toBeLessThan(0.001); // cent rounding × payout
      }
    });
  }
  it('table boundaries', () => {
    const B = masanielloTable(3, 2, 2);
    expect(B[3][0]).toBe(1); expect(B[1][2]).toBe(0); expect(B[2][2]).toBe(0.25);
  });
  it('percent target converts to wins', () => {
    expect(targetWins(20, 'percent', 60)).toBe(12);
    expect(targetWins(20, 'percent', 61)).toBe(13);
    expect(targetWins(20, 'count', 12)).toBe(12);
  });
});

describe('Masaniello gates and lifecycle', () => {
  it('win/loss sequence updates counters', () => {
    const s = play(cfg({ total_operations: 5, target_value: 3 }), [true, false]);
    expect([s.wins, s.losses, s.operations_remaining, s.wins_remaining, s.current_step]).toEqual([1, 1, 3, 2, 2]);
  });
  it('plan completes and stops issuing stakes', () => {
    const s = play(cfg(), [true]);
    expect(s.status).toBe('completed'); expect(s.next_stake).toBeNull();
  });
  it('plan fails when the goal becomes impossible', () => {
    const s = play(cfg(), [false, false]);
    expect(s.status).toBe('failed'); expect(s.next_stake).toBeNull();
  });
  it('minimum stake is applied and flagged', () => {
    const s = startPlan(cfg({ initial_bank: 10, total_operations: 20, target_value: 2, min_stake: 1 }));
    expect(s.next_stake).toBe(1); expect(s.min_applied).toBe(true);
  });
  it('insufficient bank for the minimum stake is infeasible', () => {
    const s = startPlan(cfg({ initial_bank: 0.5, min_stake: 1 }));
    expect(s.status).toBe('infeasible'); expect(s.reason).toBe(INFEASIBLE_MESSAGE); expect(s.next_stake).toBeNull();
  });
  it('stake above the configured maximum is infeasible (never capped/invented)', () => {
    const s = startPlan(cfg({ max_stake: 10 }));
    expect(s.status).toBe('infeasible'); expect(s.next_stake).toBeNull();
  });
  it('never exceeds the current bank', () => {
    const s = startPlan(cfg({ total_operations: 1 }));
    expect(s.next_stake).toBe(100);
    const lossy = applyOperationEvent(startPlan(cfg({ total_operations: 3, target_value: 3 })), 'green', -150);
    expect(lossy.status).toBe('failed');
  });
  it('gales inside one operation do not recalculate; only the final result does', () => {
    const s0 = startPlan(cfg({ total_operations: 5, target_value: 2 }));
    let s = s0;
    for (const k of ['entrada', 'red', 'gale', 'red', 'gale', 'ciclo'] as const) s = applyOperationEvent(s, k, -999);
    expect(s).toBe(s0);
    s = applyOperationEvent(s, 'green', 3.5); // realized pnl of the whole operation (gales included)
    expect(s.current_step).toBe(1); expect(s.current_bank).toBe(103.5); expect(s.wins).toBe(1);
  });
  it('paused plans ignore results', () => {
    const s = { ...startPlan(cfg()), status: 'paused' as const };
    expect(applyOperationEvent(s, 'green', 10)).toBe(s);
  });
  it('simultaneous strategies keep independent states', () => {
    const a = startPlan(cfg({ total_operations: 4, target_value: 2 }));
    const b = startPlan(cfg({ total_operations: 4, target_value: 2, payout: 3 }));
    const a2 = applyOperationEvent(a, 'loss_completo', -a.next_stake!);
    expect(b.losses).toBe(0); expect(a2.losses).toBe(1); expect(b.next_stake).not.toBe(a2.next_stake);
  });
  it('simulation lists stakes', () => {
    const rows = simulate(cfg({ total_operations: 4, target_value: 2 }), [false, true, true]);
    expect(rows.map((r) => r.stake)).toHaveLength(3);
    expect(rows[2].status).toBe('completed');
  });
});

describe('payout and scope', () => {
  const nums = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  it.each([[18, 2], [12, 3], [6, 6], [4, 9], [3, 12], [2, 18], [1, 36]])('%i numbers -> %ix gross', (n, g) => {
    expect(resolveStrategyPayout({ bet_items: [{ numbers: nums(n) }] })).toEqual({ gross: g, net: g - 1 });
  });
  it('mixed items use the conservative worst hit', () => {
    expect(resolveStrategyPayout({ bet_items: [{ numbers: nums(12) }, { numbers: nums(12).map((x) => x + 12) }] })?.gross).toBe(1.5);
    expect(resolveStrategyPayout({ bet_items: [{ numbers: [5], chips: 2 }, { numbers: [7] }] })?.gross).toBe(12);
  });
  it('unknown geometry returns null', () => {
    expect(resolveStrategyPayout({ bet_items: [{ numbers: nums(5) }] })).toBeNull();
    expect(resolveStrategyPayout({ bet_items: [] })).toBeNull();
  });
  it('individual overrides global; own management blocks global', () => {
    expect(resolveMasanielloScope({ individual: { enabled: true, mode: 'masaniello' }, global: { enabled: true, mode: 'manual' }, ownManagement: true })).toBe('individual');
    expect(resolveMasanielloScope({ individual: { enabled: true, mode: 'manual' }, global: { enabled: true, mode: 'masaniello' }, ownManagement: false })).toBeNull();
    expect(resolveMasanielloScope({ global: { enabled: true, mode: 'masaniello' }, ownManagement: false })).toBe('global');
    expect(resolveMasanielloScope({ global: { enabled: true, mode: 'masaniello' }, ownManagement: true })).toBeNull();
  });
});

describe('payout per round and global plan', () => {
  it('current round payout changes the stake but keeps both paths on target', async () => {
    const { masanielloStake } = await import('@/lib/masaniello');
    expect(masanielloStake(100, 2, 1, 2, 2, 0.01, null).stake).toBe(33.33);
    const r = masanielloStake(100, 2, 1, 2, 3, 0.01, null);
    expect(r.stake).toBe(25); // win: 100+50=150 = target; loss: 75 → all-in 75 at 2x = 150
  });
  it('detects payout from keys and overlapping items', () => {
    expect(resolveStrategyPayout({ bet_items: [{ key: 'choice:corner:8_9_11_12' }] })?.gross).toBe(9);
    expect(resolveStrategyPayout({ bet_items: [{ key: 'number:5' }, { key: 'choice:split:5_8' }] })?.gross).toBe(9);
    expect(resolveStrategyPayout({ bet_items: [{ key: 'choice:zero' }] })?.gross).toBe(36);
  });
  it('global reference payout: user value, else lowest strategy payout', async () => {
    const { globalReferencePayout } = await import('@/lib/masaniello');
    expect(globalReferencePayout([3, 2, 9])).toBe(2);
    expect(globalReferencePayout([3, null], 2.5)).toBe(2.5);
    expect(globalReferencePayout([null])).toBeNull();
  });
  it('global plan: strategies with different payouts feed one sequence', () => {
    let s = startPlan(cfg({ total_operations: 4, target_value: 2, payout: 2 }));
    const st1 = applyOperationEvent(s, 'loss_completo', -20, 3); // next entry is a 3x strategy
    expect(st1.losses).toBe(1); expect(st1.next_stake).not.toBeNull();
    s = applyOperationEvent(st1, 'green', st1.next_stake! * 2, 2);
    expect(s.wins).toBe(1); expect(s.operations_remaining).toBe(2);
  });
});

describe('Mega Roulette payout', () => {
  it('pays a single number 30x gross on Mega tables only', () => {
    expect(resolveStrategyPayout({ bet_items: [{ key: 'number:5' }], table_names: ['Mega_Roulette'] })?.gross).toBe(30);
    expect(resolveStrategyPayout({ bet_items: [{ key: 'number:5' }], table_names: ['Auto_Roulette_Prag'] })?.gross).toBe(36);
    expect(resolveStrategyPayout({ bet_items: [{ key: 'choice:split:5_8' }], table_names: ['Mega_Roulette_3000'] })?.gross).toBe(18);
  });
});

