// redeploy 2026-12-15: pega o roteamento Real Simulado por conta (_shared/betService.ts)
import { resolveBetService, resolveBetServiceFor, BetServiceError } from '../_shared/betService.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { admin, requireUser } from '../_shared/iautobetCore.ts';

const reply = (data: Record<string, unknown>, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

// The login service uses uuid.uuid4().hex (32 hex characters, without dashes).
const uuid = /^[0-9a-f]{32}$/;
const encoder = new TextEncoder();
async function jobSignature(key: string, userId: string, jobId: string, email: string, expiry: number) {
  const cryptoKey = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(`${userId}:${jobId}:${email}:${expiry}`)));
  return Array.from(mac, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function verifiedJob(key: string, userId: string, input: Record<string, unknown>) {
  const { jobId, email, expiry, signature } = input;
  if (typeof jobId !== 'string' || !uuid.test(jobId) || typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      typeof expiry !== 'number' || !Number.isSafeInteger(expiry) || expiry < Date.now() || expiry > Date.now() + 5 * 60_000 ||
      typeof signature !== 'string' || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const expected = await jobSignature(key, userId, jobId, email, expiry);
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return difference === 0;
}

// The password is only forwarded to the session service. Never persist it or
// include it in errors, logs, or a response to the browser.

// Every login failure gets a trace here. Until now only the balance-stage
// failures (connect_balance_unavailable/unconfirmed) were logged; a failure
// at the login stage itself (login_failed/login_unconfirmed/login_timeout/
// service_*) left zero rows anywhere, so a user's failed attempt was
// undiagnosable after the fact. This closes that gap.
async function logLoginAttempt(db: ReturnType<typeof admin>, email: string, reason: string) {
  await db.from('operai_1win_login_attempts').insert({ attempt_key: `fail:${email}`, succeeded: false, reason: reason.slice(0, 200) });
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
  const db = admin();
  let user;
  try { user = await requireUser(req, db); }
  catch { return reply({ error: 'auth_unavailable' }, 503); }
  if (!user) return reply({ error: 'auth_required' }, 401);
  const input = await req.json().catch(() => null);
  if (input?.action === 'diagnose') {
    const wsBase = Deno.env.get('BETSVC_WS_URL');
    if (!wsBase || !/^wss?:\/\//.test(wsBase)) return reply({ login: 'not_configured', balance: 'not_configured' });
    const base = new URL(wsBase.replace(/^ws/, 'http'));
    if (!['187.77.240.224', 'localhost', '127.0.0.1'].includes(base.hostname)) return reply({ login: 'not_authorized', balance: 'not_authorized' });
    const loginHealth = new URL(base);
    loginHealth.port = '7429';
    loginHealth.pathname = '/health';
    loginHealth.search = '';
    const balanceHealth = new URL(base);
    balanceHealth.pathname = '/healthz';
    balanceHealth.search = '';
    const check = async (url: URL) => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
        await response.text();
        return response.ok ? 'reachable' : 'unavailable';
      }
      catch { return 'unreachable'; }
    };
    const [login, balance] = await Promise.all([check(loginHealth), check(balanceHealth)]);
    return reply({ login, balance });
  }
  if (input?.action === 'status') {
    // Release a lock stuck "connecting" whose bet was provably never sent, so it cannot block Real forever.
    const { data: acct } = await db.from('iautobet_accounts').select('username').eq('user_id', user.id).eq('house', '1win').maybeSingle();
    if (acct?.username) await db.rpc('sweep_stuck_iautobet_native_connecting', { p_email: acct.username });
    // Scoped to this one account: retry the same reconciliation the "Reconsultar
    // operação" button runs, using only evidence already confirmed by 1win.
    // Runs here (and before a new entry in execute-1win-bet) instead of a global
    // sweep, so no other account is ever touched and new entries unblock as soon
    // as this account is checked, without requiring a manual click.
    await db.rpc('auto_reconcile_iautobet_stuck_native_real_bet', { p_user_id: user.id });
    const [account, access, release, recentSignal, unresolved] = await Promise.all([
      db.from('iautobet_accounts').select('username,last_balance,balance_confirmed_at,connected').eq('user_id', user.id).eq('house', '1win').maybeSingle(),
      db.from('iautobet_real_access').select('enabled').eq('user_id', user.id).maybeSingle(),
      db.from('iautobet_runtime_secrets').select('name').eq('name', 'native_real_release').eq('value', 'enabled').maybeSingle(),
      db.from('iautobet_signal_queue').select('total_stake,expires_at,gateway_request_id,acked_at')
        .eq('user_id', user.id).not('gateway_roulette', 'is', null)
        .gte('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle(),
      db.from('iautobet_native_execution_locks').select('phase,created_at')
        .eq('user_id', user.id).eq('active', true).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (account.error || access.error || release.error || recentSignal.error || unresolved.error) return reply({ error: 'status_unavailable' }, 503);
    const stake = Number(recentSignal.data?.total_stake);
    const balance = Number(account.data?.last_balance);
    const blockedStake = recentSignal.data && !recentSignal.data.gateway_request_id && !recentSignal.data.acked_at &&
      Number.isFinite(stake) && Number.isFinite(balance) && stake > balance ? stake : null;
    // Real Simulado ativo: o saldo exibido já vem do simulado, ignorando a 1win.
    const { data: simMode } = await db.from('iautobet_simulated_real_mode').select('enabled,balance').eq('user_id', user.id).maybeSingle();
    const shownBalance = simMode?.enabled === true
      ? Math.floor(Number(simMode.balance) * 100 + 1e-9) / 100
      : (account.data?.last_balance ?? null);
    return reply({ connected: Boolean(account.data?.connected), email: account.data?.username ?? null,
      balance: shownBalance, balanceConfirmedAt: account.data?.balance_confirmed_at ?? null,
      authorized: access.data?.enabled === true, released: Boolean(release.data), blockedStake,
      unresolvedBet: Boolean(unresolved.data), reconciliationRequired: unresolved.data?.phase === 'reconciliation_required' });
  }
  if (input?.action === 'recheck') {
    const { data: lock, error: lockError } = await db.from('iautobet_native_execution_locks')
      .select('bet_id,phase,created_at').eq('user_id', user.id).eq('active', true)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (lockError) return reply({ error: 'recheck_unavailable' }, 503);
    if (!lock) return reply({ resolved: true, status: 'clear' });
    const { data: signal, error: signalError } = await db.from('iautobet_signal_queue')
      .select('signal_id,gateway_result').eq('user_id', user.id)
      .eq('gateway_request_id', lock.bet_id).maybeSingle();
    if (signalError) return reply({ error: 'recheck_unavailable' }, 503);
    const evidence = signal?.gateway_result as Record<string, unknown> | null;
    if (!signal || !['win', 'loss'].includes(String(evidence?.result ?? ''))) {
      return reply({ resolved: false, status: 'awaiting_provider_result' });
    }
    const { data: recovered, error: recoveryError } = await db.rpc('recover_iautobet_native_real_bet', {
      p_signal_id: signal.signal_id,
    });
    if (recoveryError || recovered?.ok !== true) {
      return reply({ resolved: false, status: 'reconciliation_required' });
    }
    return reply({ resolved: true, status: recovered?.duplicate ? 'already_settled' : 'settled' });
  }
  if (input?.action === 'disconnect') {
    // Never drop the link while a bet awaits its 1win result.
    const { data: lock, error: lockError } = await db.from('iautobet_native_execution_locks')
      .select('bet_id').eq('user_id', user.id).eq('active', true).limit(1).maybeSingle();
    if (lockError) return reply({ error: 'disconnect_unavailable' }, 503);
    if (lock) return reply({ error: 'bet_in_progress' }, 409);
    const now = new Date().toISOString();
    const { error: saveError } = await db.from('iautobet_accounts').update({
      connected: false, balance_confirmed_at: null, updated_at: now,
    }).eq('user_id', user.id).eq('house', '1win');
    if (saveError) return reply({ error: 'disconnect_failed' }, 503);
    return reply({ connected: false });
  }
  if (input?.action === 'balance') {
    // Real Simulado ativo: o saldo mostrado é SEMPRE o simulado, ignorando por completo a 1win
    // (não depende da conexão com a corretora). Login/conexão seguem reais em outras ações.
    const { data: simMode } = await db.from('iautobet_simulated_real_mode').select('enabled,balance').eq('user_id', user.id).maybeSingle();
    if (simMode?.enabled === true) {
      const simAmount = Math.floor(Number(simMode.balance) * 100 + 1e-9) / 100;
      const simCheckedAt = new Date().toISOString();
      await db.from('iautobet_accounts').update({
        last_balance: simAmount, balance_confirmed_at: simCheckedAt, last_check_at: simCheckedAt, updated_at: simCheckedAt,
      }).eq('user_id', user.id).eq('house', '1win');
      return reply({ connected: true, balance: simAmount, currency: 'BRL', balanceConfirmedAt: simCheckedAt });
    }
    const { data: account, error: accountError } = await db.from('iautobet_accounts')
      .select('username,connected,balance_confirmed_at').eq('user_id', user.id).eq('house', '1win').maybeSingle();
    if (accountError) return reply({ error: 'account_unavailable' }, 503);
    if (!account?.connected || !account.balance_confirmed_at || !account.username) return reply({ error: 'login_required' }, 409);
    let balance: URL;
    try { balance = (await resolveBetServiceFor(db, user.id, { user_id: user.id, username: account.username }, 'balance')).balanceUrl(account.username); }
    catch (e) { return reply({ error: e instanceof BetServiceError ? e.message : 'service_not_configured' }, 503); }
    let balanceResult: Response;
    try { balanceResult = await fetch(balance, { signal: AbortSignal.timeout(10_000) }); }
    catch { return reply({ error: 'balance_service_unavailable' }, 503); }
    const text = await balanceResult.text();
    const body = (() => { try { return JSON.parse(text); } catch { return null; } })();
    if (!balanceResult.ok) { console.error('balance_refresh_http', balanceResult.status, text.slice(0, 300)); return reply({ error: 'balance_unavailable' }, 502); }
    const rawBalance = body?.balance ?? body?.data?.balance;
    if (body?.ok !== true || typeof rawBalance !== 'number' || !Number.isFinite(rawBalance) || rawBalance < 0 ||
        (body.currency && body.currency !== 'BRL')) { console.error('balance_refresh_unconfirmed', text.slice(0, 300)); return reply({ error: 'balance_unconfirmed' }, 502); }
    const amount = Math.floor(rawBalance * 100 + 1e-9) / 100;
    const checkedAt = new Date().toISOString();
    const { error: saveError } = await db.from('iautobet_accounts').update({
      last_balance: amount, balance_confirmed_at: checkedAt, last_check_at: checkedAt, updated_at: checkedAt,
    }).eq('user_id', user.id).eq('house', '1win').eq('username', account.username).eq('connected', true);
    if (saveError) return reply({ error: 'account_save_failed' }, 503);
    return reply({ connected: true, balance: amount, currency: 'BRL', balanceConfirmedAt: checkedAt });
  }
  if (input?.action === 'poll') {
    const apiKey = Deno.env.get('BETSVC_API_KEY');
    const wsBase = Deno.env.get('BETSVC_WS_URL');
    if (!apiKey || !wsBase || !/^wss?:\/\//.test(wsBase)) return reply({ error: 'service_not_configured' }, 503);
    const base = new URL(wsBase.replace(/^ws/, 'http'));
    if (!['187.77.240.224', 'localhost', '127.0.0.1'].includes(base.hostname)) return reply({ error: 'service_not_authorized' }, 503);
    if (!await verifiedJob(apiKey, user.id, input)) return reply({ error: 'invalid_login_job' }, 403);
    const loginStatus = new URL(base);
    loginStatus.port = '7429';
    loginStatus.pathname = `/login/${input.jobId}`;
    loginStatus.search = '';
    let statusResult: Response;
    let statusText = '';
    try { statusResult = await fetch(loginStatus, { signal: AbortSignal.timeout(8_000) }); statusText = await statusResult.text(); }
    catch (e) { await logLoginAttempt(db, String(input.email), `login_service_unavailable:${e instanceof Error ? e.name : 'unknown'}`); return reply({ error: 'login_service_unavailable' }, 503); }
    const statusBody = (() => { try { return JSON.parse(statusText); } catch { return null; } })();
    if (!statusResult.ok || statusBody?.ok !== true) {
      await logLoginAttempt(db, String(input.email), `login_failed:${statusResult.status}:${statusText.slice(0, 160)}`);
      return reply({ error: 'login_failed' }, 502);
    }
    if (statusBody.status === 'queued' || statusBody.status === 'running') return reply({ pending: true,
      jobId: input.jobId, email: input.email, expiry: input.expiry, signature: input.signature });
    // A casa pede, aleatoriamente, um desafio de presenca humana (quebra-cabeca).
    // O login NAO falhou: a sessao segue viva no servidor, com as credenciais ja
    // preenchidas, esperando o usuario arrastar a peca na janela visual. So e
    // repassada uma URL do proprio proxy de conexao (allowlist), nunca um host
    // arbitrario vindo da resposta.
    if (statusBody.status === 'awaiting_human') {
      const rawUrl = typeof statusBody.challenge?.vnc_url === 'string' ? statusBody.challenge.vnc_url : '';
      const allowedHosts = ['connect-operai.187-77-240-224.sslip.io', 'bacbominer.com.br'];
      let challengeUrl: string | null = null;
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === 'https:' && allowedHosts.includes(parsed.hostname)) challengeUrl = parsed.toString();
      } catch { /* URL invalida: segue sem janela */ }
      if (!challengeUrl) {
        await logLoginAttempt(db, String(input.email), 'login_challenge_url_invalid');
        return reply({ error: 'login_unconfirmed' }, 502);
      }
      const expiresIn = Number(statusBody.challenge?.expires_in);
      return reply({
        pending: true,
        challenge: { type: 'puzzle', vncUrl: challengeUrl, expiresIn: Number.isFinite(expiresIn) ? expiresIn : 240 },
        jobId: input.jobId, email: input.email, expiry: input.expiry, signature: input.signature,
      });
    }
    if (statusBody.status !== 'done') {
      await logLoginAttempt(db, String(input.email), `login_unconfirmed:${statusResult.status}:${statusText.slice(0, 160)}`);
      return reply({ error: 'login_unconfirmed' }, 502);
    }
    let balance: URL;
    try { balance = (await resolveBetServiceFor(db, user.id, { user_id: user.id, username: String(input.email) })).balanceUrl(String(input.email)); }
    catch (e) { return reply({ error: e instanceof BetServiceError ? e.message : 'service_not_configured' }, 503); }
    let balanceResult: Response;
    try { balanceResult = await fetch(balance, { signal: AbortSignal.timeout(10_000) }); }
    catch { return reply({ error: 'balance_service_unavailable' }, 503); }
    const balanceText = await balanceResult.text();
    const balanceBody = (() => { try { return JSON.parse(balanceText); } catch { return null; } })();
    const note = (reason: string) => db.from('operai_1win_login_attempts').insert({ attempt_key: `fail:${input.email}`, succeeded: false,
      reason: `${reason}:${balanceResult.status}:${balanceText.slice(0, 200)}` });
    if (!balanceResult.ok) { await note('connect_balance_unavailable'); return reply({ error: 'balance_unavailable' }, 502); }
    // The betsvc /balance endpoint returns a decimal amount in the account
    // currency (not integer cents). Only accept explicit successful responses.
    const rawBalance = balanceBody?.balance ?? balanceBody?.data?.balance;
    if (balanceBody?.ok !== true || typeof rawBalance !== 'number' ||
        !Number.isFinite(rawBalance) || rawBalance < 0 ||
        (balanceBody.currency && balanceBody.currency !== 'BRL')) {
      await note('connect_balance_unconfirmed');
      return reply({ error: 'balance_unconfirmed' }, 502);
    }
    const amount = Math.floor(rawBalance * 100 + 1e-9) / 100;
    const { error } = await db.from('iautobet_accounts').upsert({
      user_id: user.id, house: '1win', username: input.email, connected: true,
      // onewin_id is no longer taken from the betting service (internal number, not the 1win profile ID).
      last_balance: amount, currency: 'BRL', last_check_at: new Date().toISOString(),
      balance_confirmed_at: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (error) {
      // One OperAI user per 1win account: the unique (house, lower(username))
      // index rejects a 1win account already linked to another OperAI user.
      const linkedElsewhere = error.code === '23505';
      await db.from('operai_1win_login_attempts').insert({ attempt_key: `fail:${input.email}`, succeeded: false,
        reason: `connect_save_failed:${error.code ?? ''}:${(error.message ?? '').slice(0, 160)}` });
      return reply({ error: linkedElsewhere ? 'account_linked_elsewhere' : 'account_save_failed' }, linkedElsewhere ? 409 : 503);
    }
    await vincularLead(db, user.id);
    return reply({ connected: true, balance: amount, currency: 'BRL' });
  }
  if (!input || typeof input !== 'object') return reply({ error: 'invalid_credentials' }, 400);
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = input.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      typeof password !== 'string' || password.length < 6 || password.length > 256) {
    return reply({ error: 'invalid_credentials' }, 400);
  }
  const apiKey = Deno.env.get('BETSVC_API_KEY');
  const wsBase = Deno.env.get('BETSVC_WS_URL');
  if (!apiKey || !wsBase || !/^wss?:\/\//.test(wsBase)) return reply({ error: 'service_not_configured' }, 503);
  const base = new URL(wsBase.replace(/^ws/, 'http'));
  if (!['187.77.240.224', 'localhost', '127.0.0.1'].includes(base.hostname)) return reply({ error: 'service_not_authorized' }, 503);
  const login = new URL(base);
  login.port = '7429';
  login.pathname = '/login';
  login.search = '';
  // The login worker opens a browser and can take minutes. Enqueue once; only
  // the short status polls follow. Never repeat a possibly running login.
  let loginResult: Response;
  try {
    login.searchParams.set('async', 'true');
    loginResult = await fetch(login, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    const kind = error instanceof Error && error.name === 'TimeoutError' ? 'login_timeout' : 'login_service_unavailable';
    console.error('native_connect login transport', error instanceof Error ? error.name : 'unknown');
    await logLoginAttempt(db, email, `${kind}:${error instanceof Error ? error.name : 'unknown'}`);
    return reply({ error: kind, message: 'O serviço de login da 1win não concluiu a confirmação. Aguarde antes de tentar novamente. Nenhuma aposta foi enviada.' }, 503);
  }
  const loginText = await loginResult.text();
  if (!loginResult.ok) {
    await logLoginAttempt(db, email, `login_failed:${loginResult.status}:${loginText.slice(0, 160)}`);
    return reply({ error: 'login_failed', message: 'A 1win não recebeu este login. Nenhuma aposta foi enviada.' }, 502);
  }
  const loginBody = (() => { try { return JSON.parse(loginText); } catch { return null; } })();
  if (loginBody?.ok !== true || loginBody?.async !== true || typeof loginBody.job_id !== 'string' || !uuid.test(loginBody.job_id)) {
    await logLoginAttempt(db, email, `login_unconfirmed:${loginResult.status}:${loginText.slice(0, 160)}`);
    return reply({ error: 'login_unconfirmed', message: 'O serviço não confirmou o início do login. Nenhuma aposta foi enviada.' }, 502);
  }
  const expiry = Date.now() + 5 * 60_000;
  const signature = await jobSignature(apiKey, user.id, loginBody.job_id, email, expiry);
  return reply({ pending: true, jobId: loginBody.job_id, email, expiry, signature });
});