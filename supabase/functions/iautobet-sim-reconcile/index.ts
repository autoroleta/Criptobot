// Reconcilia apostas do Real Simulado que ficaram "accepted" (conexão caiu antes do resultado).
// Liquida pelo primeiro número real da mesa dentro da mesma janela que o simulador esperaria;
// sem número confirmável, estorna a ficha. Nunca contata a 1win. Idempotente: as RPCs só
// mexem em apostas ainda 'accepted' (FOR UPDATE), então nada é liquidado duas vezes.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { parseSimBet } from '../_shared/simBet.ts';
import { pickSettlementSpin, STALE_MS, RESULT_WINDOW_MS } from './reconcile.ts';

Deno.serve(async (request) => {
  const authFailure = authenticateCronRequest(request);
  if (authFailure) return authFailure;
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const cutoff = new Date(Date.now() - STALE_MS).toISOString();
  const { data: bets, error } = await db.from('iautobet_simulated_real_bets')
    .select('bet_id,roleta,stake,legs,created_at').eq('status', 'accepted').lt('created_at', cutoff).limit(50);
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  const out: unknown[] = [];
  for (const b of bets ?? []) {
    const legs = Array.isArray(b.legs) ? b.legs : [];
    const chips = legs.reduce((s: number, l: { chips?: unknown }) => s + (Number(l?.chips) || 0), 0);
    const bet = chips > 0 ? parseSimBet(legs, Number(b.stake) / chips, b.roleta) : null;
    const { data: mesa } = await db.from('roleta_mesas').select('name').eq('gateway_roulette', b.roleta).limit(1).maybeSingle();
    let spin = null;
    if (bet && mesa?.name && Math.abs(bet.stake - Number(b.stake)) < 0.005) {
      const until = new Date(new Date(b.created_at).getTime() + RESULT_WINDOW_MS).toISOString();
      const { data: rows } = await db.from('roleta_resultados').select('id,numero,round_id,created_at').eq('roleta', mesa.name)
        .gt('created_at', b.created_at).lte('created_at', until).order('created_at', { ascending: true }).limit(1);
      spin = pickSettlementSpin(rows ?? []);
    }
    if (bet && spin) {
      const { data } = await db.rpc('sim_real_settle_bet', { p_bet_id: b.bet_id, p_numero: spin.numero, p_round_id: spin.roundId, p_gross: bet.grossFor(spin.numero) });
      out.push({ bet_id: b.bet_id, action: 'settled', numero: spin.numero, ...data });
    } else {
      const { data } = await db.rpc('sim_real_void_bet', { p_bet_id: b.bet_id });
      out.push({ bet_id: b.bet_id, action: 'void', ...data });
    }
  }
  return Response.json({ ok: true, processed: out });
});
