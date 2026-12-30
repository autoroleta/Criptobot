import { describe, it, expect } from 'vitest';
import { gerenciStake, gerenciApply, type GerenciState } from '@/lib/gerenci';

const base: GerenciState = { initial_bank: 1000, current_bank: 1000, operations_remaining: 10, wins_remaining: 5, payout: 2, chip: 1,
  max_stake: null, stop_win: 100, stop_loss: 1000, profile: 'conservador', custom_cap_pct: null, rounding: 'nearest',
  safe_mode: false, protect_primary: false, protect_secondary: false, progressive: false, ai_mode: false, prev_stake: null, last_won: null, win_streak: 0 };

describe('Gerenci.App', () => {
  it('distributes remaining profit over remaining wins', () => { expect(gerenciStake(base).stake).toBe(20); });
  it('moderate profile adds 2% buffer', () => { expect(gerenciStake({ ...base, profile: 'moderado' }).stake).toBe(20); expect(gerenciStake({ ...base, profile: 'agressivo', chip: 0.01 }).stake).toBe(21); });
  it('stake rises after a loss and falls after a win', () => {
    expect(gerenciStake(gerenciApply(base, false, -20, 20)).stake).toBe(24);
    expect(gerenciStake(gerenciApply(base, true, 20, 20)).stake).toBe(20);
  });
  it('last win closes the goal exactly', () => { expect(gerenciStake({ ...base, wins_remaining: 1, current_bank: 1070 }).stake).toBe(30); });
  it('payout 1.5 uses payout-1', () => { expect(gerenciStake({ ...base, payout: 1.5 }).stake).toBe(40); });
  it('primary protection caps at stopLoss remaining / entries remaining', () => { expect(gerenciStake({ ...base, stop_loss: 100, protect_primary: true, profile: 'agressivo' }).stake).toBe(10); });
  it('profile cap 1% of bank in safe mode', () => { expect(gerenciStake({ ...base, safe_mode: true }).stake).toBe(10); });
  it('never above stop loss remaining; completes at stop win', () => {
    expect(gerenciStake({ ...base, stop_loss: 15 }).stake).toBe(15);
    expect(gerenciStake({ ...base, current_bank: 1100 }).status).toBe('completed');
    expect(gerenciStake({ ...base, current_bank: 0.5, stop_loss: 1000 }).status).toBe('infeasible');
  });
  it('AI mode multiplies by 1.3 when ratio < 0.3', () => { expect(gerenciStake({ ...base, ai_mode: true, wins_remaining: 2 }).stake).toBe(65); });
});
