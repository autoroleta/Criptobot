// redeploy 2026-12-15: pega o roteamento Real Simulado por conta (_shared/betService.ts)
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { admin } from '../_shared/iautobetCore.ts';
import { resolveBetService, resolveBetServiceFor, BetServiceError } from '../_shared/betService.ts';

// Public sign-in with the 1win account. OperAI access is created only after the
// 1win login worker confirms the credentials AND the balance endpoint answers.
// The 1win password is only forwarded to the login worker; never stored/logged.
const reply = (data: Record<string, unknown>, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});
const uuid = /^[0-9a-f]{32}$/;
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const encoder = new TextEncoder();
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60_000;

async function hmac(key: string, text: string) {
  const k = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k, encoder.encode(text))), b => b.toString(16).padStart(2, '0')).join('');
}
const sign = (key: string, jobId: string, email: string, expiry: number) => hmac(key, `operai-1win-login:${jobId}:${email}:${expiry}`);

function service() {
  const apiKey = Deno.env.get('BETSVC_API_KEY');
  const wsBase = Deno.env.get('BETSVC_WS_URL');
  if (!apiKey || !wsBase || !/^wss?:\/\//.test(wsBase)) return null;
  const base = new URL(wsBase.replace(/^ws/, 'http'));
  if (!['187.77.240.224', 'localhost', '127.0.0.1'].includes(base.hostname)) return null;
  return { apiKey, base };
}


// 1win account id, when the login worker or /balance reports one.
const pickOnewinId = (...bodies: unknown[]): string | null => {
  for (const b of bodies) {
    if (!b || typeof b !== 'object') continue;
    const o = b as Record<string, unknown>;
    for (const src of [o, o.data, o.result, o.user, o.profile, (o.data as Record<string, unknown> | undefined)?.user]) {
      if (!src || typeof src !== 'object') continue;
      const s = src as Record<string, unknown>;
      for (const k of ['onewin_id', 'user_id', 'userId', 'player_id', 'playerId', 'account_id', 'accountId', 'client_id', 'clientId', 'id']) {
        const v = s[k];
        if ((typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) && v !== String(o.job_id ?? ''))) return String(v);
      }
    }
  }
  return null;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);
  // Desativado: só volta a funcionar com o segredo OPERAI_1WIN_LOGIN_ENABLED=true.
  if (Deno.env.get('OPERAI_1WIN_LOGIN_ENABLED') !== 'true') return reply({ error: 'login_disabled' }, 503);
  const db = admin();
  const input = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!input || typeof input !== 'object') return reply({ error: 'invalid_request' }, 400);
  const svc = service();
  if (!svc) return reply({ error: 'service_not_configured' }, 503);
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const ipKey = `ip:${await hmac(svc.apiKey, ip)}`;

  const fail = async (email: string, reason: string, status: number) => {
    if (email) await db.from('operai_1win_login_attempts').insert({ attempt_key: `fail:${email}`, succeeded: false, reason });
    return reply({ error: reason }, status);
  };

  if (input.action === 'poll') {
    const { jobId, email, expiry, signature } = input;
    if (typeof jobId !== 'string' || !uuid.test(jobId) || typeof email !== 'string' || !emailRe.test(email) ||
        typeof expiry !== 'number' || expiry < Date.now() || expiry > Date.now() + 5 * 60_000 ||
        typeof signature !== 'string' || !/^[0-9a-f]{64}$/.test(signature)) return reply({ error: 'invalid_login_job' }, 403);
    const expected = await sign(svc.apiKey, jobId, email, expiry);
    let diff = 0; for (let i = 0; i < 64; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
    if (diff !== 0) return reply({ error: 'invalid_login_job' }, 403);

    const status = new URL(svc.base); status.port = '7429'; status.pathname = `/login/${jobId}`; status.search = '';
    let res: Response;
    try { res = await fetch(status, { signal: AbortSignal.timeout(8_000) }); } catch { return fail(email, 'login_service_unavailable', 503); }
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.ok !== true) return fail(email, `login_failed:poll_http_${res.status}:${String(body?.error ?? body?.message ?? '').slice(0, 200)}`, 401);
    if (body.status === 'queued' || body.status === 'running') return reply({ pending: true, jobId, email, expiry, signature });
    if (body.status !== 'done') return fail(email, `login_failed:${String(body.status)}:${String(body?.error ?? body?.message ?? '').slice(0, 200)}`, 401);

    // Support account balance comes only from betsvc-next (no production fallback).
    const { data: known } = await db.from('iautobet_accounts').select('user_id,username').eq('house', '1win').ilike('username', email).maybeSingle();
    let bal: URL;
    try { bal = (await resolveBetServiceFor(db, known?.user_id ?? null, known ?? null)).balanceUrl(email); }
    catch (e) { return fail(email, e instanceof BetServiceError ? e.message : 'service_not_configured', 503); }
    let balRes: Response;
    try { balRes = await fetch(bal, { signal: AbortSignal.timeout(10_000) }); } catch { return fail(email, 'balance_service_unavailable', 503); }
    const balBody = balRes.ok ? await balRes.json().catch(() => null) : (await balRes.text(), null);
    const raw = balBody?.balance ?? balBody?.data?.balance;
    if (balBody?.ok !== true || typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || (balBody.currency && balBody.currency !== 'BRL'))
      return fail(email, `balance_unconfirmed:${balRes.status}:${JSON.stringify(balBody ?? null).slice(0, 200)}`, 502);
    const amount = Math.floor(raw * 100 + 1e-9) / 100;

    // Resolve the OperAI user: existing 1win link wins; else create/find by email.
    let userId: string | null = null;
    const { data: linked, error: linkErr } = await db.from('iautobet_accounts').select('user_id,username').eq('house', '1win').ilike('username', email).maybeSingle();
    if (linkErr) return reply({ error: 'account_unavailable' }, 503);
    if (linked) userId = linked.user_id;
    if (!userId) {
      const created = await db.auth.admin.createUser({ email, email_confirm: true, password: crypto.randomUUID() + crypto.randomUUID(), user_metadata: { source: '1win_login' } });
      if (created.data?.user) userId = created.data.user.id;
    }
    const link = await db.auth.admin.generateLink({ type: 'magiclink', email });
    const tokenHash = link.data?.properties?.hashed_token;
    if (link.error || !tokenHash || !link.data?.user) return reply({ error: 'access_unavailable' }, 503);
    if (userId && link.data.user.id !== userId) return fail(email, 'account_linked_elsewhere', 409);
    userId = link.data.user.id;

    const now = new Date().toISOString();
    const { error: saveErr } = await db.from('iautobet_accounts').upsert({
      user_id: userId, house: '1win', username: email, connected: true, last_balance: amount, currency: 'BRL',
      // onewin_id is no longer taken from the betting service (internal number, not the 1win profile ID).
      last_check_at: now, balance_confirmed_at: now, last_error: null, updated_at: now,
    }, { onConflict: 'user_id' });
    if (saveErr) return reply({ error: saveErr.code === '23505' ? 'account_linked_elsewhere' : 'account_save_failed' }, saveErr.code === '23505' ? 409 : 503);
    await db.from('autoroleta_profiles').upsert({ user_id: userId, email }, { onConflict: 'user_id', ignoreDuplicates: true });
    await db.from('operai_1win_login_attempts').insert([{ attempt_key: `email:${email}`, succeeded: true }, { attempt_key: ipKey, succeeded: true }]);
    await vincularLead(db, userId);

    // Login 1win confirmado (senha + saldo) também integra a conta: alternativa
    // quando a confirmação pelo ID falha. Marca a integração SEM conceder bônus
    // (o bônus de 30 dias foi REMOVIDO por decisão de produto, dez/2026).
    await db.from('operai_1win_id_integrations').upsert({ user_id: userId, onewin_profile_id: `login:${email}`, verified_at: now }, { onConflict: 'user_id' });
    return reply({ ok: true, tokenHash, email, balance: amount });
  }

  // start
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = input.password;
  if (!emailRe.test(email) || email.length > 254 || typeof password !== 'string' || password.length < 6 || password.length > 256)
    return reply({ error: 'invalid_credentials' }, 400);
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const emailKey = `email:${email}`;
  const { count, error: countErr } = await db.from('operai_1win_login_attempts').select('id', { count: 'exact', head: true })
    .in('attempt_key', [emailKey, ipKey]).eq('succeeded', false).gte('created_at', since);
  if (countErr) return reply({ error: 'service_unavailable' }, 503);
  if ((count ?? 0) >= MAX_FAILS * 2) return reply({ error: 'too_many_attempts' }, 429);
  await db.from('operai_1win_login_attempts').insert([{ attempt_key: emailKey }, { attempt_key: ipKey }]);

  const login = new URL(svc.base); login.port = '7429'; login.pathname = '/login'; login.search = '';
  login.searchParams.set('async', 'true');
  let res: Response;
  try {
    res = await fetch(login, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(10_000) });
  } catch { return fail(email, 'login_service_unavailable', 503); }
  if (!res.ok) { const t = await res.text(); return fail(email, `login_failed:start_http_${res.status}:${t.slice(0, 200)}`, 401); }
  const body = await res.json().catch(() => null);
  if (body?.ok !== true || body?.async !== true || typeof body.job_id !== 'string' || !uuid.test(body.job_id)) return reply({ error: 'login_unconfirmed' }, 502);
  const expiry = Date.now() + 5 * 60_000;
  return reply({ pending: true, jobId: body.job_id, email, expiry, signature: await sign(svc.apiKey, body.job_id, email, expiry) });
});
