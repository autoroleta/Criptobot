// redeploy 2026-12-15T17:30:00Z: liquidacao nao-BRL pelo net (recover_iautobet_native_result_nonbrl)
import { SETTLEMENT_RETRY_DELAYS_MS, isTransientSettlementError } from './settlementRetry.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { admin, requireUser } from '../_shared/iautobetCore.ts';
import { dispatchNativeSignal, verifyInternalDispatch, verifyPrearm } from '../_shared/nativeDispatch.ts';
import { resolveBetService, resolveBetServiceFor, BetServiceError, canUseAdvancedKinds, effectiveOperatingCurrency } from '../_shared/betService.ts';
import { isAdvancedKind, validateAdvancedLegs } from '../_shared/advancedBets.ts';
import { impliedZeroPayout, NativeBetSocket, isNotInOperation, perBetPayout, waitBetsOpen, type NativeFrame } from '../_shared/nativeBetSocket.ts';

// Only a claimed, verified strategy signal may reach the 1win betting service.
// A queued roulette order can wait several spins before its own round settles.
// Keep the socket open across the whole observed ~3 minute window; never infer
// an outcome from the public roulette feed or the account's balance delta.
const RESULT_MS = 300_000;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Payload = { signalId: string; email: string; roleta: string; chipValue: number; legs: { kind: string; selection: string | number; chips: number; chip_value?: number }[] };
type Outcome = {
  ok: boolean; betId: string | null; roundId: string | null; accepted: boolean;
  queued: boolean | null; result: 'win' | 'loss' | 'dry-run' | null; crash: number | null;
  payout: number | null; stake: number | null; balance: number | null; error: string | null;
};

function response(outcome: Outcome, status: number) {
  return new Response(JSON.stringify(outcome), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function parsePayload(raw: unknown): Payload | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  if (typeof body.signalId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(body.signalId) ||
      typeof body.email !== 'string' || body.email !== body.email.trim().toLowerCase() ||
      body.email.length > 254 || !emailPattern.test(body.email) ||
      typeof body.roleta !== 'string' || !/^v_(pragmatic|evolution):[a-z0-9]{2,60}$/.test(body.roleta) ||
      typeof body.chipValue !== 'number' || !Number.isFinite(body.chipValue) || body.chipValue <= 0 || body.chipValue > 100_000 ||
      !Array.isArray(body.legs) || body.legs.length === 0 || body.legs.length > 37) return null;
  const legs: Payload['legs'] = [];
  for (const value of body.legs) {
    if (!value || typeof value !== 'object') return null;
    const leg = value as Record<string, unknown>;
    if (typeof leg.kind !== 'string' || !/^[a-z_]{1,32}$/.test(leg.kind) ||
        !(typeof leg.selection === 'string' && /^[a-zA-Z0-9_:-]{1,64}$/.test(leg.selection) ||
          typeof leg.selection === 'number' && Number.isInteger(leg.selection) && leg.selection >= 0 && leg.selection <= 36) ||
        typeof leg.chips !== 'number' || !Number.isInteger(leg.chips) || leg.chips < 1 || leg.chips > 1_000) return null;
    if (leg.chip_value !== undefined && (typeof leg.chip_value !== 'number' || !Number.isFinite(leg.chip_value) || leg.chip_value <= 0 || leg.chip_value > 100_000)) return null;
    legs.push({ kind: leg.kind, selection: leg.selection, chips: leg.chips, ...(leg.chip_value === undefined ? {} : { chip_value: leg.chip_value }) });
  }
  // The native betting service receives one chipValue per bet. The staging function
  // converts different stakes into exact integer chip quantities beforehand.
  // Refuse any non-normalized signal instead of changing its wager here.
  if (legs.some(leg => leg.chip_value !== undefined && leg.chip_value !== body.chipValue) ||
      legs.reduce((sum, leg) => sum + leg.chips * (body.chipValue as number), 0) > 100_000) return null;
  return { signalId: body.signalId, email: body.email, roleta: body.roleta, chipValue: body.chipValue, legs };
}

function matchesTable(frame: NativeFrame, roleta: string): boolean {
  // The betsvc protocol identifies the table as `game` in operate, ack and betResult.
  const table = frame.game ?? frame.roleta ?? frame.roulette ?? frame.table ?? frame.gateway_roulette;
  return typeof table === 'string' && table === roleta;
}

function numeric(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}



type Pre = { userId: string; roleta: string; socket: WebSocket; session: NativeBetSocket; armedAt: number; consumed?: boolean; handedOff?: boolean; chainStartedAt?: number };
type Warm = { socket: WebSocket; session: NativeBetSocket; startedAt: number; readyAt: number };
type WarmHolder = { p: Promise<Warm | null> | null; used: boolean; email: string; roleta: string };
// A settled stage may hand its still-open table connection to the next stage of
// the same operation on the same table. 1win's service opens a fresh table feed
// on every "operate" and a fresh feed misses the betting window already open,
// which queued every gale onto the following spin.
type Handoff = { socket: WebSocket; session: NativeBetSocket; body: Record<string, unknown>; roleta: string; userId: string; chainStartedAt: number };
type Chain = { next: Handoff | null };
// Keep the chained invocation well inside the edge wall-clock limit.
const CHAIN_BUDGET_MS = 180_000;
const empty = (): Outcome => ({ ok: false, betId: null, roundId: null, accepted: false, queued: null, result: null, crash: null, payout: null, stake: null, balance: null, error: null });

// Join the table (no wager) while the balance is confirmed, so the verified bet
// can be sent inside the same betting window as the confirming result.
async function joinTable(url: string, email: string, roleta: string): Promise<Warm> {
  const startedAt = Date.now();
  const socket = new WebSocket(url);
  socket.binaryType = 'arraybuffer';
  const session = new NativeBetSocket(socket, 'warm');
  const op = async (on: boolean) => {
    const id = `${on ? 'warm' : 'warm-off'}-${crypto.randomUUID()}`;
    session.phase = on ? 'waiting_on_table' : 'cleaning';
    session.send({ id, email, roleta, action: 'operate', inOperation: on });
    const status = await session.wait(frame => frame.id === id, 15_000, on ? 'table_not_confirmed' : 'operation_response_timeout');
    if (status.ok === false || status.error != null) throw new Error(String(status.error ?? 'operation_rejected'));
    const table = status.game ?? status.roleta ?? status.roulette ?? status.table ?? status.gateway_roulette;
    if (table != null && !matchesTable(status, roleta)) throw new Error('table_not_confirmed');
    if (on && status.onTable !== true) {
      await session.wait(frame => frame.type === 'status' && frame.onTable === true && frame.email === email && matchesTable(frame, roleta), 30_000, 'table_not_confirmed');
    }
  };
  try {
    await session.open();
    await op(false);
    await op(true);
    session.phase = 'activating';
    return { socket, session, startedAt, readyAt: Date.now() };
  } catch (error) {
    try { session.send({ id: `warm-off-${crypto.randomUUID()}`, email, roleta, action: 'operate', inOperation: false }); } catch { /* closed */ }
    try { socket.close(); } catch { /* closed */ }
    throw error;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return response({ ...empty(), error: 'method_not_allowed' }, 405);
  const raw = await req.json().catch(() => null);
  if (raw && typeof raw === 'object' && (raw as Record<string, unknown>).action === 'prearm') {
    // Answer the result collector immediately; the table connection lives in the
    // background so ingestion is never held open and never misses rounds.
    const body = raw as Record<string, unknown>;
    const userId = typeof body.userId === 'string' ? body.userId : '';
    const roleta = typeof body.roleta === 'string' ? body.roleta : '';
    if (!await verifyPrearm(userId, roleta, req.headers.get('x-autoroleta-dispatch'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')) {
      return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const runtime = (globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime;
    const work = prearm(req, body).catch((error) => console.error('native prearm crashed', error instanceof Error ? error.message : 'unknown'));
    if (!runtime) return await work ?? new Response('{}', { headers: corsHeaders });
    runtime.waitUntil(work);
    return new Response(JSON.stringify({ accepted: true }), { status: 202, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
  return handleBet(req, raw, null);
});

// Join the table before the confirming number, without any wager. The bet is
// only sent later through handleBet, after the normal signal verification.
async function prearm(req: Request, body: Record<string, unknown>): Promise<Response> {
  const reply = (data: Record<string, unknown>, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  const userId = typeof body.userId === 'string' && /^[0-9a-f-]{36}$/.test(body.userId) ? body.userId : '';
  const roleta = typeof body.roleta === 'string' && /^v_(pragmatic|evolution):[a-z0-9]{2,60}$/.test(body.roleta) ? body.roleta : '';
  if (!userId || !roleta || !await verifyPrearm(userId, roleta, req.headers.get('x-autoroleta-dispatch'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')) return reply({ error: 'forbidden' }, 403);
  if (Deno.env.get('IAUTOBET_NATIVE_REAL_DISPATCH_ENABLED') !== 'true') return reply({ error: 'real_dispatch_not_released' }, 503);
  const db = admin();
  const [account, access, bot, lock] = await Promise.all([
    db.from('iautobet_accounts').select('username,connected').eq('user_id', userId).maybeSingle(),
    db.from('iautobet_real_access').select('enabled').eq('user_id', userId).maybeSingle(),
    db.from('iautobet_bot_settings').select('enabled').eq('user_id', userId).eq('mode', 'real').maybeSingle(),
    db.from('iautobet_native_execution_locks').select('bet_id').eq('user_id', userId).eq('active', true).limit(1).maybeSingle(),
  ]);
  const email = account.data?.username?.trim().toLowerCase();
  let activeLock = lock.data;
  if (activeLock && !lock.error) {
    // Scoped to this one account only: retry the same reconciliation the
    // "Reconsultar operação" button runs, using only evidence already
    // confirmed by 1win. If it resolves, this entry is no longer skipped;
    // never touches any other account's lock and never invents a result.
    await db.rpc('auto_reconcile_iautobet_stuck_native_real_bet', { p_user_id: userId });
    const recheck = await db.from('iautobet_native_execution_locks').select('bet_id').eq('user_id', userId).eq('active', true).limit(1).maybeSingle();
    activeLock = recheck.data;
    if (recheck.error) return reply({ skipped: true });
  }
  if (!email || !account.data?.connected || !access.data?.enabled || !bot.data?.enabled || activeLock) return reply({ skipped: true });
  let wsUrl: URL;
  let routedKind: 'prod' | 'next' | 'sim' = 'prod';
  try {
    const routed = await resolveBetServiceFor(db, userId, { user_id: userId, username: account.data?.username ?? null }, 'roulette_bet');
    wsUrl = routed.betUrl;
    routedKind = routed.kind;
  }
  catch (e) { return reply(e instanceof BetServiceError && e.message === 'betsvc_next_unavailable' ? { skipped: true, error: e.message } : { skipped: true }); }
  // One pre-armed connection per account; ingestion defers dispatch to it.
  await db.from('iautobet_native_prearms').delete().eq('user_id', userId).lt('expires_at', new Date().toISOString());
  const WAIT_MS = 60_000;
  const { error: regError } = await db.from('iautobet_native_prearms').insert({ user_id: userId, roleta, expires_at: new Date(Date.now() + WAIT_MS + 20_000).toISOString() });
  if (regError) return reply({ skipped: true, reason: 'already_armed' });
  const armedAt = Date.now();
  const log = (event: string, detail: Record<string, unknown> = {}) => console.log(JSON.stringify({ event, userId, roleta, ...detail }));
  let socket: WebSocket | null = null;
  let session: NativeBetSocket | null = null;
  let onTable = false;
  let handed = false;
  let yielded = false;
  const operate = async (on: boolean, timeout: number) => {
    const id = `${on ? 'prearm' : 'prearm-off'}-${crypto.randomUUID()}`;
    session!.phase = on ? 'waiting_on_table' : 'cleaning';
    session!.send({ id, email, roleta, action: 'operate', inOperation: on });
    const status = await session!.wait(frame => frame.id === id, timeout, on ? 'table_not_confirmed' : 'operation_response_timeout');
    if (status.ok === false || status.error != null) throw new Error(String(status.error ?? 'operation_rejected'));
    if (on && status.onTable !== true) {
      await session!.wait(frame => frame.type === 'status' && frame.onTable === true && frame.email === email && matchesTable(frame, roleta), 30_000, 'table_not_confirmed');
    }
  };
  try {
    socket = new WebSocket(wsUrl.toString());
    socket.binaryType = 'arraybuffer';
    session = new NativeBetSocket(socket, 'prearm');
    await session.open();
    await operate(false, 15_000);
    await operate(true, 15_000);
    onTable = true;
    session.phase = 'activating';
    log('native_prearm_on_table', { armMs: Date.now() - armedAt });
    let lastBotCheck = Date.now();
    while (Date.now() - armedAt < WAIT_MS) {
      if (socket.readyState !== WebSocket.OPEN) throw new Error('connection_lost');
      const { data: pending } = await db.from('iautobet_signal_queue')
        .select('signal_id,gateway_roulette,chip_value,legs,created_at')
        .eq('user_id', userId).is('gateway_request_id', null).is('acked_at', null)
        .gt('expires_at', new Date().toISOString()).gte('created_at', new Date(armedAt - 5_000).toISOString())
        .order('created_at', { ascending: true }).limit(1).maybeSingle();
      if (pending) {
        const betBody = { signalId: pending.signal_id, email, roleta: pending.gateway_roulette, chipValue: Number(pending.chip_value), legs: pending.legs };
        log('native_prearm_signal_found', { signalId: pending.signal_id, signalAgeMs: Date.now() - Date.parse(pending.created_at) });
        if (pending.gateway_roulette === roleta) {
          handed = true;
          return await handleBet(req, betBody, { userId, roleta, socket, session, armedAt });
        }
        // Different table: leave this one first, then use the normal path.
        try { await operate(false, 5_000); } catch { /* the normal path cleans up again */ }
        onTable = false;
        try { socket.close(); } catch { /* closed */ }
        await db.from('iautobet_native_prearms').delete().eq('user_id', userId);
        handed = true;
        return await handleBet(req, betBody, null);
      }
      if (Date.now() - lastBotCheck > 1_000) {
        lastBotCheck = Date.now();
        const [{ data: b }, { data: owner }] = await Promise.all([
          db.from('iautobet_bot_settings').select('enabled').eq('user_id', userId).eq('mode', 'real').maybeSingle(),
          db.from('iautobet_native_execution_locks').select('bet_id').eq('user_id', userId).eq('active', true).limit(1).maybeSingle(),
        ]);
        if (!b?.enabled) break;
        // Another execution owns the account (e.g. a gale woken by settlement):
        // leave silently; an "operate off" here would kick its table operation.
        if (owner) { yielded = true; log('native_prearm_yielded_to_lock_owner'); break; }
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    log('native_prearm_expired');
    return reply({ ok: true, betPlaced: false });
  } catch (error) {
    log('native_prearm_failed', { reason: error instanceof Error ? error.message.slice(0, 120) : 'unknown' });
    return reply({ ok: false, betPlaced: false });
  } finally {
    if (!handed) {
      let ownerActive = yielded;
      if (!ownerActive) {
        const { data: owner, error: ownerError } = await db.from('iautobet_native_execution_locks').select('bet_id').eq('user_id', userId).eq('active', true).limit(1).maybeSingle();
        ownerActive = Boolean(owner) || Boolean(ownerError);
      }
      if (onTable && !ownerActive && socket?.readyState === WebSocket.OPEN) { try { await operate(false, 5_000); } catch { /* ignore */ } }
      try { socket?.close(); } catch { /* closed */ }
      await db.from('iautobet_native_prearms').delete().eq('user_id', userId);
    }
  }
}

async function handleBet(req: Request, raw: unknown, pre: Pre | null): Promise<Response> {
  const db = admin();
  const requestStartedAt = Date.now();
  let userId: string | null = null;
  const rawSignalId = raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).signalId === 'string'
    ? (raw as Record<string, string>).signalId : '';
  const internal = pre ? true : await verifyInternalDispatch(rawSignalId, req.headers.get('x-autoroleta-dispatch'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  if (internal) {
    const { data } = await db.from('iautobet_signal_queue').select('user_id').eq('signal_id', rawSignalId).maybeSingle();
    userId = data?.user_id ?? null;
    if (pre && userId !== pre.userId) userId = null;
  }
  if (!internal) {
    try { userId = (await requireUser(req, db))?.id ?? null; }
    catch { return response({ ...empty(), error: 'auth_unavailable' }, 503); }
  }
  if (!userId) return response({ ...empty(), error: internal ? 'signal_not_found' : 'auth_required' }, internal ? 404 : 401);
  // A handed-over prearm connection must be closed on every early exit below.
  const releasePre = async () => {
    if (!pre) return;
    // The table connection was handed to the next stage: it now owns it.
    if (pre.handedOff) return;
    // When the bet path adopted this socket it already left the table while it
    // owned the account lock. Otherwise leave only if nobody owns the account:
    // a late "operate off" would kick the next gale's table operation.
    if (!pre.consumed) {
      const { data: owner, error: ownerError } = await db.from('iautobet_native_execution_locks').select('bet_id').eq('user_id', pre.userId).eq('active', true).limit(1).maybeSingle();
      if (!owner && !ownerError) {
        try { pre.session.send({ id: `prearm-off-${crypto.randomUUID()}`, email: (raw as Record<string, string>).email, roleta: pre.roleta, action: 'operate', inOperation: false }); } catch { /* closed */ }
      }
    }
    try { pre.socket.close(); } catch { /* closed */ }
    await db.from('iautobet_native_prearms').delete().eq('user_id', pre.userId);
  };
  const warm: WarmHolder = { p: null, used: false, email: '', roleta: '' };
  const chain: Chain = { next: null };
  try {
    return await executeVerifiedBet(req, raw, pre, db, userId, requestStartedAt, warm, chain);
  } finally {
    if (pre && chain.next && chain.next.socket === pre.socket) pre.handedOff = true;
    await releasePre();
    if (warm.p && !warm.used) {
      const w = await warm.p;
      if (w) {
        try { w.session.send({ id: `warm-off-${crypto.randomUUID()}`, email: warm.email, roleta: warm.roleta, action: 'operate', inOperation: false }); } catch { /* closed */ }
        try { w.socket.close(); } catch { /* closed */ }
      }
    }
    const next = chain.next;
    if (next) {
      // The next stage runs every normal verification (signal, strategy, lock,
      // balance, claim) on the kept connection; no step is skipped.
      const work = handleBet(req, next.body, { userId: next.userId, roleta: next.roleta, socket: next.socket,
        session: next.session, armedAt: Date.now(), chainStartedAt: next.chainStartedAt })
        .catch((error) => console.error('native chained stage crashed', error instanceof Error ? error.message : 'unknown'))
        .then(async () => {
          // If the chained attempt could not claim the stage (e.g. verification
          // not ready yet), fall back to the normal dispatch; the claim still
          // guarantees a single send.
          const { data: left } = await db.from('iautobet_signal_queue')
            .select('signal_id,user_id,gateway_roulette,chip_value,legs,meta,created_at')
            .eq('signal_id', String(next.body.signalId)).is('gateway_request_id', null).is('acked_at', null)
            .gt('expires_at', new Date().toISOString()).maybeSingle();
          if (left) await dispatchNativeSignal(db, left, 'chain_fallback').catch(() => false);
        });
      const runtime = (globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime;
      if (runtime) runtime.waitUntil(work); else await work;
    }
  }
}

async function executeVerifiedBet(req: Request, raw: unknown, pre: Pre | null, db: ReturnType<typeof admin>, userId: string, requestStartedAt: number, warm: WarmHolder, chain: Chain): Promise<Response> {
  const payload = parsePayload(raw);
  if (!payload) return response({ ...empty(), error: 'invalid_bet' }, 400);
  const wakeNextStage = async () => {
    // Fixed 500ms pause, then dispatch immediately (no betsopen/timer wait on this path).
    await new Promise(resolve => setTimeout(resolve, 500));
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: next, error } = await db.from('iautobet_signal_queue')
        .select('signal_id,user_id,gateway_roulette,chip_value,legs,meta,created_at')
        .eq('user_id', userId).or(`operation_id.eq.${signal!.operation_id},meta->>direct_prev_operation_id.eq.${signal!.operation_id}`)
        .is('gateway_request_id', null).is('acked_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: true }).limit(1).maybeSingle();
      if (error || !next) return;
      try {
        if (await dispatchNativeSignal(db, next, `settlement:${attempt + 1}`)) return;
      } catch (failure) {
        console.error('native next-stage wake failed', { signalId: next.signal_id,
          reason: failure instanceof Error ? failure.name : 'unknown' });
      }
      await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
    }
  };
  // The dispatch switch must also be enforced at the financial endpoint:
  // an authenticated caller must not bypass the ingest worker's switch.
  if (Deno.env.get('IAUTOBET_NATIVE_REAL_DISPATCH_ENABLED') !== 'true') {
    return response({ ...empty(), error: 'real_dispatch_not_released' }, 503);
  }

  // The strategy engine, not the HTTP caller, is the source of truth for the
  // exact stage, table, stake and selections. A user cannot invent a wager.
  const { data: signal, error: signalError } = await db.from('iautobet_signal_queue')
    .select('id,user_id,signal_id,strategy_id,operation_id,stage,roulette,gateway_roulette,chip_value,total_stake,legs,meta,created_at,expires_at,acked_at,ack_status,gateway_request_id')
    .eq('signal_id', payload.signalId).eq('user_id', userId).maybeSingle();
  if (signalError) return response({ ...empty(), error: 'signal_verification_unavailable' }, 503);
  if (!signal || !signal.strategy_id || !signal.operation_id || !signal.stage ||
      signal.gateway_roulette !== payload.roleta || Number(signal.chip_value) !== payload.chipValue ||
      JSON.stringify(signal.legs?.map((leg: Record<string, unknown>) => ({ kind: leg.kind, selection: leg.selection, chips: leg.chips, chip_value: leg.chip_value }))) !==
        JSON.stringify(payload.legs.map(leg => ({ kind: leg.kind, selection: leg.selection, chips: leg.chips, chip_value: leg.chip_value }))) ||
      signal.acked_at || signal.ack_status || signal.gateway_request_id ||
      Date.parse(signal.expires_at) <= Date.now()) {
    return response({ ...empty(), error: 'signal_not_dispatchable' }, 409);
  }
  // Errors never turn Real off: the RPC records the error, closes an unsent
  // stage and keeps the bot running for the next signal.
  const stopForSafety = async (reason: string) => {
    console.log(JSON.stringify({ event: 'real_error_kept_running', signalId: payload.signalId, reason: reason.slice(0, 120) }));
    await db.rpc('stop_iautobet_real_for_safety', {
      p_signal_id: payload.signalId,
      p_reason: reason,
      p_message: `Erro registrado: ${reason}. O sistema continua ligado.`,
    });
  };
  const isCanonicallySettled = async (betId: string, result: 'win' | 'loss') => {
    const [queue, execution] = await Promise.all([
      db.from('iautobet_signal_queue')
        .select('acked_at,gateway_result_at,ack_status,gateway_result')
        .eq('signal_id', payload.signalId).eq('gateway_request_id', betId).maybeSingle(),
      db.from('iautobet_strategy_executions')
        .select('id,result,detail')
        .eq('mode', 'real').eq('detail->>native_bet_id', betId).maybeSingle(),
    ]);
    if (queue.error || execution.error || !queue.data || !execution.data) return false;
    const providerResult = queue.data.gateway_result as Record<string, unknown> | null;
    const detail = execution.data.detail as Record<string, unknown> | null;
    return Boolean(queue.data.acked_at && queue.data.gateway_result_at && queue.data.ack_status === 'placed' &&
      providerResult?.state === 'settled' && providerResult?.result === result &&
      detail?.native_bet_id === betId && detail?.bookmaker_result === result &&
      execution.data.result === (result === 'win' ? 'green' : 'red'));
  };
  const [strategy, state, source] = await Promise.all([
    db.from('iautobet_strategies').select('id,active,mode,ready,table_names').eq('id', signal.strategy_id).eq('user_id', userId).maybeSingle(),
    db.from('iautobet_strategy_states').select('operation_id,pending_stage,operation_mode').eq('strategy_id', signal.strategy_id).eq('table_name', signal.roulette).maybeSingle(),
    db.from('roleta_resultados').select('id,roleta').eq('id', (signal.meta as Record<string, unknown>)?.trigger_result_id as string ?? '').maybeSingle(),
  ]);
  if (strategy.error || state.error || source.error) { await stopForSafety('signal_verification_unavailable'); return response({ ...empty(), error: 'signal_verification_unavailable' }, 503); }
  if (!strategy.data?.active || !strategy.data.ready || strategy.data.mode !== 'real' ||
      !state.data || state.data.operation_mode !== 'real' || state.data.operation_id !== signal.operation_id ||
      state.data.pending_stage !== signal.stage || !source.data || source.data.roleta !== signal.roulette ||
      !strategy.data.table_names?.includes(signal.roulette)) {
    return response({ ...empty(), error: 'strategy_not_dispatchable' }, 409);
  }

  // Never trust the supplied email, table, or bot state. All three must match server-owned records.
  const signalVerifiedAt = Date.now();
  const [account, access, bot, table, release] = await Promise.all([
    db.from('iautobet_accounts').select('username,connected,balance_confirmed_at,last_balance,operating_currency').eq('user_id', userId).maybeSingle(),
    db.from('iautobet_real_access').select('enabled').eq('user_id', userId).maybeSingle(),
    db.from('iautobet_bot_settings').select('enabled').eq('user_id', userId).eq('mode', 'real').maybeSingle(),
    db.from('roleta_mesas').select('gateway_roulette,catalog_supported,feed_confirmed_at,real_handshake_confirmed_at,status')
      .eq('gateway_roulette', payload.roleta).eq('external_id', signal.roulette).maybeSingle(),
    db.from('iautobet_runtime_secrets').select('name').eq('name', 'native_real_release').eq('value', 'enabled').maybeSingle(),
  ]);
  if (account.error || access.error || bot.error || table.error || release.error) { await stopForSafety('verification_unavailable'); return response({ ...empty(), error: 'verification_unavailable' }, 503); }
  if (!release.data) { await stopForSafety('real_dispatch_not_released'); return response({ ...empty(), error: 'real_dispatch_not_released' }, 503); }
  if (!account.data || account.data.username?.trim().toLowerCase() !== payload.email ||
       !account.data.connected || !account.data.balance_confirmed_at ||
       !Number.isFinite(Number(account.data.last_balance)) || Number(account.data.last_balance) < 0 ||
       !access.data?.enabled || !bot.data?.enabled) {
    return response({ ...empty(), error: 'real_account_not_authorized' }, 403);
  }
  const t = table.data;
  if (!t || !t.catalog_supported || t.status === 'offline' ||
       !t.real_handshake_confirmed_at || !t.feed_confirmed_at ||
       Date.now() - Date.parse(t.real_handshake_confirmed_at) > 7 * 24 * 60 * 60_000 ||
      Date.now() - Date.parse(t.feed_confirmed_at) > 15 * 60_000) {
    await stopForSafety('roulette_not_verified_for_real');
    return response({ ...empty(), error: 'roulette_not_verified_for_real' }, 409);
  }

  // A user can stop the bot between signal verification and dispatch.
  // Recheck immediately after the claim, before contacting the betting service.

  // New internal bet types are restricted to the authorized support account and
  // revalidated (geometry, chips, chip ceiling) before anything is sent.
  const accountRef = { user_id: userId, username: account.data.username ?? null };
  // Moeda de operação (gated): 'BRL' para todos, exceto as contas liberadas.
  // Fora de BRL a 1win não expõe saldo absoluto, então liquidamos pelo resultado
  // e desligamos warm-up/prearm/gale-handoff (que dependem do saldo) nessa conta.
  const operatingCurrency = effectiveOperatingCurrency(userId, accountRef, account.data.operating_currency);
  const nonBrl = operatingCurrency !== 'BRL';
  // Resolve o serviço (prod/next/sim) ANTES da validação avançada: o teto de
  // ficha depende da rota (service.kind), e esta função não tem o routedKind do
  // handler de prearm — referenciá-lo aqui estourava ReferenceError (HTTP 500)
  // em toda aposta avançada/pleno, antes de reivindicar o sinal.
  let service;
  try { service = await resolveBetServiceFor(db, userId, accountRef, 'roulette_bet'); }
  catch (e) {
    const reason = e instanceof BetServiceError ? e.message : 'service_not_configured';
    await stopForSafety(reason); return response({ ...empty(), error: reason }, 503);
  }
  const wsUrl = service.betUrl;
  const balanceUrl = service.balanceUrl(payload.email);
  if (payload.legs.some(leg => isAdvancedKind(leg.kind))) {
    if (!canUseAdvancedKinds(userId, accountRef)) return response({ ...empty(), error: 'advanced_kinds_not_authorized' }, 403);
    // Only advanced legs need geometry checks; outside bets (dozen/column/colour) mixed with
    // zero protection are validated by the regular payload contract above.
    // Real Simulado nunca envia à 1win, então o teto de ficha da 1win (R$5 em plenos/avançadas)
    // não se aplica; mantém as demais validações (geometria, fichas, duplicadas) com teto alto.
    const advMaxStake = service.kind === 'sim' ? 1_000_000 : 5;
    const invalid = validateAdvancedLegs(payload.legs.filter(l => isAdvancedKind(l.kind)).map(l => ({ kind: l.kind, selection: String(l.selection), chips: l.chips })), payload.chipValue, advMaxStake);
    if (invalid) { await stopForSafety(`advanced_legs_${invalid}`); return response({ ...empty(), error: `advanced_legs_${invalid}` }, 409); }
  }

  // The existing native lock and settlement contract store this identifier as UUID.
  const betId = crypto.randomUUID();
  // Take the per-account lock BEFORE touching the table. The 1win service keeps
  // one operation per account: a concurrent duplicate dispatch (settlement wake
  // + ingest) that joined and then left the table would switch the winner's
  // account out of operation ("usuário não está em operação"). Only the lock
  // owner may send any operate frame. Partial unique index on active email
  // makes this atomic across edge isolates.
  const takeLock = () => db.from('iautobet_native_execution_locks').insert({
    user_id: userId, account_email: payload.email, bet_id: betId, roulette: payload.roleta,
  });
  let { error: lockError } = await takeLock();
  if (lockError?.code === '23505') {
    // A hold left by a bet that never finished (5+ min idle) must not lock the account forever.
    const { data: released } = await db.rpc('release_stale_iautobet_native_locks', { p_user_id: userId });
    if (Number(released) > 0) ({ error: lockError } = await takeLock());
  }
  if (lockError) return response({ ...empty(), error: lockError.code === '23505' ? 'account_busy' : 'lock_unavailable' }, lockError.code === '23505' ? 409 : 503);
  // Entries under review never block new bets: they are archived automatically
  // (no financial record) and release their account hold and strategy state.
  const releaseUnclaimedLock = async () => {
    // Leave the table while we still own the account, so our "operate off"
    // can never hit the next owner's operation.
    if (warm.p && !warm.used) {
      warm.used = true;
      const w = await warm.p;
      if (w) {
        try { w.session.send({ id: `warm-off-${crypto.randomUUID()}`, email: payload.email, roleta: payload.roleta, action: 'operate', inOperation: false }); } catch { /* closed */ }
        try { w.socket.close(); } catch { /* closed */ }
      }
    }
    await db.from('iautobet_native_execution_locks').update({ active: false, phase: 'rejected' }).eq('bet_id', betId);
  };

  // Account, access, bot and table are verified and the account is ours: join
  // the table now, in parallel with the balance check. No wager is sent until
  // the signal is claimed below.
  if (!nonBrl && !(pre && pre.roleta === payload.roleta && pre.socket.readyState === WebSocket.OPEN)) {
    warm.email = payload.email;
    warm.roleta = payload.roleta;
    warm.p = joinTable(wsUrl.toString(), payload.email, payload.roleta).catch((error) => {
      console.log(JSON.stringify({ event: 'native_warm_table_failed', signalId: payload.signalId,
        reason: error instanceof Error ? error.message.slice(0, 120) : 'unknown' }));
      return null;
    });
  }

  // A login lasts beyond one operation, but the available balance must be
  // confirmed before any financial order is claimed or placed.
  const balanceFailure = await (async (): Promise<Response | null> => {
    // Fora de BRL a 1win não expõe o saldo absoluto (nem via /balance, nem pelo
    // gateway), então não há checagem de fundos pré-entrada: a própria 1win
    // recusa a entrada se não houver saldo, e o betResult carrega o resultado.
    if (nonBrl) return null;
    try {
      // 1win's /balance occasionally stalls: retry once before skipping the entry.
      let balanceResponse: Response | null = null;
      for (let attempt = 0; attempt < 2 && !balanceResponse?.ok; attempt++) {
        try {
          if (balanceResponse) await balanceResponse.text().catch(() => '');
          balanceResponse = await fetch(balanceUrl, { signal: AbortSignal.timeout(6_000) });
        } catch { balanceResponse = null; }
      }
      if (!balanceResponse?.ok) { await balanceResponse?.text().catch(() => ''); await stopForSafety('balance_unavailable'); return response({ ...empty(), error: 'balance_unavailable' }, 503); }
      const body = await balanceResponse.json().catch(() => null);
      const rawAmount = body?.balance ?? body?.data?.balance;
      if (body?.ok !== true || typeof rawAmount !== 'number' || !Number.isFinite(rawAmount) || rawAmount < 0 ||
          (body.currency && body.currency !== 'BRL'))
        { await stopForSafety('balance_unconfirmed'); return response({ ...empty(), error: 'balance_unconfirmed' }, 503); }
      // Round down to the cent so the balance is never overstated.
      const amount = Math.floor(rawAmount * 100 + 1e-9) / 100;
      const checkedAt = new Date().toISOString();
      const { error } = await db.from('iautobet_accounts').update({
        last_balance: amount, balance_confirmed_at: checkedAt,
        last_check_at: checkedAt, updated_at: checkedAt,
      }).eq('user_id', userId).eq('house', '1win').eq('username', payload.email).eq('connected', true);
      if (error) { await stopForSafety('balance_verification_unavailable'); return response({ ...empty(), error: 'balance_verification_unavailable' }, 503); }
      if (amount + 0.000001 < Number(signal.total_stake)) {
        // The close RPC refuses while any account lock is active: leave the
        // table and release our unclaimed lock first (nothing was sent).
        await releaseUnclaimedLock();
        const { data: closed, error: closeError } = await db.rpc('close_unfunded_iautobet_native_real_stage', {
          p_signal_id: payload.signalId, p_confirmed_balance: Math.round(amount * 100) / 100,
        });
        if (closeError || !closed?.ok) return response({ ...empty(), error: 'insufficient_balance_close_pending' }, 503);
        return response({ ...empty(), error: 'insufficient_balance' }, 409);
      }
      console.log(JSON.stringify({ event: 'native_balance_confirmed', signalId: payload.signalId,
        requestToVerificationMs: signalVerifiedAt - requestStartedAt,
        verificationToBalanceMs: Date.now() - signalVerifiedAt,
        signalToBalanceMs: Date.now() - Date.parse(signal.created_at) }));
      return null;
    } catch { await stopForSafety('balance_unavailable'); return response({ ...empty(), error: 'balance_unavailable' }, 503); }
  })();
  if (balanceFailure) { await releaseUnclaimedLock(); return balanceFailure; }

  // Claim this exact signal once; a retry cannot send it again even after the
  // account lock is released. If the claim fails, release only our new lock.
  const { data: claimed, error: claimError } = await db.from('iautobet_signal_queue')
    .update({ gateway_request_id: betId, gateway_submitted_at: new Date().toISOString() })
    .eq('id', signal.id).eq('user_id', userId).is('gateway_request_id', null).is('acked_at', null)
    .gt('expires_at', new Date().toISOString()).select('id').maybeSingle();
  if (claimError || !claimed) {
    await releaseUnclaimedLock();
    return response({ ...empty(), error: claimError ? 'signal_claim_unavailable' : 'signal_already_claimed' }, claimError ? 503 : 409);
  }
  const { data: currentBot, error: currentBotError } = await db.from('iautobet_bot_settings')
    .select('enabled').eq('user_id', userId).eq('mode', 'real').maybeSingle();
  if (currentBotError || !currentBot?.enabled) {
    await releaseUnclaimedLock();
    return response({ ...empty(), error: currentBotError ? 'verification_unavailable' : 'bot_stopped' }, currentBotError ? 503 : 409);
  }
  if (Deno.env.get('IAUTOBET_NATIVE_REAL_DISPATCH_ENABLED') !== 'true') {
    await releaseUnclaimedLock();
    return response({ ...empty(), error: 'real_dispatch_not_released' }, 503);
  }

  const outcome: Outcome = { ...empty(), betId, stake: Number(signal.total_stake) };
  let socket: WebSocket | null = null;
  let session: NativeBetSocket | null = null;
  let safeToRelease = false;
  let entryClosedAsBlocked = false;
  let providerRejectedAfterQueue = false;
  let activated = false;
  const evidence: NativeFrame[] = [];
  let rawResultFrame: NativeFrame | null = null;
  const maskedEmail = payload.email.replace(/^(.{1,2}).*(@.*)$/, '$1***$2');
  const STEP_KEYS = new Set(['socket_opened', 'cleanup_response', 'activation_sent', 'on_table_confirmed', 'bet_sent', 'bet_accepted', 'waiting_bet_result', 'bet_result_received', 'deactivation_response', 'balance_updated', 'native_settled_timing', 'socket_closed', 'window_wait', 'bet_landed_late_round', 'table_kept_for_next_stage']);
  const recordStep = (event: string, detail: NativeFrame) => {
    if (!STEP_KEYS.has(event)) return;
    const pick: NativeFrame = {};
    pick.environment = service.environment; pick.betsvc_port = service.port;
    for (const key of ['ok', 'queued', 'roundId', 'result', 'stake', 'payout', 'crash', 'balance', 'opened', 'waitedMs', 'skippedRounds']) if (detail[key] != null) pick[key] = detail[key];
    db.from('iautobet_native_bet_steps').insert({ user_id: userId, signal_id: payload.signalId, operation_id: signal.operation_id ?? null, bet_id: betId, step: event, detail: pick })
      .then(({ error }) => { if (error) console.log(JSON.stringify({ event: 'bet_step_persist_failed', betId, step: event })); });
  };
  const log = (event: string, detail: NativeFrame = {}) => { console.log(JSON.stringify({ event, email: maskedEmail, betId, operationId: signal.operation_id, mode: 'roulette', target: payload.roleta, environment: service.environment, betsvc_port: service.port, ...detail })); recordStep(event, detail); };
  const logTiming = (event: string) => console.log(JSON.stringify({ event, betId,
    requestElapsedMs: Date.now() - requestStartedAt, claimElapsedMs: Date.now() - claimedAt }));
  const claimedAt = Date.now();
  const timing: Record<string, string> = { claimedAt: new Date(claimedAt).toISOString() };
  const hasTable = (frame: NativeFrame) => ['game', 'roleta', 'roulette', 'table', 'gateway_roulette'].some(key => frame[key] != null);
  const observe = (event: string, frame: NativeFrame) => {
    const safe = { id: typeof frame.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(frame.id) ? frame.id : null,
      type: typeof frame.type === 'string' && /^[a-zA-Z]{1,32}$/.test(frame.type) ? frame.type : null,
      ok: typeof frame.ok === 'boolean' ? frame.ok : null, queued: typeof frame.queued === 'boolean' ? frame.queued : null,
      roundId: typeof frame.roundId === 'string' && /^[a-zA-Z0-9_:-]{1,100}$/.test(frame.roundId) ? frame.roundId : null,
      result: ['win', 'loss', 'dry-run'].includes(String(frame.result)) ? frame.result : null,
      stake: numeric(frame.stake), payout: numeric(frame.payout), crash: numeric(frame.crash),
      reason: (() => { const f = frame as Record<string, unknown>; const v = f.error ?? f.reason ?? f.message ?? f.code;
        return typeof v === 'string' ? v.replace(/[^\p{L}\p{N} _.:,()\/-]/gu, '').slice(0, 160) : null; })() };
    evidence.push(safe);
    if (evidence.length > 30) evidence.shift();
    log(event, safe);
  };
  const operate = async (on: boolean, id: string, timeout = 15_000) => {
    if (!session) throw new Error('connection_lost');
    if (on) session.phase = 'waiting_on_table';
    session.send({ id, email: payload.email, roleta: payload.roleta, action: 'operate', inOperation: on, currency: operatingCurrency });
    log(on ? 'activation_sent' : id.startsWith('cleanup-') ? 'cleanup_sent' : 'deactivation_sent');
    const status = await session.wait(frame => frame.id === id, timeout, on ? 'table_not_confirmed' : 'operation_response_timeout');
    observe(on ? 'activation_response' : id.startsWith('cleanup-') ? 'cleanup_response' : 'deactivation_response', status);
    if (status.ok === false || status.error != null) throw new Error(String(status.error ?? 'operation_rejected'));
    if (hasTable(status) && !matchesTable(status, payload.roleta)) throw new Error('table_not_confirmed');
    if (!on && status.ok !== true && status.inOperation !== false) throw new Error('deactivation_unconfirmed');
    if (on) {
      if (status.onTable !== true) {
        await session.wait(frame => frame.type === 'status' && frame.onTable === true &&
          frame.email === payload.email && matchesTable(frame, payload.roleta), 30_000, 'table_not_confirmed');
      }
      log('on_table_confirmed');
      logTiming('native_table_timing');
    }
  };
  try {
    if (!nonBrl && pre && pre.roleta === payload.roleta && pre.socket.readyState === WebSocket.OPEN) {
      // Already confirmed on this exact table before the signal existed.
      // (Prearm abre a mesa em BRL; moedas != BRL nunca o reaproveitam.)
      socket = pre.socket;
      session = pre.session;
      pre.consumed = true;
      activated = true;
      log('socket_opened');
      log('on_table_confirmed', { prearmed: true });
      log('prearmed_on_table');
      logTiming('native_table_timing');
    } else {
      const w = warm.p ? await warm.p : null;
      if (w && w.socket.readyState === WebSocket.OPEN) {
        // Joined in parallel with the balance check; same table, no wager sent yet.
        warm.used = true;
        socket = w.socket;
        session = w.session;
        activated = true;
        log('socket_opened');
        log('on_table_confirmed', { warm: true });
        console.log(JSON.stringify({ event: 'native_warm_table_timing', betId, joinMs: w.readyAt - w.startedAt,
          signalToTableMs: w.readyAt - Date.parse(signal.created_at), waitedAfterClaimMs: Math.max(0, w.readyAt - claimedAt) }));
        logTiming('native_table_timing');
      } else {
        socket = new WebSocket(wsUrl.toString());
        socket.binaryType = 'arraybuffer';
        session = new NativeBetSocket(socket, betId);
        await session.open();
        log('socket_opened');
        logTiming('native_socket_timing');
        session.phase = 'cleaning';
        await operate(false, `cleanup-${crypto.randomUUID()}`);
        activated = true;
        session.phase = 'activating';
        await operate(true, `operate-${crypto.randomUUID()}`);
      }
    }
    const { data: latestBot } = await db.from('iautobet_bot_settings').select('enabled').eq('user_id', userId).eq('mode', 'real').maybeSingle();
    if (!latestBot?.enabled || Deno.env.get('IAUTOBET_NATIVE_REAL_DISPATCH_ENABLED') !== 'true') throw new Error('bot_stopped');
    await db.from('iautobet_native_execution_locks').update({ phase: 'placing', updated_at: new Date().toISOString() }).eq('bet_id', betId);
    session.phase = 'sending';
    if (session.betSent) throw new Error('duplicate_send');
    // O timing agora é responsabilidade do betsvc: a janela sincronizada dele
    // (queue/executeAuto/awaitAutoRound) coloca a ordem na rodada correta ou a
    // rejeita se a mesa não sincronizar a tempo. NÃO seguramos mais a ordem no
    // backend esperando a abertura reportada — essa espera (antes até 15s)
    // atrasava o envio durante reconexões da mesa e fazia a aposta cair na
    // rodada seguinte ("na fila da próxima rodada"). Disparamos de imediato.
    timing.windowAtSend = session.windowOpen === null ? 'unreported' : session.windowOpen ? 'open' : 'closed';
    if (session.windowChanges.length) timing.lastWindowChange = session.windowChanges[session.windowChanges.length - 1].at;
    if (session.statusSample) console.log(JSON.stringify({ event: 'native_status_fields', betId, keys: session.statusSample }));
    session.betSent = true;
    // betsvc requires every selection as a string (straight "17", not 17).
    const betFrame = { id: betId, email: payload.email, roleta: payload.roleta, chipValue: payload.chipValue,
      legs: payload.legs.map(({ kind, selection, chips }) => ({ kind, selection: String(selection), chips })) };
    console.log(JSON.stringify({ event: 'native_bet_frame', betId, frame: { ...betFrame, email: payload.email.replace(/^(.{2})[^@]*/, '$1***') } }));
    session.send(betFrame);
    timing.sentAt = new Date().toISOString();
    log('bet_sent');
    logTiming('native_bet_sent_timing');
    const waitAck = () => session!.wait(frame => frame.id === betId && frame.type !== 'betResult' && (frame.ok != null || frame.error != null), 30_000, 'bet_ack_timeout');
    let ack = await waitAck();
    observe('bet_ack', ack);
    // "Usuário não está em operação" is an explicit refusal before acceptance:
    // nothing was wagered. Rejoin the table on this same socket and send the
    // SAME bet ID exactly once more, only while the signal is still valid.
    if (ack.ok !== true && isNotInOperation(ack) && Date.parse(signal.expires_at) - Date.now() > 5_000) {
      log('operation_lost_before_bet');
      await operate(true, `reoperate-${crypto.randomUUID()}`);
      // Wait for BetSVC's synced window (event=timer, timerValid=true); on timeout resend anyway.
      log('reoperate_betsopen_wait', { opened: await waitBetsOpen(socket, 20_000) });
      if (Date.parse(signal.expires_at) - Date.now() > 5_000) {
        session.phase = 'sending';
        session.send(betFrame);
        timing.resentAfterReactivationAt = new Date().toISOString();
        log('bet_resent_after_reactivation');
        ack = await waitAck();
        observe('bet_ack', ack);
      } else {
        // Original refusal stands: nothing was wagered; closed below as rejected.
        log('signal_expired_after_betsopen_wait');
      }
    }
    if (ack.ok !== true) { outcome.error = String(ack.error ?? 'bet_rejected'); safeToRelease = true; }
    else if ((ack.game != null || ack.roleta != null || ack.roulette != null || ack.table != null || ack.gateway_roulette != null) && !matchesTable(ack, payload.roleta)) {
      // The service received the order, so a mismatched acknowledgement is uncertain.
      throw new Error('table_not_confirmed');
    }
    else {
      outcome.accepted = true;
      session.accepted = true;
      const acceptedAt = Date.now();
      timing.acceptedAt = new Date(acceptedAt).toISOString();
      session.phase = 'accepted';
      outcome.queued = ack.queued === true;
      outcome.roundId = typeof ack.roundId === 'string' ? ack.roundId : null;
      log('bet_accepted', { queued: outcome.queued, roundId: outcome.roundId });
      logTiming('native_bet_accepted_timing');
      await db.from('iautobet_native_execution_locks').update({ phase: 'accepted', updated_at: new Date().toISOString() }).eq('bet_id', betId);
      session.phase = outcome.queued ? 'queued' : 'waiting_result';
      const { error: pendingError } = await db.from('iautobet_signal_queue').update({ gateway_round_id: outcome.roundId,
        gateway_ack_at: timing.acceptedAt,
        gateway_result: { provider: 'native_1win', betId, accepted: true, queued: outcome.queued, roundId: outcome.roundId, state: 'waiting_result', timing },
        updated_at: new Date().toISOString() }).eq('id', signal.id);
      if (pendingError) log('pending_history_update_failed');
      session.phase = 'waiting_result';
      log('waiting_bet_result', { queued: outcome.queued, roundId: outcome.roundId });
      // An accepted queue acknowledgement may omit roundId. In that case only
      // an explicitly bet-id-correlated result can identify the wager; never
      // infer the round from a table broadcast or the public roulette feed.
       const final = await session.wait(frame => frame.type === 'betResult' &&
         // The documented betResult echoes the request ID. A table broadcast,
         // even during a single-account lock, is not proof for this wager.
          frame.id === betId, Math.max(1, RESULT_MS - (Date.now() - acceptedAt)), 'result_timeout');
        session.resultReceived = true;
       observe('bet_result_received', final);
        rawResultFrame = final;
        if (final.ok === false && final.result == null) {
          providerRejectedAfterQueue = true;
          safeToRelease = true;
          outcome.error = 'provider_result_rejected';
          session.phase = 'failed';
        } else if (final.ok !== true || !['win', 'loss', 'dry-run'].includes(String(final.result)) ||
           hasTable(final) && !matchesTable(final, payload.roleta) ||
           typeof final.roundId !== 'string' || !/^[a-zA-Z0-9_:-]{1,100}$/.test(final.roundId) ||
           outcome.roundId && final.roundId !== outcome.roundId) throw new Error('invalid_bet_result');
        if (!providerRejectedAfterQueue) {
          outcome.roundId = final.roundId as string;
          outcome.result = final.result as 'win' | 'loss' | 'dry-run';
          outcome.crash = numeric(final.crash);
          outcome.payout = numeric(final.payout);
          outcome.stake = numeric(final.stake);
          timing.resultAt = new Date().toISOString();
          if ((outcome.crash != null && (!Number.isInteger(outcome.crash) || outcome.crash < 0 || outcome.crash > 36)) ||
              outcome.payout == null || outcome.stake == null || outcome.stake < 0)
            throw new Error('invalid_bet_result');
          // Save the 1win result first: if anything later fails, this exact
          // betResult stays on record and the bet can be settled from it.
          const { error: milestoneError } = await db.from('iautobet_signal_queue')
            .update({ gateway_provider_result_at: timing.resultAt, gateway_round_id: outcome.roundId,
              gateway_result: { provider: 'native_1win', response: evidence, betId, roundId: outcome.roundId,
                accepted: outcome.accepted, queued: outcome.queued, result: outcome.result,
                payout: outcome.payout, stake: outcome.stake, crash: outcome.crash,
                resultAt: timing.resultAt, timing, state: 'result_received' } })
            .eq('id', signal.id).eq('gateway_request_id', betId);
          if (milestoneError) log('provider_result_milestone_failed');
          // Audit only: count table spins published between the signal and this
          // result. >0 means the wager landed on a later round than intended.
          try {
            const { data: spins } = await db.from('roleta_resultados').select('created_at')
              .eq('roleta', signal.roulette).gt('created_at', new Date(Date.parse(signal.created_at) + 1_000).toISOString()).lt('created_at', new Date(Date.now() - 5_000).toISOString());
            const skipped = Math.max(0, (spins?.length ?? 0));
            timing.skippedRounds = String(skipped);
            if (skipped > 0) log('bet_landed_late_round', { skippedRounds: skipped, queued: outcome.queued });
          } catch { /* audit only */ }
          session.phase = 'completed';
        }
    }
  } catch (error) {
    outcome.error = error instanceof Error ? error.message.slice(0, 200) : 'execution_failed';
    if (session) session.phase = 'failed';
    log('operation_failed', { error: outcome.error, received: session?.received, types: session?.types,
      discardedBetFrames: session?.discardedBetFrames, closeCode: session?.closeCode, closeReason: session?.closeReason,
      socketOpen: socket?.readyState === WebSocket.OPEN });
    if (!session?.betSent) safeToRelease = true;
  } finally {
    // With a confirmed result, stay on the table until settlement tells us
    // whether the next stage of this operation plays the same table.
    // Fora de BRL sempre deixamos a mesa (sem passar a conexão ao próximo gale):
    // cada estágio abre conexão nova, então o payout vem por rodada (não acumulado)
    // e não é preciso o delta de saldo para desambiguar.
    const deferLeave = Boolean(!nonBrl && activated && socket?.readyState === WebSocket.OPEN && session?.resultReceived &&
      outcome.result && outcome.result !== 'dry-run');
    let handedOff = false;
    if (!deferLeave && activated && socket?.readyState === WebSocket.OPEN && (!session?.accepted || session.resultReceived)) {
      try { await operate(false, `deactivate-${crypto.randomUUID()}`, 5_000); }
      catch { if (session?.betSent) safeToRelease = false; outcome.error ??= 'deactivation_unconfirmed'; }
    }
    if (!nonBrl && outcome.result && outcome.result !== 'dry-run') {
      try {
        // Same rules as the pre-bet check: retry a stalled /balance and round
        // DOWN to the cent (1win may report sub-cent decimals), never overstate.
        let reply: Response | null = null;
        for (let attempt = 0; attempt < 3 && !reply?.ok; attempt++) {
          try {
            if (reply) await reply.text().catch(() => '');
            if (attempt) await new Promise(resolve => setTimeout(resolve, 500));
            reply = await fetch(balanceUrl, { signal: AbortSignal.timeout(6_000) });
          } catch { reply = null; }
        }
        if (!reply?.ok) log('post_result_balance_unavailable', { status: reply?.status ?? null });
        if (reply?.ok) {
          const body = await reply.json().catch(() => null);
          const amount = body?.balance ?? body?.data?.balance;
          if (body?.ok === true && typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 &&
              (!body.currency || body.currency === 'BRL'))
            outcome.balance = Math.floor(amount * 100 + 1e-9) / 100;
          else log('post_result_balance_unconfirmed', { okField: body?.ok ?? null, type: typeof amount, currency: body?.currency ?? null });
          if (outcome.balance != null) {
            const checkedAt = new Date().toISOString();
             const { error: balanceError } = await db.from('iautobet_accounts').update({ last_balance: outcome.balance, balance_confirmed_at: checkedAt,
              last_check_at: checkedAt, updated_at: checkedAt }).eq('user_id', userId).eq('house', '1win').eq('username', payload.email);
             if (!balanceError) {
               timing.balanceAt = checkedAt;
               await db.from('iautobet_signal_queue').update({ gateway_balance_checked_at: checkedAt })
                 .eq('id', signal.id).eq('gateway_request_id', betId);
               log('balance_updated', { balance: outcome.balance });
             } else { outcome.balance = null; log('balance_persistence_failed'); }
          }
        }
      } catch { /* never fabricate balance */ }
    }
     if (outcome.result && outcome.result !== 'dry-run') {
       // On a connection handed over from the previous stage, 1win reports the
       // payout cumulatively; derive this bet's own payout only when the
       // confirmed balance moved by exactly that amount.
       const rawPayout = outcome.payout;
       let impliedZero = false;
       if (session) {
         const derived = perBetPayout(rawPayout, session.payoutBase, session.balanceBase, outcome.balance);
         timing.connectionId = session.connectionId;
         timing.connectionSeq = String(session.settledOnConnection + 1);
         if (session.prevBetId) { timing.prevBetId = session.prevBetId; timing.prevRoundId = session.prevRoundId ?? ''; }
         if (session.payoutBase != null) timing.connectionTotalBefore = String(session.payoutBase);
         if (session.balanceBase != null) timing.balanceBase = String(session.balanceBase);
         if (rawPayout == null && rawResultFrame) {
           const decision = impliedZeroPayout({ frame: rawResultFrame, betId, chipValue: payload.chipValue,
             totalStake: Number(signal.total_stake), legs: Array.isArray(signal.legs) ? signal.legs : [],
             payoutBase: session.payoutBase, balanceBase: session.balanceBase, balance: outcome.balance,
             prevBetId: session.prevBetId, prevRoundId: session.prevRoundId });
           timing.payoutField = decision.payoutField;
           timing.impliedZero = decision.reason;
           // Off by default: the decision is only recorded until enabled after review.
           if (decision.payout != null && Deno.env.get('IAUTOBET_IMPLIED_ZERO_PAYOUT') === 'enabled') {
             impliedZero = true;
             const providerResult = outcome.result;
             outcome.payout = decision.payout;
             outcome.result = decision.payout > 0 ? 'win' : 'loss';
             for (let i = evidence.length - 1; i >= 0; i--) {
               const frame = evidence[i];
               if (frame.type === 'betResult' && frame.id === betId) {
                 evidence[i] = { ...frame, payout: decision.payout, result: outcome.result, providerPayout: null,
                   providerResult, payoutBase: session.payoutBase, payoutSource: decision.reason };
                 break;
               }
             }
             log('payout_implied_zero_cumulative', { payout: decision.payout, balance: outcome.balance });
           } else log('implied_zero_not_applied', { reason: decision.reason, field: decision.payoutField });
         }
         if (derived.normalized) {
           outcome.payout = derived.payout;
           timing.providerPayout = String(rawPayout);
           timing.payoutBase = String(session.payoutBase);
           for (let i = evidence.length - 1; i >= 0; i--) {
             const frame = evidence[i];
             if (frame.type === 'betResult' && frame.id === betId) {
               evidence[i] = { ...frame, payout: derived.payout, providerPayout: rawPayout, payoutBase: session.payoutBase };
               break;
             }
           }
           log('payout_normalized_from_connection_total', { payout: derived.payout, balance: outcome.balance });
         }
         const connectionTotal = rawPayout ?? (impliedZero ? 0 : null);
         session.payoutBase = connectionTotal != null && outcome.balance != null ? connectionTotal : null;
         session.balanceBase = connectionTotal != null && outcome.balance != null ? outcome.balance : null;
         session.prevBetId = null; session.prevRoundId = null;
       }
       // Persist provider evidence before settlement, so a later ingest can
       // retry only the database transaction, never the 1win wager.
      try {
          const { error: evidenceError } = await db.from('iautobet_signal_queue').update({ gateway_result: {
           provider: 'native_1win', response: evidence, betId, roundId: outcome.roundId,
           accepted: outcome.accepted, queued: outcome.queued, result: outcome.result,
           payout: outcome.payout, stake: outcome.stake, crash: outcome.crash,
            resultAt: timing.resultAt ?? null, timing,
           newBalance: outcome.balance, state: 'settlement_pending',
         } }).eq('id', signal.id).eq('gateway_request_id', betId);
         if (evidenceError) throw new Error('evidence_write_failed');
         // A loss or a win without payout is settled only when the confirmed balance
         // proves the exact amount (never estimated); otherwise the normal path below
         // still records a strategic win/loss with the financial value pending review.
         const settlementRpc = nonBrl
           ? 'recover_iautobet_native_result_nonbrl'
           : outcome.result === 'loss' && outcome.payout == null
           ? 'recover_iautobet_native_null_payout_loss'
           : outcome.result === 'win' && outcome.payout == null
           ? 'recover_iautobet_native_null_payout_win'
           : 'recover_iautobet_native_real_bet';
         // BRL settles only with a confirmed absolute balance. Non-BRL has no
         // absolute balance from 1win, so it settles from the signed net payout
         // of the round (never estimated); the DB function rejects a null payout.
         const canSettle = nonBrl ? (outcome.result != null && outcome.result !== 'dry-run') : (outcome.balance != null);
         let { data: settled, error: settlementError } = canSettle
           ? await db.rpc(settlementRpc, { p_signal_id: payload.signalId })
           : { data: null, error: null };
         // Same signal and bet ID: the RPC locks the row and returns duplicate once
         // settled, so an immediate retry after a timeout can never settle twice.
         for (const delay of SETTLEMENT_RETRY_DELAYS_MS) {
           if (!canSettle || !isTransientSettlementError(settlementError)) break;
           if (await isCanonicallySettled(betId, outcome.result)) break;
           log('settlement_timeout_retry', { delayMs: delay, reason: settlementError?.message?.slice(0, 120) });
           await new Promise(resolve => setTimeout(resolve, delay));
           ({ data: settled, error: settlementError } = await db.rpc(settlementRpc, { p_signal_id: payload.signalId }));
         }
          if (settlementError || !settled?.ok) {
            // The RPC transaction can commit even when its HTTP response is lost or
            // decoded ambiguously. Re-read the exact bet before stopping a healthy bot.
            const confirmed = await isCanonicallySettled(betId, outcome.result);
            if (confirmed) {
              outcome.ok = true;
              outcome.error = null;
              log('native_settlement_confirmed_after_ambiguous_response');
              if (session) { session.prevBetId = betId; session.prevRoundId = outcome.roundId; session.settledOnConnection++; }
            } else {
              log('settlement_retry_required', { reason: settled?.diagnostic ?? settlementError?.message?.slice(0, 180) ?? settled?.error ?? 'unknown' });
              outcome.error = 'settlement_reconciliation_required';
              // An unsettled bet cannot anchor the next stage's connection total.
              if (session) { session.payoutBase = null; session.balanceBase = null; }
            }
           } else { outcome.ok = true; outcome.error = null;
             if (session) { session.prevBetId = betId; session.prevRoundId = outcome.roundId; session.settledOnConnection++; }
            log('native_settled_timing', { resultToSettlementMs: Date.now() - Date.parse(timing.resultAt ?? new Date().toISOString()),
              signalToSettlementMs: Date.now() - Date.parse(signal.created_at) }); }
       } catch (error) {
         log('settlement_retry_required', { reason: error instanceof Error ? error.message : 'unknown' });
        outcome.error = 'settlement_reconciliation_required';
      }
    }
    if (deferLeave) {
      // Hand the live table connection to the next stage (gale) of this same
      // operation on this same table, so it is already on the table when the
      // betting window opens. Otherwise leave while we still own the lock.
      let next: Record<string, unknown> | null = null;
      const chainStartedAt = pre?.chainStartedAt ?? requestStartedAt;
      if (outcome.ok && !outcome.error && Date.now() - chainStartedAt < CHAIN_BUDGET_MS && socket?.readyState === WebSocket.OPEN) {
        for (let attempt = 0; attempt < 5 && !next; attempt++) {
          if (attempt) await new Promise(resolve => setTimeout(resolve, 400));
          const { data } = await db.from('iautobet_signal_queue')
            .select('signal_id,gateway_roulette,chip_value,legs')
            .eq('user_id', userId).or(`operation_id.eq.${signal.operation_id},meta->>direct_prev_operation_id.eq.${signal.operation_id}`)
            .is('gateway_request_id', null).is('acked_at', null)
            .gt('expires_at', new Date().toISOString())
            .order('created_at', { ascending: true }).limit(1).maybeSingle();
          if (data) next = data;
        }
      }
      if (next && next.gateway_roulette === payload.roleta && session && socket && socket.readyState === WebSocket.OPEN) {
        session.prepareNextBet();
        chain.next = { socket, session, roleta: payload.roleta, userId, chainStartedAt,
          body: { signalId: next.signal_id, email: payload.email, roleta: next.gateway_roulette, chipValue: Number(next.chip_value), legs: next.legs } };
        handedOff = true;
        log('table_kept_for_next_stage');
        // Short fixed pause, then send the gale right away (same as wakeNextStage).
        await new Promise(r => setTimeout(r, 500));
      } else if (socket?.readyState === WebSocket.OPEN) {
        // The result is already confirmed: a failed leave must not stop Real.
        try { await operate(false, `deactivate-${crypto.randomUUID()}`, 5_000); }
        catch { log('deactivation_unconfirmed_after_result'); }
      }
    }
    if (outcome.result === 'dry-run' && !outcome.error) { outcome.ok = true; safeToRelease = true; }
     if (!outcome.result || outcome.result === 'dry-run') {
       await db.from('iautobet_signal_queue').update({ gateway_result: { provider: 'native_1win',
         response: evidence, betId: outcome.betId, roundId: outcome.roundId,
         accepted: outcome.accepted, queued: outcome.queued, result: outcome.result,
         payout: outcome.payout, stake: outcome.stake, crash: outcome.crash,
          resultAt: timing.resultAt ?? null, timing,
          newBalance: outcome.balance, error: outcome.error,
          terminalRejected: providerRejectedAfterQueue } }).eq('id', signal.id);
     }
     if (safeToRelease || outcome.ok) {
      const { error } = await db.from('iautobet_native_execution_locks').update({ active: false, phase: outcome.result ? 'settled' : 'rejected', updated_at: new Date().toISOString() }).eq('bet_id', betId);
      if (error) { outcome.error ??= 'lock_release_unavailable'; if (handedOff) { chain.next = null; handedOff = false; try { socket?.close(); } catch { /* closed */ } } }
       else if (outcome.ok && outcome.result && outcome.result !== 'dry-run' && !handedOff) {
         const runtime = (globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime;
         const nextStage = wakeNextStage();
         if (runtime) runtime.waitUntil(nextStage);
         else await nextStage;
       }
    } else {
      await db.from('iautobet_native_execution_locks').update({ phase: 'reconciliation_required', updated_at: new Date().toISOString() }).eq('bet_id', betId);
      outcome.error ??= 'outcome_uncertain_manual_reconciliation_required';
    }
    if (!handedOff && session?.finish()) {
      try { socket?.close(); } catch { /* already closed */ }
      log('socket_closed', { closeCode: session.closeCode, closeReason: session.closeReason, received: session.received, types: session.types,
        discardedBetFrames: session.discardedBetFrames });
    }
    // No bookmaker result is not a loss. Close this signal as blocked only after
    // the socket has finished; the original bet ID remains claimed forever.
    // A confirmed result with a failed settlement must remain locked for audit.
    if (session?.betSent && !outcome.result && !safeToRelease) {
      const { data: blocked, error: blockError } = await db.rpc('block_unresolved_iautobet_native_real_bet', {
        p_signal_id: payload.signalId, p_bet_id: betId,
      });
      if (blockError || !blocked) log('blocked_history_update_failed', { error: 'manual_reconciliation_required' });
      else { entryClosedAsBlocked = true; log('signal_blocked_result_unconfirmed'); }
    }
    if (safeToRelease && session?.betSent && (!outcome.accepted || providerRejectedAfterQueue) && outcome.error) {
      const { data: rejected, error: rejectionError } = await db.rpc('finalize_rejected_iautobet_native_real_stage', {
        p_signal_id: payload.signalId, p_bet_id: betId,
      });
      if (rejectionError || !rejected?.ok) log('explicit_rejection_finalize_failed', { reason: rejected?.error ?? rejectionError?.code ?? 'unknown' });
    }
    // The table never confirmed (or the socket dropped) before any bet frame:
    // close only this stage so it cannot block every later signal.
    if (safeToRelease && session && !session.betSent && !outcome.result) {
      const { data: closed, error: closeError } = await db.rpc('close_unsent_iautobet_native_real_stage', {
        p_signal_id: payload.signalId, p_bet_id: betId,
      });
      if (closeError || !closed?.ok) log('unsent_stage_close_failed', { reason: closed?.error ?? closeError?.code ?? 'unknown' });
    }
  }
   // An explicit 1win refusal with no result means nothing was wagered: close
   // only this attempt and keep Real running. Chip divergence still stops.
   const unplacedRefusal = safeToRelease && !outcome.result && (!outcome.accepted || providerRejectedAfterQueue) &&
     outcome.error !== 'chipValue acima do teto';
   // A single entry that lost its connection (or got no result) is already
   // closed as blocked and its bet ID stays claimed forever; Real keeps
   // trying the next signals instead of shutting down for one bad entry.
   const isolatedEntryFailure = entryClosedAsBlocked && outcome.error !== 'chipValue acima do teto';
   if (outcome.error && unplacedRefusal) log('unplaced_refusal_ignored', { reason: outcome.error.slice(0, 120) });
   else if (outcome.error && isolatedEntryFailure) log('isolated_entry_failure_kept_real', { reason: outcome.error.slice(0, 120) });
   else if (outcome.error) await stopForSafety(outcome.error);
   return response(outcome, outcome.ok && !outcome.error ? 200 : outcome.error?.includes('timeout') ? 504 : 502);
}