import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { pickSettlementSpin } from './reconcile.ts';
import { parseSimBet } from '../_shared/simBet.ts';
Deno.test('liquida pelo primeiro número real', () => {
  const s = pickSettlementSpin([{ id: 1, numero: 5, round_id: 'r1' }, { id: 2, numero: 30, round_id: 'r2' }]);
  assertEquals(s, { numero: 5, roundId: 'r1' });
  const bet = parseSimBet([{ selection: 'dozen_1', chips: 10 }, { selection: 'dozen_3', chips: 10 }], 1, 'v_pragmatic:megaroulette')!;
  assertEquals(bet.stake, 20); assertEquals(bet.grossFor(5), 30); assertEquals(bet.grossFor(15), 0);
});
Deno.test('sem número confirmável => estorno', () => {
  assertEquals(pickSettlementSpin([]), null);
  assertEquals(pickSettlementSpin([{ id: 1, numero: 40, round_id: 'x' }]), null);
});
