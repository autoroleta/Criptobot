// redeploy 2026-12-15: pega o roteamento Real Simulado por conta (_shared/betService.ts)
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { admin, requireUser } from '../_shared/iautobetCore.ts';
import { resolveBetServiceFor, BetServiceError } from '../_shared/betService.ts';
import { verifyAndLinkOnewinId } from '../_shared/oneWinVerify.ts';

const reply = (data: Record<string, unknown>, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);
  const db = admin();
  let user;
  try { user = await requireUser(req, db); }
  catch { return reply({ error: 'auth_unavailable' }, 503); }
  if (!user) return reply({ error: 'auth_required' }, 401);

  const input = await req.json().catch(() => null);
  const proxyBase = Deno.env.get('ONEWIN_CONNECT_PROXY_URL');
  const proxyKey = Deno.env.get('ONEWIN_CONNECT_PROXY_KEY');
  if (!proxyBase || !proxyKey) return reply({ error: 'service_not_configured' }, 503);

  if (input?.action === 'start') {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return reply({ error: 'invalid_email' }, 400);
    }

    // So reaproveita uma sessao em cache se ESTE usuario ja vinculou essa
    // mesma conta 1win antes (prova de titularidade por historico, nao so
    // pelo e-mail digitado) -- evita que outro usuario reivindique uma
    // conexao que nao e dele.
    const { data: existingLink } = await db.from('iautobet_accounts')
      .select('username').eq('user_id', user.id).eq('house', '1win').eq('username', email).maybeSingle();

    if (existingLink) {
      try {
        const checkResult = await fetch(
          `${proxyBase.replace(/\/$/, '')}/api/external/onewin-connect/check?email=${encodeURIComponent(email)}`,
          { headers: { 'x-api-key': proxyKey }, signal: AbortSignal.timeout(10_000) }
        );
        const checkBody = await checkResult.json().catch(() => null);
        if (checkResult.ok && checkBody?.success && checkBody?.cached === true) {
          let balance: URL;
          try {
            balance = (await resolveBetServiceFor(db, user.id, { user_id: user.id, username: email })).balanceUrl(email);
          } catch (e) {
            return reply({ error: e instanceof BetServiceError ? e.message : 'service_not_configured' }, 503);
          }
          let balanceResult: Response;
          try { balanceResult = await fetch(balance, { signal: AbortSignal.timeout(10_000) }); }
          catch { return reply({ error: 'balance_service_unavailable' }, 503); }
          const balanceText = await balanceResult.text();
          const balanceBody = (() => { try { return JSON.parse(balanceText); } catch { return null; } })();
          if (balanceResult.ok) {
            const rawBalance = balanceBody?.balance ?? balanceBody?.data?.balance;
            if (balanceBody?.ok === true && typeof rawBalance === 'number' && Number.isFinite(rawBalance) && rawBalance >= 0 &&
                (!balanceBody.currency || balanceBody.currency === 'BRL')) {
              const amount = Math.floor(rawBalance * 100 + 1e-9) / 100;
              const { error } = await db.from('iautobet_accounts').upsert({
                user_id: user.id, house: '1win', username: email, connected: true,
                last_balance: amount, currency: 'BRL', last_check_at: new Date().toISOString(),
                balance_confirmed_at: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString(),
              }, { onConflict: 'user_id' });
              if (!error) return reply({ connected: true, balance: amount, currency: 'BRL' });
              const linkedElsewhere = error.code === '23505';
              return reply({ error: linkedElsewhere ? 'account_linked_elsewhere' : 'account_save_failed' }, linkedElsewhere ? 409 : 503);
            }
          }
          // Cache existia mas o saldo nao confirmou (ex: sessao expirou) --
          // cai para o fluxo normal de abrir a tela de login abaixo.
        }
      } catch {
        // Falha na checagem de cache nao deve travar o fluxo -- segue
        // para abrir a tela de login normalmente.
      }
    }

    let startResult: Response;
    try {
      // Device/viewport a partir do que o cliente informou (ou desktop por
      // padrao): a tela virtual do orquestrador nasce no tamanho certo
      // (celular real ou desktop), para a 1win servir o layout responsivo
      // correto -- sem isso, mobile veria uma pagina desktop encolhida.
      const device = input?.device === 'mobile' ? 'mobile' : 'desktop';
      // Tamanho real da tela do usuario (so faz sentido no desktop): o
      // orquestrador usa isso para nascer a tela virtual quase do tamanho
      // da tela do usuario em vez de um 1260x760 fixo, para o VNC preencher
      // quase tudo (o resize=scale do noVNC letterboxa quando a proporcao
      // não bate). Clampa aqui tambem -- o orquestrador clampa de novo, mas
      // nao custa nao mandar lixo.
      const clampInt = (v: unknown, lo: number, hi: number) => {
        const n = Math.round(Number(v));
        return Number.isFinite(n) ? Math.min(Math.max(n, lo), hi) : 0;
      };
      const width = device === 'desktop' ? clampInt(input?.width, 1024, 1920) : 0;
      const height = device === 'desktop' ? clampInt(input?.height, 700, 1080) : 0;
      startResult = await fetch(`${proxyBase.replace(/\/$/, '')}/api/connect/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': proxyKey },
        body: JSON.stringify({ email, device, width, height, public_base: proxyBase.replace(/\/$/, '') }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (e) {
      // O builder do supabase-js só implementa `.then`, não `.catch` -- chamar
      // `.catch` direto nele derruba este handler com um TypeError e mascara
      // o erro real do fetch (visto em produção: vira um 500 sem corpo).
      try { await db.from('operai_1win_login_attempts').insert({
        attempt_key: `diag:${email}`,
        succeeded: false,
        reason: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
      }); } catch { /* diagnóstico é best-effort */ }
      return reply({ error: 'login_service_unavailable' }, 503);
    }
    const body = await startResult.json().catch(() => null);
    if (!startResult.ok || !body?.ok) {
      return reply({ error: body?.error || 'login_start_failed' }, 502);
    }
    return reply({ pending: true, sessionId: body.session_id, vncUrl: body.vnc_url, email, expiresIn: body.expires_in });
  }

  if (input?.action === 'poll') {
    const sessionId = typeof input.sessionId === 'string' ? input.sessionId : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (!sessionId || !email) return reply({ error: 'invalid_poll' }, 400);

    let statusResult: Response;
    try {
      statusResult = await fetch(`${proxyBase.replace(/\/$/, '')}/api/connect/status/${encodeURIComponent(sessionId)}`, {
        headers: { 'X-API-Key': proxyKey },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (e) {
      try { await db.from('operai_1win_login_attempts').insert({
        attempt_key: `diag:${email}`,
        succeeded: false,
        reason: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
      }); } catch { /* diagnóstico é best-effort */ }
      return reply({ error: 'login_service_unavailable' }, 503);
    }
    const statusBody = await statusResult.json().catch(() => null);
    if (!statusResult.ok || !statusBody?.ok) return reply({ error: 'login_status_unavailable' }, 502);

    if (statusBody.status === 'pending') return reply({ pending: true, sessionId, email });
    if (statusBody.status !== 'completed') {
      return reply({ error: statusBody.status === 'expired' ? 'login_timeout' : 'login_failed' }, 502);
    }

    // Login visual confirmado (cookies ja salvos no cookies.db pelo orquestrador).
    // Agora confirma o saldo exatamente como no fluxo tradicional, antes de
    // marcar a conta como conectada.
    let balance: URL;
    try {
      balance = (await resolveBetServiceFor(db, user.id, { user_id: user.id, username: email })).balanceUrl(email);
    } catch (e) {
      return reply({ error: e instanceof BetServiceError ? e.message : 'service_not_configured' }, 503);
    }
    let balanceResult: Response;
    try { balanceResult = await fetch(balance, { signal: AbortSignal.timeout(10_000) }); }
    catch { return reply({ error: 'balance_service_unavailable' }, 503); }
    const balanceText = await balanceResult.text();
    const balanceBody = (() => { try { return JSON.parse(balanceText); } catch { return null; } })();
    if (!balanceResult.ok) {
      console.error('visual_connect_balance_http', balanceResult.status, balanceText.slice(0, 300));
      return reply({ error: 'balance_unavailable' }, 502);
    }
    const rawBalance = balanceBody?.balance ?? balanceBody?.data?.balance;
    if (balanceBody?.ok !== true || typeof rawBalance !== 'number' || !Number.isFinite(rawBalance) || rawBalance < 0 ||
        (balanceBody.currency && balanceBody.currency !== 'BRL')) {
      console.error('visual_connect_balance_unconfirmed', balanceText.slice(0, 300));
      return reply({ error: 'balance_unconfirmed' }, 502);
    }
    const amount = Math.floor(rawBalance * 100 + 1e-9) / 100;
    // ID numerico da conta 1win (ex: "381856488"), capturado pelo
    // orquestrador na propria tela logada via CDP (so leitura). Pode nao
    // vir em sessoes antigas do proxy ou se o layout da 1win mudar --
    // nesse caso so segue sem gravar o ID, sem travar a conexao da conta.
    const rawAccountId = typeof statusBody.account_id === 'string' ? statusBody.account_id.trim() : '';
    const onewinId = /^\d{5,12}$/.test(rawAccountId) ? rawAccountId : null;
    const upsertRow: Record<string, unknown> = {
      user_id: user.id, house: '1win', username: email, connected: true,
      last_balance: amount, currency: 'BRL', last_check_at: new Date().toISOString(),
      balance_confirmed_at: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString(),
    };
    if (onewinId) upsertRow.onewin_id = onewinId;
    const { error } = await db.from('iautobet_accounts').upsert(upsertRow, { onConflict: 'user_id' });
    if (error) {
      const linkedElsewhere = error.code === '23505';
      return reply({ error: linkedElsewhere ? 'account_linked_elsewhere' : 'account_save_failed' }, linkedElsewhere ? 409 : 503);
    }
    // Confirma automaticamente se essa conta 1win foi criada pelo nosso link
    // (mesma checagem usada em operai-1win-verify-id, so que aqui dispara
    // sozinha com o ID ja capturado no login visual, sem o usuario precisar
    // digitar nada). Falha aqui nunca derruba a conexao da conta -- so
    // significa que o modo Real continua pedindo essa verificacao depois.
    let onewinVerified: boolean | undefined;
    if (onewinId) {
      const verifyResult = await verifyAndLinkOnewinId(db, user.id, onewinId).catch((e) => {
        console.error('visual_connect_verify_failed', e instanceof Error ? e.message : String(e));
        return null;
      });
      if (verifyResult?.ok) onewinVerified = verifyResult.found;
    }
    return reply({ connected: true, balance: amount, currency: 'BRL', onewinVerified });
  }

  return reply({ error: 'invalid_action' }, 400);
});
