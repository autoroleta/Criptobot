import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { parseSimBet, simBetResultFrame } from '../_shared/simBet.ts';
import { resolveBetServiceFor, BetServiceError } from '../_shared/betService.ts';

const U = '98589cf1-9e39-4d2a-9239-78675bd8cf57', E = 'datacompy71@gmail.com';
const fakeDb = (enabled: boolean | null, err = false) => ({ from: (t: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () =>
  t === 'iautobet_simulated_real_mode' ? (err ? { data: null, error: { message: 'x' } } : { data: enabled == null ? null : { enabled }, error: null }) : { data: null, error: null } }) }) }) });
Deno.env.set('BETSVC_API_KEY', 'k'); Deno.env.set('BETSVC_WS_URL', 'ws://187.77.240.224:7037');
Deno.env.set('SUPABASE_URL', 'https://x.supabase.co'); Deno.env.set('SIM_BETSVC_KEY', 's');

Deno.test('pleno paga 36x bruto, Mega 30x', () => {
  const b = parseSimBet([{ selection: 'NUMBER_17', chips: 1 }], 2)!;
  assertEquals([b.stake, b.grossFor(17), b.grossFor(3)], [2, 72, 0]);
  assertEquals(parseSimBet([{ selection: 'NUMBER_17', chips: 1 }], 2, 'v_pragmatic:megaroulette')!.grossFor(17), 60);
});
Deno.test('dúzia 3x, cor 2x, zero perde nas externas', () => {
  const b = parseSimBet([{ selection: 'DOZEN_1', chips: 1 }, { selection: 'RED', chips: 2 }], 1)!;
  assertEquals([b.stake, b.grossFor(1), b.grossFor(0)], [3, 7, 0]);
  assertEquals(simBetResultFrame('a', 't', 3, 0, 0, 'r').payout, -3);
  assertEquals(simBetResultFrame('a', 't', 3, 7, 1, 'r').result, 'win');
});
Deno.test('leg desconhecida é recusada', () => { assertEquals(parseSimBet([{ selection: 'xx', chips: 1 }], 1), null); });
Deno.test('rota: qualquer conta com modo ligado vai ao simulador (o direito à linha é do banco)', async () => {
  const me = { user_id: U, username: E };
  assertEquals((await resolveBetServiceFor(fakeDb(true), U, me, 'roulette_bet')).kind, 'sim');
  assertEquals((await resolveBetServiceFor(fakeDb(true), U, { user_id: U, username: 'ufiejfue453@1win.com' }, 'roulette_bet')).kind, 'sim');
  assertEquals((await resolveBetServiceFor(fakeDb(false), U, me, 'roulette_bet')).kind, 'prod');
  assertEquals((await resolveBetServiceFor(fakeDb(true), U, me, 'connect')).kind, 'prod');
  assertEquals((await resolveBetServiceFor(fakeDb(true), U, me, 'balance')).kind, 'sim');
  assertEquals((await resolveBetServiceFor(fakeDb(false), U, me, 'balance')).kind, 'prod');
  // Conta influencer (outro user_id) com o modo ligado também vai ao simulador.
  assertEquals((await resolveBetServiceFor(fakeDb(true), 'other', { user_id: 'other', username: E }, 'balance')).kind, 'sim');
  assertEquals((await resolveBetServiceFor(fakeDb(true), 'other', { user_id: 'other', username: E }, 'roulette_bet')).kind, 'sim');
  // Sem modo ligado para o 'other', segue produção.
  assertEquals((await resolveBetServiceFor(fakeDb(false), 'other', { user_id: 'other', username: E }, 'roulette_bet')).kind, 'prod');
  // Sem userId não há como ler o modo: segue produção.
  assertEquals((await resolveBetServiceFor(fakeDb(true), null, null, 'roulette_bet')).kind, 'prod');
});
Deno.test('rota: Crash bloqueado e erro de leitura recusa aposta', async () => {
  const me = { user_id: U, username: E };
  for (const [db, p, msg] of [[fakeDb(true), 'crash_bet', 'simulated_mode_crash_blocked'], [fakeDb(null, true), 'roulette_bet', 'simulated_mode_unknown']] as const) {
    let got = ''; try { await resolveBetServiceFor(db, U, me, p); } catch (e) { got = e instanceof BetServiceError ? e.message : 'other'; }
    assertEquals(got, msg);
  }
});
