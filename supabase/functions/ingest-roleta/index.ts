import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { dispatchNativeSignal, prearmSignature, selectParallelAccounts } from '../_shared/nativeDispatch.ts';

const ResultSchema = z.object({
  roleta: z.string().min(1).max(100),
  numero: z.number().int().min(0).max(36),
  cor: z.string().min(1).max(20),
  dealer: z.string().max(100).optional(),
  dealer_foto_url: z.string().url().max(500).optional(),
  provider: z.string().min(1).max(40).default('pragmatic'),
  table_external_id: z.string().min(1).max(120).optional(),
  round_id: z.string().min(1).max(160).optional(),
  occurred_at: z.string().datetime({ offset: true }).optional(),
  raw_payload: z.record(z.unknown()).optional(),
});

const BodySchema = z.object({
  api_key: z.string().min(1),
  results: z.array(ResultSchema).min(1).max(100).optional(),
}).and(ResultSchema.partial()).superRefine((body, ctx) => {
  if (!body.results && (!body.roleta || body.numero === undefined || !body.cor)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'result or results is required' });
  }
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method !== 'POST') {
    return json({ error: 'method not allowed' }, 405);
  }

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return json({ error: 'invalid body', details: parsed.error.flatten().fieldErrors }, 400);
    }

    const { api_key } = parsed.data;

    const expectedKey = Deno.env.get('ROLETA_INGEST_KEY');
    if (!expectedKey || api_key !== expectedKey) {
      return json({ error: 'unauthorized' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    const incoming = parsed.data.results ?? [{
      roleta: parsed.data.roleta!, numero: parsed.data.numero!, cor: parsed.data.cor!,
      dealer: parsed.data.dealer, dealer_foto_url: parsed.data.dealer_foto_url,
      provider: parsed.data.provider ?? 'pragmatic', table_external_id: parsed.data.table_external_id,
      round_id: parsed.data.round_id, occurred_at: parsed.data.occurred_at,
      raw_payload: parsed.data.raw_payload,
    }];
    const rows = incoming.map((item, index) => {
      const tableExternalId = item.table_external_id ?? item.roleta;
      const sequence = item.raw_payload?.sequence;
      // Without a provider round/sequence/time, use arrival time so a repeated
      // number+colour is never silently dropped as a duplicate round.
      const fallbackIdentity = sequence ?? item.occurred_at ?? `${item.numero}:${item.cor}:${Date.now()}:${index}`;

      return {
        ...item,
        table_external_id: tableExternalId,
        round_id: item.round_id ?? `fallback:${tableExternalId}:${String(fallbackIdentity)}`.slice(0, 160),
        raw_payload: item.raw_payload ?? {},
      };
    });

    const receivedAt = Date.now();
    const { error } = await supabase.from('roleta_resultados').upsert(rows, {
      onConflict: 'provider,table_external_id,round_id',
      ignoreDuplicates: true,
    });

    if (error) {
      console.error('insert error', error);
      return json({ error: 'insert failed' }, 500);
    }

    const latest = new Map<string, typeof rows[number]>();
    for (const row of rows) latest.set(`${row.provider}:${row.table_external_id}`, row);
    await supabase.from('roleta_mesas').upsert([...latest.values()].map((row) => ({
      provider: row.provider,
      external_id: row.table_external_id,
      name: row.roleta,
      status: 'online',
      dealer: row.dealer ?? null,
      dealer_foto_url: row.dealer_foto_url ?? null,
      last_round_id: row.round_id ?? null,
      last_result_at: row.occurred_at ?? new Date().toISOString(),
      last_seen_at: new Date().toISOString(),
    })), { onConflict: 'provider,external_id' });

    await Promise.all([...latest.values()].map((row) =>
      supabase.rpc('confirm_roleta_feed_sample', { p_provider: row.provider, p_external_id: row.table_external_id })
    ));

    // Explicit server-side release only. The new native dispatcher must never
    // start sending financial orders just because ingestion was deployed.
    let dispatchWork: Promise<unknown> = Promise.resolve();
    if (Deno.env.get('IAUTOBET_NATIVE_REAL_DISPATCH_ENABLED') === 'true') {
      const { data: pending, error: pendingError } = await supabase.from('iautobet_signal_queue')
        .select('signal_id,user_id,roulette,gateway_roulette,chip_value,legs,meta,created_at')
        .is('gateway_request_id', null).is('acked_at', null)
        .gt('expires_at', new Date().toISOString())
        .gte('created_at', new Date(Date.now() - 90_000).toISOString())
        .order('created_at', { ascending: true }).limit(100);
      if (pendingError) console.error('native dispatch lookup failed', pendingError);
      // Other accounts must not wait five minutes for a previous account's betResult.
      // One candidate per account in this pass; later ingests pick up remaining queued signals.
      // Accounts with a pre-armed table connection receive the signal there.
      const { data: armed } = await supabase.from('iautobet_native_prearms').select('user_id')
        .gt('expires_at', new Date().toISOString());
      const armedUsers = new Set((armed ?? []).map((row: { user_id: string }) => row.user_id));
      const candidates = selectParallelAccounts((pending ?? []).filter((signal) => !armedUsers.has(signal.user_id)));
      const dispatch: Promise<unknown>[] = candidates.map(async (signal) => {
        try {
          await dispatchNativeSignal(supabase, signal, `ingest:${Date.now() - receivedAt}ms`);
        } catch (failure) {
          console.error('native dispatch transport failed', { signalId: signal.signal_id,
            reason: failure instanceof Error ? failure.name : 'unknown' });
        }
      });
      // Pre-arm: when a Real strategy is one result away from its signal (or a
      // gale is pending), join that table now so the bet goes out immediately.
      // This never places a wager; the bet still needs a verified signal.
      try {
        const busy = new Set([...armedUsers, ...(pending ?? []).map((signal) => signal.user_id)]);
        const { data: bots } = await supabase.from('iautobet_bot_settings').select('user_id').eq('mode', 'real').eq('enabled', true);
        const userIds = (bots ?? []).map((row: { user_id: string }) => row.user_id).filter((id: string) => !busy.has(id));
        if (userIds.length) {
          const [{ data: strategies }, { data: states }, { data: locks }] = await Promise.all([
            supabase.from('iautobet_strategies').select('id,user_id,reading_count').in('user_id', userIds).eq('mode', 'real').eq('active', true).eq('ready', true),
            supabase.from('iautobet_strategy_states').select('strategy_id,user_id,table_name,reading_progress,pending_stage,operation_mode').in('user_id', userIds),
            supabase.from('iautobet_native_execution_locks').select('user_id').in('user_id', userIds).eq('active', true),
          ]);
          const locked = new Set((locks ?? []).map((row: { user_id: string }) => row.user_id));
          const byId = new Map((strategies ?? []).map((row: { id: string; reading_count: number | null }) => [row.id, row]));
          const chosen = new Map<string, string>();
          for (const state of states ?? []) {
            const strategy = byId.get(state.strategy_id);
            if (!strategy || locked.has(state.user_id) || chosen.has(state.user_id)) continue;
            if (state.operation_mode && state.operation_mode !== 'real') continue;
            const count = Number(strategy.reading_count ?? 0);
            // Sequence strategies advance sequence_progress, while repetition and
            // absence strategies advance reading_progress. Either can be one result
            // away from confirmation and must pre-arm the table.
            const progress = Math.max(
              Number(state.reading_progress ?? 0),
              Number(state.sequence_progress ?? 0),
            );
            const near = state.pending_stage != null || (count > 0 && progress >= count - 1);
            if (near) chosen.set(state.user_id, state.table_name);
          }
          if (chosen.size) {
            const { data: mesas } = await supabase.from('roleta_mesas').select('external_id,gateway_roulette')
              .in('external_id', [...new Set(chosen.values())]).not('gateway_roulette', 'is', null);
            const gateway = new Map((mesas ?? []).map((row: { external_id: string; gateway_roulette: string }) => [row.external_id, row.gateway_roulette]));
            const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
            for (const [userId, table] of chosen) {
              const roleta = gateway.get(table);
              if (!roleta || !secret) continue;
              dispatch.push((async () => {
                const signature = await prearmSignature(userId, roleta, secret);
                console.log(JSON.stringify({ event: 'native_prearm_started', userId, roleta }));
                await supabase.functions.invoke('execute-1win-bet', {
                  headers: { 'x-autoroleta-dispatch': signature }, body: { action: 'prearm', userId, roleta },
                }).catch(() => null);
              })());
            }
          }
        }
      } catch (failure) {
        console.error('native prearm lookup failed', failure instanceof Error ? failure.message : 'unknown');
      }
      // EdgeRuntime keeps these requests alive after ingestion responds. On an
      // unsupported runtime we still await parallel dispatches rather than detach them.
      const background = (globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil: (promise: Promise<unknown>) => void } }).EdgeRuntime;
      dispatchWork = Promise.allSettled(dispatch);
      if (background) background.waitUntil(dispatchWork);
    }

    // Reconcile provider evidence separately from dispatch; never resend a claimed bet.
    // Do not delay a fresh signal behind slow /balance calls or an older failed settlement.
    const reconcile = async () => {
      // Retry bookkeeping for exact provider refusals only; never resend the wager.
      const { data: rejectedSignals, error: rejectedLookupError } = await supabase.from('iautobet_signal_queue')
        .select('signal_id,gateway_request_id,gateway_result')
        .is('acked_at', null).not('gateway_request_id', 'is', null)
        .eq('gateway_result->>provider', 'native_1win').eq('gateway_result->>accepted', 'false')
        .order('created_at', { ascending: true }).limit(30);
      if (rejectedLookupError) console.error('native rejection lookup failed', { code: rejectedLookupError.code });
      for (const rejected of rejectedSignals ?? []) {
        if (!rejected.gateway_request_id || rejected.gateway_result?.result != null) continue;
        const rejectionFrames = Array.isArray(rejected.gateway_result?.response) ? rejected.gateway_result.response : [];
        if (!rejectionFrames.some((frame: Record<string, unknown>) =>
          frame?.id === rejected.gateway_request_id && frame?.ok === false)) continue;
        const { data: finalization, error: finalizationError } = await supabase.rpc('finalize_rejected_iautobet_native_real_stage', {
          p_signal_id: rejected.signal_id, p_bet_id: rejected.gateway_request_id,
        });
        if (finalizationError || !finalization?.ok) console.error('native rejection finalization needs attention', {
          signalId: rejected.signal_id, code: finalizationError?.code ?? finalization?.error ?? 'unknown',
        });
      }
      const apiKey = Deno.env.get('BETSVC_API_KEY');
      const wsBase = Deno.env.get('BETSVC_WS_URL');
      if (apiKey && wsBase && /^wss?:\/\//.test(wsBase)) {
        const base = new URL(wsBase.replace(/^ws/, 'http'));
        if (['187.77.240.224', '187.77.240.224.nip.io', 'localhost', '127.0.0.1'].includes(base.hostname)) {
          const { data: missingBalances } = await supabase.from('iautobet_signal_queue')
            .select('id,user_id,gateway_request_id,gateway_result')
            .is('acked_at', null).is('gateway_result_at', null)
            .not('gateway_request_id', 'is', null).limit(10);
          for (const pending of missingBalances ?? []) {
            if (!['win', 'loss'].includes(pending.gateway_result?.result) || pending.gateway_result?.newBalance != null ||
                pending.gateway_result?.provider !== 'native_1win') continue;
            const { data: account } = await supabase.from('iautobet_accounts').select('username')
              .eq('user_id', pending.user_id).eq('house', '1win').maybeSingle();
            if (!account?.username) continue;
            const url = new URL(base);
            url.pathname = '/balance';
            url.search = new URLSearchParams({ email: account.username.trim().toLowerCase(), api_key: apiKey }).toString();
            try {
              const reply = await fetch(url, { signal: AbortSignal.timeout(5_000) });
              if (!reply.ok) continue;
              const body = await reply.json();
              const amount = body?.balance ?? body?.data?.balance;
              if (body?.ok !== true || typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 ||
                  Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001 || (body.currency && body.currency !== 'BRL')) continue;
              await supabase.from('iautobet_signal_queue').update({ gateway_result: {
                ...pending.gateway_result, newBalance: Math.round(amount * 100) / 100,
                balanceCheckedAt: new Date().toISOString(),
              } }).eq('id', pending.id).eq('gateway_request_id', pending.gateway_request_id).is('acked_at', null);
            } catch { /* keep pending for later verified balance */ }
          }
        }
      }
      const { data: recovery, error: recoveryError } = await supabase.rpc('recover_iautobet_native_real_pending');
      if (recoveryError || recovery?.failed) console.error('native result recovery needs attention', {
        code: recoveryError?.code ?? null, failed: recovery?.failed ?? null,
      });
      const { error: timelineError } = await supabase.rpc('close_superseded_iautobet_real_timelines');
      if (timelineError) console.error('native timeline cleanup needs attention', { code: timelineError.code });
    };
    const background = (globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil: (promise: Promise<unknown>) => void } }).EdgeRuntime;
    const recoveryWork = reconcile().catch((error) => console.error('native recovery unavailable', error));
    if (background) background.waitUntil(recoveryWork);
    else await Promise.all([dispatchWork, recoveryWork]);

    return json({ success: true, accepted: rows.length });
  } catch (e) {
    console.error('ingest-roleta error', e);
    return json({ error: 'internal error' }, 500);
  }
});
