import { admin, json } from '../_shared/iautobet.ts';
import { requireUser } from '../_shared/iautobetCore.ts';
import { catalogConfig, catalogGet, CatalogHttpError, numericSeq, validatePage } from '../_shared/pragmaticCatalog.ts';

const db = admin();
const fail = (code: string, status = 503, extra: Record<string, unknown> = {}) => json({ error: code, ...extra }, status);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  } });
  if (req.method !== 'POST') return fail('method_not_allowed', 405);
  const secret = Deno.env.get('CATALOG_SYNC_SECRET');
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  // Either the server-only scheduler secret or an authenticated administrator.
  if (!secret || !token || token !== secret) {
    const user = await requireUser(req, db).catch(() => null);
    if (!user) return fail('unauthorized', 401);
    const { data } = await db.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle();
    if (!data) return fail('forbidden', 403);
  }
  const sync = (await req.json().catch(() => ({}))) as { action?: string };
  let config;
  try { config = catalogConfig(); } catch { return fail('invalid_catalog_configuration', 503); }
  const { missing, base, token: apiToken, productId, tables, subscriptionKey } = config;
  if (missing.length) return fail('awaiting_configuration', 503, { missing: [...missing, ...(secret ? [] : ['CATALOG_SYNC_SECRET'])] });
  if (!secret && sync.action !== 'status') return fail('awaiting_configuration', 503, { missing: ['CATALOG_SYNC_SECRET'] });
  // Return bigint cursors as decimal strings; JSON numbers lose precision beyond 2^53.
  const { data: state, error: stateError } = await db.rpc('get_pragmatic_catalog_state', {
    p_product_id: productId, p_subscription_key: subscriptionKey,
  });
  if (stateError) return fail('state_unavailable');
  if (sync.action === 'status') return json({ configured: Boolean(secret),
    missing: secret ? [] : ['CATALOG_SYNC_SECRET'], tables, subscription_key: subscriptionKey,
    last_success_at: state?.last_success_at ?? null, cursor_seq: state?.cursor_seq ?? null,
    last_error: state?.last_error ?? null });

  try {
    const health = await catalogGet(base, apiToken, '/health');
    if (!health || typeof health !== 'object' || (health as Record<string, unknown>).status === 'error') throw new Error('unhealthy_source');
    const inventory = await catalogGet(base, apiToken, '/tables') as { tables?: Array<{ table_id: string }> };
    if (!Array.isArray(inventory?.tables) || tables.some((id) => !inventory.tables?.some((t) => t.table_id === id))) {
      throw new Error('unauthorized_table');
    }
    let previous = state?.cursor_seq != null ? String(state.cursor_seq) : '0';
    let source = state?.source_instance_id ?? null;
    let inserted = 0;
    let pages = 0;
    // Bounded for edge function runtime; next scheduler call continues from the committed cursor.
    do {
      const snapshot = !source;
      const raw = await catalogGet(base, apiToken, snapshot ? '/snapshot' : '/rounds', snapshot
        ? { table_ids: tables.join(','), per_table: '100' }
        : { table_ids: tables.join(','), after_seq: previous, limit: '500', source_instance_id: source });
      const page = validatePage(raw, snapshot ? 'snapshot' : 'incremental', tables, previous);
      if (source && source !== page.source_instance_id) throw new Error('source_instance_changed');
      const next = snapshot ? page.high_watermark! : page.next_cursor!;
      if (!snapshot && page.has_more && numericSeq(next) <= numericSeq(previous)) throw new Error('cursor_not_advancing');
      const { data, error } = await db.rpc('commit_pragmatic_catalog_page', {
        p_product_id: productId, p_subscription_key: subscriptionKey, p_source_instance_id: page.source_instance_id,
        p_expected_cursor: previous, p_next_cursor: next, p_items: page.items, p_snapshot: snapshot,
      });
      if (error) throw new Error(`commit_failed:${error.code ?? 'unknown'}`);
      inserted += data ?? 0;
      source = page.source_instance_id;
      previous = next;
      pages++;
      if (!page.has_more) break;
    } while (pages < 4);
    return json({ success: true, inserted, pages, cursor_seq: previous });
  } catch (error) {
    // Never log URL, headers, token, or untrusted upstream error bodies.
    const code = error instanceof CatalogHttpError ? `catalog_http_${error.status}` :
      error instanceof Error && /^(invalid_|unauthorized_table|unhealthy_source|source_instance_changed|cursor_not_advancing|duplicate_round_conflict)/.test(error.message)
        ? error.message : error instanceof Error && error.message.startsWith('commit_failed:') ? error.message : 'catalog_unavailable';
    // Do not advance cursor or overwrite a concurrent successful state with a stale error.
    if (state) await db.from('catalog_consumer_state').update({ last_error: code, last_error_at: new Date().toISOString() })
      .eq('product_id', productId).eq('subscription_key', subscriptionKey).eq('cursor_seq', state.cursor_seq);
    return fail(code, error instanceof CatalogHttpError && [401, 403, 409, 410, 429].includes(error.status) ? error.status : 503,
      error instanceof CatalogHttpError && error.status === 429 ? { retry_after: error.retryAfter } : {});
  }
});
