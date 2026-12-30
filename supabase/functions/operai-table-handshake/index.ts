// redeploy 2026-12-15: pega o roteamento Real Simulado por conta (_shared/betService.ts)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { resolveBetService, resolveBetServiceFor } from '../_shared/betService.ts';
import { NativeBetSocket, type NativeFrame } from '../_shared/nativeBetSocket.ts';

// Non-betting table check: join a Real table with an idle connected 1win account,
// wait for 1win to confirm onTable for that exact game, leave, and only then
// refresh real_handshake_confirmed_at. No bet frame is ever sent here.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function sameTable(frame: NativeFrame, roleta: string) {
  const t = frame.game ?? frame.roleta ?? frame.roulette ?? frame.table ?? frame.gateway_roulette;
  return typeof t === 'string' && t === roleta;
}

async function probe(url: string, email: string, roleta: string) {
  const socket = new WebSocket(url);
  socket.binaryType = 'arraybuffer';
  const session = new NativeBetSocket(socket, 'handshake');
  const op = async (on: boolean) => {
    const id = `hs-${on ? 'on' : 'off'}-${crypto.randomUUID()}`;
    session.send({ id, email, roleta, action: 'operate', inOperation: on });
    const status = await session.wait(f => f.id === id, 15_000, on ? 'table_not_confirmed' : 'operation_response_timeout');
    if (status.ok === false || status.error != null) throw new Error(String(status.error ?? 'operation_rejected'));
    const table = status.game ?? status.roleta ?? status.roulette ?? status.table ?? status.gateway_roulette;
    if (table != null && !sameTable(status, roleta)) throw new Error('table_mismatch');
    if (on && status.onTable !== true) {
      await session.wait(f => f.type === 'status' && f.onTable === true && f.email === email && sameTable(f, roleta), 30_000, 'table_not_confirmed');
    }
  };
  try {
    await session.open();
    await op(false);
    await op(true);
    return true;
  } finally {
    try { await op(false); } catch { /* best effort leave */ }
    try { socket.close(); } catch { /* closed */ }
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const token = req.headers.get('x-handshake-token') ?? '';
  const { data: secret } = await db.from('iautobet_runtime_secrets').select('value').eq('name', 'table_handshake_token').maybeSingle();
  if (!secret?.value || token.length < 32 || token !== secret.value) return json({ error: 'forbidden' }, 403);

  const body = await req.json().catch(() => ({})) as { force?: boolean; first_table?: string };
  try { resolveBetService(null, null); } catch { return json({ error: 'service_not_configured' }, 503); }

  // First validation is allowed only for explicitly reviewed exact mappings.
  const FIRST_VALIDATION: Record<string, string> = {
    Speed_Roulette_1: 'v_pragmatic:speedroulette1',
    Speed_Roulette_2: 'v_pragmatic:speedroulette2',
    Roulette_Azure: 'v_pragmatic:roulette1',
    Roleta_Brasileira: 'v_pragmatic:1winportugueseroulette',
  };
  const freshFeed = new Date(Date.now() - 15 * 60_000).toISOString();
  let tables: { external_id: string; gateway_roulette: string | null }[] | null;
  if (body.first_table) {
    const gw = FIRST_VALIDATION[body.first_table];
    if (!gw) return json({ error: 'table_not_reviewed' }, 400);
    ({ data: tables } = await db.from('roleta_mesas')
      .select('external_id,gateway_roulette')
      .eq('provider', 'pragmatic').eq('external_id', body.first_table).eq('gateway_roulette', gw)
      .eq('catalog_supported', true).neq('status', 'offline')
      .gte('feed_confirmed_at', freshFeed));
  } else {
    // Only tables already proven once are refreshed; new tables still need a manual review.
    const staleBefore = new Date(Date.now() - (body.force ? 0 : 24 * 3600_000)).toISOString();
    ({ data: tables } = await db.from('roleta_mesas')
      .select('external_id,gateway_roulette')
      .eq('catalog_supported', true).neq('status', 'offline')
      .not('gateway_roulette', 'is', null).not('real_handshake_confirmed_at', 'is', null)
      .gte('feed_confirmed_at', freshFeed)
      .lt('real_handshake_confirmed_at', staleBefore));
  }
  if (!tables?.length) return json({ checked: [] });

  // Idle accounts only: connected, Real off, no active operation.
  const [{ data: accounts }, { data: realOn }, { data: locks }] = await Promise.all([
    db.from('iautobet_accounts').select('user_id,username').eq('house', '1win').eq('connected', true)
      .order('balance_confirmed_at', { ascending: false, nullsFirst: false }).limit(20),
    db.from('iautobet_bot_settings').select('user_id').eq('mode', 'real').eq('enabled', true),
    db.from('iautobet_native_execution_locks').select('user_id').eq('active', true),
  ]);
  const busy = new Set([...(realOn ?? []), ...(locks ?? [])].map(r => r.user_id));
  const idle = (accounts ?? []).filter(a => a.username && !a.username.includes('#') && !busy.has(a.user_id));

  const checked: { table: string; ok: boolean; error?: string }[] = [];
  for (const t of tables) {
    let done = false; let lastError = 'no_idle_account';
    for (const acc of idle.slice(0, 3)) {
      const email = acc.username.trim().toLowerCase();
      const lockId = crypto.randomUUID();
      const { error: lockError } = await db.from('iautobet_native_execution_locks').insert({
        user_id: acc.user_id, account_email: email, bet_id: lockId, roulette: t.gateway_roulette, phase: 'handshake',
      });
      if (lockError) { lastError = 'account_busy'; continue; }
      try {
        // Each account is probed on its own service (support account → betsvc-next, no fallback).
        const svcUrl = (await resolveBetServiceFor(db, acc.user_id, { user_id: acc.user_id, username: acc.username })).betUrl;
        await probe(svcUrl.toString(), email, t.gateway_roulette!);
        await db.from('roleta_mesas').update({ real_handshake_confirmed_at: new Date().toISOString() }).eq('external_id', t.external_id);
        done = true;
      } catch (e) {
        lastError = e instanceof Error ? e.message : 'probe_failed';
      } finally {
        await db.from('iautobet_native_execution_locks').update({ active: false, phase: 'handshake_done' }).eq('bet_id', lockId);
      }
      if (done) break;
    }
    checked.push(done ? { table: t.external_id, ok: true } : { table: t.external_id, ok: false, error: lastError });
    console.log('table handshake', t.external_id, done ? 'ok' : lastError);
  }
  return json({ checked });
});
