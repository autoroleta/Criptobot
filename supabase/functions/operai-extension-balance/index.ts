import { admin, type Db } from '../_shared/iautobetCore.ts';
import { canUseExtension, EXTENSION_LABEL, extensionKeyHash } from '../_shared/extensionKey.ts';
import { buildHistory, localDay, type SimBet } from './history.ts';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'x-bot-key, content-type, apikey, authorization, x-client-info',
  'Cache-Control': 'private, no-store',
  'Content-Type': 'application/json; charset=utf-8',
};
const fail = (status: number, error: string) => new Response(JSON.stringify({ ok: false, error }), { status, headers });

// Only cache aggregates, scoped by key owner. Never cache permissions or balance.
const cache = new Map<string, { version: string; history: ReturnType<typeof buildHistory> }>();
async function historyFor(db: Db, userId: string, updatedAt: string) {
  const since = `${localDay(new Date(Date.now() - 29 * 86400000))}T00:00:00-03:00`;
  const version = `${updatedAt}:${since}`;
  const cached = cache.get(userId);
  if (cached?.version === version) return cached.history;
  const bets: SimBet[] = [];
  for (;;) {
    const { data, error } = await db.from('iautobet_simulated_real_bets')
      .select('bet_id,roleta,status,stake,payout,numero,round_id,balance_after,created_at,settled_at')
      .eq('user_id', userId).or(`created_at.gte.${since},settled_at.gte.${since}`)
      .order('created_at', { ascending: false }).order('bet_id')
      .range(bets.length, bets.length + 499);
    if (error || !data) throw new Error('history_unavailable');
    bets.push(...data);
    if (data.length < 500) break;
  }
  const history = buildHistory(bets);
  const check = await db.from('iautobet_simulated_real_mode').select('updated_at')
    .eq('user_id', userId).eq('enabled', true).maybeSingle();
  if (check.error || check.data?.updated_at !== updatedAt) throw new Error('snapshot_changed');
  cache.delete(userId);
  if (cache.size >= 32) cache.delete(cache.keys().next().value!);
  cache.set(userId, { version, history });
  return history;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'GET') return fail(405, 'method_not_allowed');
  const params = new URL(req.url).searchParams;
  if (params.get('house') !== '1win' || params.get('extension') !== EXTENSION_LABEL ||
      params.getAll('house').length !== 1 || params.getAll('extension').length !== 1) return fail(400, 'invalid_target');
  const key = req.headers.get('x-bot-key')?.trim();
  if (!key || !/^iab_[a-zA-Z0-9_-]{32,128}$/.test(key)) return fail(401, 'invalid_key');
  try {
    const db = admin();
    const auth = await db.from('iautobet_bot_keys').select('id,user_id,last_seen_at')
      .eq('key_hash', await extensionKeyHash(key))
      .eq('label', EXTENSION_LABEL).eq('is_active', true).is('revoked_at', null).maybeSingle();
    if (auth.error) return fail(503, 'auth_unavailable');
    if (!auth.data) return fail(401, 'invalid_key');
    const userId = auth.data.user_id;
    if (!await canUseExtension(db, userId)) return fail(403, 'forbidden');
    const mode = await db.from('iautobet_simulated_real_mode').select('enabled,balance,updated_at')
      .eq('user_id', userId).maybeSingle();
    if (mode.error) return fail(503, 'state_unavailable');
    if (mode.data?.enabled !== true) return fail(409, 'sim_off');
    const balance = Number(mode.data.balance);
    if (mode.data.balance == null || !Number.isFinite(balance) || balance < 0 || !mode.data.updated_at) {
      return fail(503, 'balance_unavailable');
    }
    const history = await historyFor(db, userId, mode.data.updated_at);
    // Record first successful use, then at most once a minute during polling.
    if (!auth.data.last_seen_at || Date.now() - Date.parse(auth.data.last_seen_at) >= 60000) {
      const seen = await db.from('iautobet_bot_keys').update({ last_seen_at: new Date().toISOString() })
        .eq('id', auth.data.id).eq('user_id', userId).eq('is_active', true).is('revoked_at', null)
        .select('id').maybeSingle();
      if (seen.error) return fail(503, 'state_unavailable');
      if (!seen.data) return fail(401, 'invalid_key');
    }
    return new Response(JSON.stringify({
      ok: true, house: '1win', simulated: true, balance, currency: 'BRL', ...history,
      updated_at: mode.data.updated_at,
    }), { headers });
  } catch {
    return fail(503, 'data_unavailable');
  }
});
