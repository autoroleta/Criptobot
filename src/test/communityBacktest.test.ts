import { describe, expect, it } from 'vitest';
import { runBacktest, type BtInput } from '@/lib/communityBacktest';

const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const mk = (seq: number[], extra: Partial<BtInput['snapshot']> = {}, gale = 2): BtInput => ({
  snapshot: { reading_mode: 'repetition', reading_count: 2, reading_items: [{ key: 'choice:preto', numbers: [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35] }],
    bet_items: [{ key: 'choice:vermelho', numbers: RED }], table_names: ['T'], config: { stake: 1, gale_count: gale, gale_multiplier: 2, cycle_count: 0 }, ...extra },
  management: null, payouts: { T: { 'choice:vermelho': 2, 'number:0': 36 } },
  rounds: seq.map((n, i) => ({ id: `r${i}`, table: 'T', n, t: i * 1000 })),
});

describe('community backtest', () => {
  it('never bets on the round that confirms the pattern (entry is N+1)', () => {
    // black, black (confirms at r1) -> entry at r2 = red 1 -> G0 win
    const r = runBacktest(mk([2, 4, 1]));
    expect(r.signals).toBe(1);
    expect(r.sample[0].signalRoundId).toBe('r1');
    expect(r.sample[0].entryRoundId).toBe('r2');
    expect(r.by_gale).toEqual([1, 0, 0]);
  });
  it('counts a hit on the first gale as G1 on round N+2', () => {
    const r = runBacktest(mk([2, 4, 6, 3]));
    expect(r.sample.map((e) => [e.entryRoundId, e.stage])).toEqual([['r2', 'entrada'], ['r3', 'gale1']]);
    expect(r.by_gale).toEqual([0, 1, 0]);
    expect(r.greens).toBe(1);
  });
  it('a full loss after all gales is one loss, and gale stakes follow the multiplier', () => {
    const r = runBacktest(mk([2, 4, 6, 8, 10]));
    expect(r.losses).toBe(1);
    expect(r.sample.map((e) => e.stake)).toEqual([1, 2, 4]);
    expect(r.financial.net).toBe(-7);
  });
  it('a confirming round that would have won is not counted', () => {
    // pattern confirmation itself (r1) is black, the bet is red; nothing settles without a later round
    const r = runBacktest(mk([2, 4]));
    expect(r.entries).toBe(0);
  });
});
