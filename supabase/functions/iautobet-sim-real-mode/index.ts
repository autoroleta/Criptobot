// redeploy 2026-12-15: pega o roteamento Real Simulado por conta (_shared/betService.ts)
// Liga/desliga o modo Real Simulado (só a conta autorizada). Nunca envia apostas.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { admin, requireUser } from '../_shared/iautobetCore.ts';
import { resolveBetServiceFor, isSimulatedRealAccount, SIM_REAL_EMAIL } from '../_shared/betService.ts';
import { canUseExtension, EXTENSION_LABEL, extensionKeyHash, newExtensionKey } from '../_shared/extensionKey.ts';

const reply = (data: Record<string, unknown>, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
const ROUTING_DEPLOYED = true as boolean;
const Body = z.object({ action: z.enum(['status', 'enable', 'disable', 'reset_session', 'extension_status', 'extension_create', 'extension_revoke']) });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);
  const db = admin();
  let user;
  try { user = await requireUser(req, db); } catch { return reply({ error: 'auth_unavailable' }, 503); }
  if (!user) return reply({ error: 'auth_required' }, 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ error: parsed.error.flatten().fieldErrors }, 400);
  const { action } = parsed.data;

  // A permissão da extensão não concede controle sobre o modo nem a banca.
  if (action === 'extension_status' || action === 'extension_create' || action === 'extension_revoke') {
    try {
      if (!await canUseExtension(db, user.id)) return reply({ error: 'forbidden' }, 403);
    } catch { return reply({ error: 'auth_unavailable' }, 503); }
    if (action === 'extension_revoke') {
      const now = new Date().toISOString();
      const { error } = await db.from('iautobet_bot_keys')
        .update({ is_active: false, revoked_at: now, updated_at: now })
        .eq('user_id', user.id).eq('label', EXTENSION_LABEL).eq('is_active', true).is('revoked_at', null);
      return error ? reply({ error: 'save_failed' }, 500) : reply({ ok: true });
    }
    const sim = await db.from('iautobet_simulated_real_mode').select('enabled,balance').eq('user_id', user.id).maybeSingle();
    if (sim.error) return reply({ error: 'state_unavailable' }, 503);
    const enabled = sim.data?.enabled === true;
    if (action === 'extension_status') {
      const key = await db.from('iautobet_bot_keys').select('label,revoked_at,last_seen_at')
        .eq('user_id', user.id).eq('is_active', true).maybeSingle();
      if (key.error) return reply({ error: 'state_unavailable' }, 503);
      const extension = !key.data ? 'none' : key.data.label === EXTENSION_LABEL && !key.data.revoked_at ? 'active' : 'conflict';
      const balance = sim.data?.balance == null ? null : Number(sim.data.balance);
      return reply({
        ok: true, enabled, extension, last_seen_at: extension === 'active' ? key.data?.last_seen_at : null,
        balance: enabled && balance != null && Number.isFinite(balance) && balance >= 0 ? balance : null,
      });
    }
    if (!enabled) return reply({ error: 'sim_off' }, 409);
    const key = newExtensionKey();
    // The unique active-key index protects any existing integration. Never replace it implicitly.
    const { error } = await db.from('iautobet_bot_keys').insert({
      user_id: user.id, label: EXTENSION_LABEL, key_hash: await extensionKeyHash(key), is_active: true,
    });
    if (error) return error.code === '23505' ? reply({ error: 'key_exists' }, 409) : reply({ error: 'save_failed' }, 500);
    return reply({ ok: true, key });
  }

  const { data: acc } = await db.from('iautobet_accounts').select('user_id,username,connected').eq('user_id', user.id).eq('house', '1win').maybeSingle();
  if (!isSimulatedRealAccount(user.id, acc)) return reply({ error: 'forbidden' }, 403);
  const { data: mode } = await db.from('iautobet_simulated_real_mode').select('enabled,start_balance,balance,enabled_at').eq('user_id', user.id).maybeSingle();
  const owner = user.email?.trim().toLowerCase() === SIM_REAL_EMAIL;
  if (action === 'status') {
    const key = owner ? await db.from('iautobet_bot_keys').select('label,revoked_at')
      .eq('user_id', user.id).eq('is_active', true).maybeSingle() : null;
    const extension = !key || key.error ? null : !key.data ? 'none'
      : key.data.label === EXTENSION_LABEL && !key.data.revoked_at ? 'active' : 'conflict';
    return reply({ ok: true, mode: mode ?? { enabled: false }, extension });
  }

  // Só troca com o Real desligado e sem aposta/trava aberta.
  const [bot, lock] = await Promise.all([
    db.from('iautobet_bot_settings').select('enabled').eq('user_id', user.id).eq('mode', 'real').maybeSingle(),
    db.from('iautobet_native_execution_locks').select('bet_id').eq('user_id', user.id).eq('active', true).limit(1).maybeSingle(),
  ]);
  if (bot.error || lock.error) return reply({ error: 'state_unavailable' }, 503);
  if (action !== 'reset_session' && bot.data?.enabled) return reply({ error: 'real_bot_on' }, 409);
  if (lock.data) return reply({ error: 'open_real_bet' }, 409);
  // Aposta simulada ainda aberta: a banca não pode ser trocada até ela ser liquidada ou estornada.
  const open = await db.from('iautobet_simulated_real_bets').select('bet_id').eq('user_id', user.id).eq('status', 'accepted').limit(1).maybeSingle();
  if (open.error) return reply({ error: 'state_unavailable' }, 503);
  if (open.data) return reply({ error: 'open_simulated_bet' }, 409);

  if (action === 'reset_session') {
    // Só reinicia o resumo da sessão Real: nova hora de início e base = banca simulada atual.
    // Não mexe na banca, nas apostas nem no histórico. Só com o modo simulado ligado.
    if (!mode?.enabled) return reply({ error: 'sim_off' }, 409);
    const base = Number(mode.balance);
    if (!Number.isFinite(base) || base < 0) return reply({ error: 'state_unavailable' }, 503);
    const at = new Date().toISOString();
    const { data: row, error } = await db.from('iautobet_bot_settings')
      .update({ session_started_at: at, starting_balance: base, stop_reason: null, stopped_at: null, stopped_balance: null, updated_at: at })
      .eq('user_id', user.id).eq('mode', 'real').select('user_id').maybeSingle();
    if (error) return reply({ error: 'save_failed' }, 500);
    if (!row) return reply({ error: 'no_real_session' }, 409);
    return reply({ ok: true, session_started_at: at, starting_balance: base });
  }

  // Saldo REAL, só leitura, pelo serviço normal.
  let real: number | null = null;
  try {
    const svc = await resolveBetServiceFor(db, user.id, acc, 'connect');
    const r = await fetch(svc.balanceUrl(acc!.username!), { signal: AbortSignal.timeout(8_000) });
    const b = await r.json().catch(() => null);
    const v = b?.balance ?? b?.data?.balance;
    if (r.ok && b?.ok === true && typeof v === 'number' && Number.isFinite(v) && v >= 0 && (!b.currency || b.currency === 'BRL'))
      real = Math.floor(v * 100 + 1e-9) / 100;
  } catch { real = null; }

  const now = new Date().toISOString();
  if (action === 'enable') {
    // Trava até o execute-1win-bet com a nova rota ser implantado: antes disso, ligar
    // o modo faria apostas irem ao serviço REAL. Remover junto com a implantação.
    if (ROUTING_DEPLOYED !== true) return reply({ error: 'routing_not_deployed' }, 409);
    if (real == null) return reply({ error: 'balance_unconfirmed' }, 503);
    const { error } = await db.from('iautobet_simulated_real_mode').upsert({ user_id: user.id, enabled: true, start_balance: real, balance: real, enabled_at: now, updated_at: now }, { onConflict: 'user_id' });
    if (error) return reply({ error: 'save_failed' }, 500);
    // Marca o reinício da banca para o histórico não mostrar um salto sem explicação.
    await db.from('iautobet_simulated_real_resets').insert({ user_id: user.id, reset_at: now, previous_balance: mode?.balance ?? null, start_balance: real });
    return reply({ ok: true, enabled: true, start_balance: real });
  }
  const { error } = await db.from('iautobet_simulated_real_mode').update({ enabled: false, updated_at: now }).eq('user_id', user.id);
  if (error) return reply({ error: 'save_failed' }, 500);
  // Volta a mostrar o saldo real (o simulado foi gravado no cache durante o modo).
  if (real != null) await db.from('iautobet_accounts').update({ last_balance: real, balance_confirmed_at: now, last_check_at: now, updated_at: now }).eq('user_id', user.id).eq('house', '1win');
  return reply({ ok: true, enabled: false, real_balance: real });
});
