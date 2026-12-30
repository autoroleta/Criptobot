// redeploy 2026-12-15: pega o roteamento Real Simulado por conta (_shared/betService.ts)
// AutoCrash Real: envia UMA entrada já reivindicada no banco ao betsvc e registra só o betResult real.
// Nunca reenvia: sem resposta, a entrada fica "uncertain" com o id da ordem.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { resolveBetServiceFor, BetServiceError } from '../_shared/betService.ts';

const GAME: Record<string, string> = { lucky_jet: 'luckyjet', rocket_queen: 'rocketqueen', rocket_x: 'rocketx', crash: 'crash' };
const RESULT_TIMEOUT_MS = 130_000;

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

async function hmacHex(key: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const body = await req.json().catch(() => null);
  const opId = typeof body?.opId === 'string' && /^[0-9a-f-]{36}$/.test(body.opId) ? body.opId : null;
  const sig = req.headers.get('x-crash-dispatch') ?? '';
  if (!opId || !/^[a-f0-9]{64}$/.test(sig)) return reply({ error: 'invalid_request' }, 400);
  const { data: secret } = await db.from('iautobet_runtime_secrets').select('value').eq('name', 'crash_real_dispatch').maybeSingle();
  if (!secret?.value || !same(await hmacHex(secret.value, `crash:${opId}`), sig)) return reply({ error: 'forbidden' }, 403);

  const record = (p: Record<string, unknown>) => db.rpc('record_iautobet_crash_real', { p_op: opId, ...p });

  // Reivindicação atômica: só uma chamada passa de claimed para sending.
  const { data: op } = await db.from('iautobet_crash_real_operations').update({ status: 'sending' })
    .eq('id', opId).eq('status', 'claimed').select('*').maybeSingle();
  if (!op) return reply({ error: 'already_claimed' }, 409);

  const unsent = (reason: string, status: 'unsent' | 'unfunded' = 'unsent') => record({ p_status: status, p_error: reason });

  // Rechecagens do servidor (gale continua mesmo com o Real desligado pelo usuário; stop já impede o gale).
  const [{ data: cfg }, { data: acc }, { data: reason }] = await Promise.all([
    db.from('iautobet_crash_real_settings').select('*').eq('user_id', op.user_id).maybeSingle(),
    db.from('iautobet_accounts').select('username,connected').eq('user_id', op.user_id).eq('house', '1win').maybeSingle(),
    db.rpc('crash_real_block_reason', { p_user: op.user_id }),
  ]);
  if (reason) { await unsent(`blocked:${reason}`); return reply({ error: 'blocked' }, 409); }
  if (op.gale_step === 0 && !cfg?.enabled) { await unsent('real_off'); return reply({ error: 'real_off' }, 409); }
  const provider = GAME[op.game];
  const email = String(acc?.username ?? '').trim().toLowerCase();
  if (!provider || !email || !acc?.connected) { await unsent('account'); return reply({ error: 'account' }, 409); }

  let service;
  try { service = await resolveBetServiceFor(db, op.user_id, { user_id: op.user_id, username: email }, 'crash_bet'); }
  catch (e) { await unsent(e instanceof BetServiceError ? e.message : 'service_not_configured'); return reply({ error: 'service' }, 503); }

  // Saldo real da 1win: tenta o betsvc-crash (mesmo servidor da aposta) e o betsvc original, com nova tentativa.
  // Só aceita um número decimal confirmado (ok:true, BRL); nunca inventa nem converte.
  const balanceUrls: URL[] = [];
  try {
    const raw = Deno.env.get('BETSVC_CRASH_WS_URL');
    if (raw) {
      const c = new URL(raw);
      if (['187.77.240.224', '187.77.240.224.nip.io'].includes(c.hostname) && c.port === '7038') {
        const u = new URL(c.href.replace(/^ws/, 'http')); u.pathname = '/balance';
        const key = c.searchParams.get('api_key') ?? Deno.env.get('BETSVC_API_KEY') ?? '';
        u.search = new URLSearchParams({ email, api_key: key }).toString(); balanceUrls.push(u);
      }
    }
  } catch { /* inválida */ }
  balanceUrls.push(service.balanceUrl(email));
  const readBalance = async (): Promise<number | null> => {
    const fails: string[] = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      for (const url of balanceUrls) {
        try {
          const r = await fetch(url, { signal: AbortSignal.timeout(4_000) });
          const text = await r.text();
          let b: any = null; try { b = JSON.parse(text); } catch { /* não-JSON */ }
          const raw = b?.balance ?? b?.data?.balance;
          const v = typeof raw === 'string' && /^\d+(\.\d+)?$/.test(raw.trim()) ? Number(raw) : raw;
          const okFlag = b?.ok === true || (b?.ok === undefined && b?.error == null);
          if (!r.ok || !okFlag || typeof v !== 'number' || !Number.isFinite(v) || v < 0 || (b.currency && b.currency !== 'BRL')) {
            fails.push(`${url.port}:${r.status}:${text.replaceAll(email, '<email>').slice(0, 160)}`); continue;
          }
          const amount = Math.floor(v * 100 + 1e-9) / 100;
          const at = new Date().toISOString();
          await db.from('iautobet_accounts').update({ last_balance: amount, balance_confirmed_at: at, last_check_at: at, updated_at: at })
            .eq('user_id', op.user_id).eq('house', '1win').eq('username', email);
          return amount;
        } catch (e) { fails.push(`${url.port}:${e instanceof Error ? e.name : 'erro'}`); }
      }
    }
    console.log(JSON.stringify({ event: 'crash_balance_failed', fails }));
    return null;
  };

  // Trava por conta (compartilhada com a Roleta). Gale espera até 20s pela trava.
  let locked = false;
  for (let i = 0; i < (op.gale_step > 0 ? 10 : 1) && !locked; i++) {
    const { error } = await db.from('iautobet_native_execution_locks').insert({
      user_id: op.user_id, account_email: email, bet_id: op.id, roulette: `crash:${provider}`, phase: 'connecting' });
    if (!error) locked = true;
    else if (error.code !== '23505') break;
    else await new Promise((r) => setTimeout(r, 2000));
  }
  if (!locked) { await unsent('account_busy'); return reply({ error: 'account_busy' }, 409); }
  const unlock = (phase: string) => db.from('iautobet_native_execution_locks').update({ active: false, phase, updated_at: new Date().toISOString() }).eq('bet_id', op.id);

  // Velocidade: o Crash dá ~4s para apostar. Lê o saldo enquanto abre o socket e coloca a conta
  // em operação no jogo; a aposta só sai depois do saldo conferido e da operação confirmada.
  const balanceP = readBalance();
  const maxg = Number(op.gale_max ?? 0);
  const base = Number(op.base_stake ?? op.stake);
  const gm = Number(op.gale_mult ?? 2);
  let need = 0;
  for (let k = op.gale_step; k <= maxg; k++) need += Math.round(base * Math.pow(gm, k) * 100) / 100;
  const operateId = `op-${op.order_id}`;
  const OPERATE_TIMEOUT_MS = 4_000;
  let operateSentAt = 0; let sawOff = false; let retries = 0;
  let balance: number | null = null;
  const frames: unknown[] = [];

  const outcome = await new Promise<{ kind: 'result' | 'rejected' | 'uncertain' | 'unsent' | 'unfunded'; msg?: any; err?: string }>((resolve) => {
    let sent = false; let done = false; let operated = false; let awaitingTable = false;
    const finish = (v: { kind: 'result' | 'rejected' | 'uncertain' | 'unsent' | 'unfunded'; msg?: any; err?: string }) => {
      if (done) return; done = true; clearTimeout(timer); clearTimeout(opTimer);
      if (v.kind !== 'result') console.log(JSON.stringify({ event: 'crash_bet_frames', kind: v.kind, err: v.err, game: provider, frames }));
      // Sai da operação (melhor esforço) antes de fechar; a trava ainda é nossa.
      try { if (operated) ws.send(JSON.stringify({ id: `off-${op.order_id}`, email, game: provider, action: 'operate', inOperation: false })); } catch { /* closed */ }
      setTimeout(() => { try { ws.close(); } catch { /* closed */ } }, operated ? 150 : 0);
      resolve(v);
    };
    // Apostas crash vão pelo betsvc-crash dedicado (porta 7038); saldo e roleta seguem no betsvc original.
    const crashRaw = Deno.env.get('BETSVC_CRASH_WS_URL');
    let crashUrl: URL | null = null;
    try { if (crashRaw) { const u = new URL(crashRaw); if (/^wss?:$/.test(u.protocol) && ['187.77.240.224', '187.77.240.224.nip.io'].includes(u.hostname) && u.port === '7038') crashUrl = u; } } catch { /* inválida */ }
    if (!crashUrl) { resolve({ kind: 'unsent', err: 'crash_service_not_configured' }); return; }
    const ws = new WebSocket(crashUrl.toString());
    const timer = setTimeout(() => finish(sent ? { kind: 'uncertain', err: 'result_timeout' } : { kind: 'unsent', err: 'connect_timeout' }), RESULT_TIMEOUT_MS);
    let opTimer = 0 as unknown as ReturnType<typeof setTimeout>;
    const sendBet = async () => {
      balance = await balanceP;
      if (done) return;
      if (balance === null) return finish({ kind: 'unsent', err: 'balance_unconfirmed' });
      if (balance < Math.max(Number(op.stake), need)) return finish({ kind: 'unfunded', err: `saldo ${balance} < ${need}` });
      try {
        ws.send(JSON.stringify({ id: op.order_id, email, game: provider, stake: Number(op.stake), autoCashOut: Number(op.auto_cash_out), slotIndex: op.slot, coeffIndex: 0 }));
        sent = true;
        record({ p_status: 'sent', p_balance: balance });
        db.from('iautobet_native_execution_locks').update({ phase: 'awaiting_result', updated_at: new Date().toISOString() }).eq('bet_id', op.id);
      } catch { finish({ kind: 'unsent', err: 'send_failed' }); }
    };
    // O gale nasce no instante em que a entrada anterior acabou de sair da operação ("off" na mesma conta);
    // a 1win às vezes ignora o operate que chega logo depois. Nenhuma aposta foi enviada ainda, então
    // reenvia o operate (novo id) até 2 vezes antes de desistir — sem risco de aposta duplicada.
    let operateAttempts = 0;
    const sendOperate = () => {
      operateAttempts++;
      try {
        ws.send(JSON.stringify({ id: operateAttempts === 1 ? operateId : `${operateId}-t${operateAttempts}`, email, game: provider, action: 'operate', inOperation: true }));
        operateSentAt = Date.now(); sawOff = false;
        opTimer = setTimeout(() => {
          if (operated || done) return;
          if (operateAttempts < 3) { console.log(JSON.stringify({ event: 'crash_operate_retry', game: provider, attempt: operateAttempts, galeStep: op.gale_step })); sendOperate(); return; }
          console.log(JSON.stringify({ event: 'crash_operate_timeout', game: provider, frames }));
          finish({ kind: 'unsent', err: 'operate_timeout' });
        }, OPERATE_TIMEOUT_MS);
      } catch { finish({ kind: 'unsent', err: 'operate_send_failed' }); }
    };
    ws.onopen = () => { if (op.gale_step > 0) setTimeout(sendOperate, 600); else sendOperate(); };
    ws.onmessage = (ev) => {
      let m: any; try { m = JSON.parse(String(ev.data)); } catch { return; }
      if (frames.length < 20 && (m?.type !== 'status' || m?.game === provider)) { frames.push(Object.fromEntries(Object.entries(m ?? {}).filter(([k]) => k !== 'email').map(([k, v]) => [k, typeof v === 'object' ? '[obj]' : v]))); }
      // Algumas respostas de operate chegam como frame de status (sem id): vale se for desta conta, em operação.
      // O betsvc confirma o operate por frame de status (sem id). O primeiro lote ao conectar é um retrato
      // antigo; só vale uma transição para inOperation=true desta conta e jogo depois do nosso operate.
      const mine = m?.type === 'status' && String(m.email ?? '').toLowerCase() === email && (m.game === provider || m.roleta === provider);
      if (mine && m.inOperation === false) sawOff = true;
      const statusOk = mine && m.inOperation === true && operateSentAt > 0 && (sawOff || Date.now() - operateSentAt > 400);
      // betsvc-crash responde o operate com id vazio: {"id":"","ok":true,"game":"<jogo>"} (ou recusa com ok:false).
      const blankReply = operateSentAt > 0 && m?.type !== 'status' && m?.id === '' && m?.game === provider && typeof m?.ok === 'boolean';
      if (awaitingTable && mine && m.onTable === true && m.inOperation === true && !operated && !done) {
        awaitingTable = false; operated = true; clearTimeout(opTimer);
        db.from('iautobet_native_execution_locks').update({ phase: 'operating', updated_at: new Date().toISOString() }).eq('bet_id', op.id);
        sendBet();
        return;
      }
      if (String(m?.id ?? "").startsWith(operateId) || blankReply || (statusOk && !operated)) {
        if (operated || done) return;
        if (m.ok === false || m.error != null) { console.log(JSON.stringify({ event: 'crash_operate_refused', frames })); return finish({ kind: 'unsent', err: `operate: ${String(m.error ?? m.reason ?? m.message ?? 'rejected').slice(0, 180)}` }); }
        // Documentação betsvc: onTable:true = entrou na mesa. Se vier explicitamente false, espera o boletim
        // de status confirmar onTable:true (até o timeout do operate) antes de apostar.
        if (m.onTable === false) { awaitingTable = true; return; }
        operated = true; clearTimeout(opTimer);
        db.from('iautobet_native_execution_locks').update({ phase: 'operating', updated_at: new Date().toISOString() }).eq('bet_id', op.id);
        sendBet();
        return;
      }
      if (m?.id !== op.order_id) return;
      // Recusa "não está em operação": a aposta não entrou. Uma única nova tentativa com o MESMO id (como na Roleta).
      // A recusa veio antes de a 1win realmente colocar a conta no jogo: reativa (operate) e reenvia o MESMO id,
      // até 2 vezes. A aposta não entrou, então não há risco de duplicidade.
      if (m.ok === false && retries < 2 && /em opera/i.test(String(m.error ?? m.reason ?? m.message ?? ''))) {
        retries++;
        console.log(JSON.stringify({ event: 'crash_not_in_operation_retry', game: provider, attempt: retries }));
        try { ws.send(JSON.stringify({ id: `${operateId}-r${retries}`, email, game: provider, action: 'operate', inOperation: true })); } catch { /* closed */ }
        setTimeout(() => { if (done) return; try { ws.send(JSON.stringify({ id: op.order_id, email, game: provider, stake: Number(op.stake), autoCashOut: Number(op.auto_cash_out), slotIndex: op.slot, coeffIndex: 0 })); } catch { finish({ kind: 'rejected', msg: m, err: 'retry_send_failed' }); } }, 900 * retries);
        return;
      }
      // "Janela de apostas não abriu a tempo; ordem descartada": a ordem não entrou. Reenvia o MESMO id
      // (até 2 vezes) só enquanto a vela que gerou o sinal ainda for a mais recente do jogo — sinal ainda válido.
      if (m.ok === false && retries < 2 && /janela|descartad/i.test(String(m.error ?? m.reason ?? m.message ?? ''))) {
        retries++;
        console.log(JSON.stringify({ event: 'crash_window_retry', game: provider, attempt: retries }));
        (async () => {
          if (done) return;
          if (Date.now() - new Date(op.created_at).getTime() > 12000) return finish({ kind: 'rejected', msg: m, err: 'janela de apostas não abriu a tempo; sinal expirou' });
          try { ws.send(JSON.stringify({ id: `${operateId}-w${retries}`, email, game: provider, action: 'operate', inOperation: true })); } catch { /* closed */ }
          setTimeout(() => { if (done) return; try { ws.send(JSON.stringify({ id: op.order_id, email, game: provider, stake: Number(op.stake), autoCashOut: Number(op.auto_cash_out), slotIndex: op.slot, coeffIndex: 0 })); } catch { finish({ kind: 'rejected', msg: m, err: 'retry_send_failed' }); } }, 600);
        })();
        return;
      }
      if (m.ok === false) return finish({ kind: 'rejected', msg: m, err: String(m.error ?? m.reason ?? m.message ?? 'rejected').slice(0, 200) });
      // betAck placed:false = a mesa recusou a aposta (não entrou); placed:true = entrou, aguarda o betResult.
      if (m.type === 'betAck' && m.placed === false) return finish({ kind: 'rejected', msg: m, err: `betAck: ${String(m.message ?? m.error ?? 'não aceita pela mesa').slice(0, 180)}` });
      if (m.type === 'betAck' && m.placed === true) { db.from('iautobet_native_execution_locks').update({ phase: 'accepted', updated_at: new Date().toISOString() }).eq('bet_id', op.id); return; }
      if (m.type === 'betResult' && (m.result === 'win' || m.result === 'loss')) return finish({ kind: 'result', msg: m });
      if (m.queued === true) record({ p_status: 'queued' });
    };
    ws.onerror = () => finish(sent ? { kind: 'uncertain', err: 'socket_error' } : { kind: 'unsent', err: 'socket_error' });
    ws.onclose = () => finish(sent ? { kind: 'uncertain', err: 'socket_closed' } : { kind: 'unsent', err: 'socket_closed' });
  });

  if (outcome.kind === 'unfunded') { await unsent(outcome.err ?? 'unfunded', 'unfunded'); await unlock('rejected'); return reply({ error: 'unfunded' }, 409); }
  if (outcome.kind === 'result') {
    const m = outcome.msg;
    const payout = Number(m.payout);
    const after = await readBalance();
    await record({ p_status: 'settled', p_result: m.result, p_crash: Number.isFinite(Number(m.crash)) ? Number(m.crash) : null,
      p_payout: m.result === 'win' && Number.isFinite(payout) ? payout : 0, p_round: m.roundId ? String(m.roundId) : null, p_balance: after });
    await unlock('settled');
    return reply({ ok: true });
  }
  if (outcome.kind === 'rejected') {
    const low = /saldo|balance|insufficient|funds/i.test(outcome.err ?? '');
    await record({ p_status: low ? 'unfunded' : 'rejected', p_error: outcome.err });
    await unlock('rejected');
    return reply({ ok: false, error: 'rejected' });
  }
  if (outcome.kind === 'unsent') { await unsent(outcome.err ?? 'unsent'); await unlock('rejected'); return reply({ ok: false, error: 'unsent' }); }
  // Enviada sem resultado: mantém o id da ordem e bloqueia novas entradas até conferência.
  await record({ p_status: 'uncertain', p_error: outcome.err });
  await unlock('uncertain');
  return reply({ ok: false, error: 'uncertain' });
});
