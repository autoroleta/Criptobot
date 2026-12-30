import { corsHeaders, json, admin, requireUser, vpsCall, vpsErrorResponse } from '../_shared/iautobetCore.ts';

type VpsTable = {
  id?: string; external_id?: string; table_id?: string; name?: string; title?: string;
  status?: string; dealer?: string; dealer_foto_url?: string; last_round_id?: string;
  last_result_at?: string; last_seen_at?: string; provider?: string; [key: string]: unknown;
};

async function requireAdmin(req: Request) {
  const db = admin();
  const user = await requireUser(req, db);
  if (!user) return { db, user: null, admin: false };
  const { data } = await db.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle();
  return { db, user, admin: !!data };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const auth = await requireAdmin(req);
    if (!auth.user) return json({ error: 'auth_required' }, 401);
    if (!auth.admin) return json({ error: 'forbidden' }, 403);
    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const action = String(body.action ?? 'status');

    if (action === 'set_mode') {
      const id = String(body.id ?? '');
      const mode = String(body.mode ?? 'off');
      if (!id || !['off', 'demo'].includes(mode)) return json({ error: 'invalid_mode' }, 400);
      const { data: table } = await auth.db.from('roleta_mesas')
        .select('catalog_supported,feed_confirmed_at')
        .eq('id', id).maybeSingle();
      if (!table?.catalog_supported || (mode !== 'off' && !table.feed_confirmed_at)) return json({ error: 'roulette_feed_unverified' }, 409);
      const { error } = await auth.db.from('roleta_mesas').update({ auto_mode: mode, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) return json({ error: error.message }, 400);
      return json({ success: true });
    }

    let upstream: Record<string, unknown> | null = null;
    let endpoint = '';
    const attempts = ['/catalog/status', '/catalog/tables', '/tables'];
    let lastError: unknown = null;
    for (const path of attempts) {
      try {
        upstream = await vpsCall<Record<string, unknown>>(path, { action: 'inventory', provider: 'pragmatic' }, 30000);
        endpoint = path;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (!upstream) throw lastError ?? new Error('catalog_endpoint_unavailable');
    const rawTables = Array.isArray(upstream.tables) ? upstream.tables as VpsTable[] : [];
    const now = new Date().toISOString();
    const tables = rawTables.flatMap((table) => {
      const externalId = String(table.external_id ?? table.table_id ?? table.id ?? '').trim();
      if (!externalId) return [];
      return [{
        provider: String(table.provider ?? 'pragmatic').toLowerCase(),
        external_id: externalId,
        name: String(table.name ?? table.title ?? externalId).slice(0, 100),
        status: String(table.status ?? 'unknown').slice(0, 30),
        dealer: typeof table.dealer === 'string' ? table.dealer.slice(0, 100) : null,
        dealer_foto_url: typeof table.dealer_foto_url === 'string' ? table.dealer_foto_url.slice(0, 500) : null,
        last_round_id: typeof table.last_round_id === 'string' ? table.last_round_id.slice(0, 160) : null,
        last_result_at: typeof table.last_result_at === 'string' ? table.last_result_at : null,
        last_seen_at: typeof table.last_seen_at === 'string' ? table.last_seen_at : now,
        metadata: table,
        updated_at: now,
      }];
    });
    if (tables.length) {
      const { error } = await auth.db.from('roleta_mesas').upsert(tables, { onConflict: 'provider,external_id' });
      if (error) return json({ error: error.message }, 500);
    }
    const { data: catalog, error } = await auth.db.from('roleta_mesas').select('*').eq('provider', 'pragmatic').order('last_seen_at', { ascending: false });
    if (error) return json({ error: error.message }, 500);
    return json({
      connected: true,
      endpoint,
      process_active: upstream.process_active ?? upstream.active ?? null,
      version: upstream.version ?? null,
      last_collection_at: upstream.last_collection_at ?? upstream.last_seen_at ?? null,
      tables: catalog ?? [],
    });
  } catch (err) {
    return vpsErrorResponse(err);
  }
});