// Caminho ADMIN autenticado para leitura de leads/uso de sinais.
// Exige JWT válido + has_role(uid,'admin'). Substitui a leitura direta da
// tabela roleta_signal_usage no frontend do painel.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const FIELDS = 'id, name, phone, email, signals_used, created_at';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!jwt || jwt === anonKey) return json({ error: 'unauthorized' }, 401);

    const db = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    const { data: userRes } = await db.auth.getUser(jwt);
    const user = userRes?.user;
    if (!user) return json({ error: 'unauthorized' }, 401);

    const { data: adminRole, error: roleError } = await db
      .from('user_roles')
      .select('id')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();
    if (roleError) {
      console.error('Admin role lookup failed:', roleError.message);
      return json({ error: 'authorization_check_failed' }, 500);
    }
    if (!adminRole) return json({ error: 'forbidden' }, 403);

    const body = await req.json().catch(() => ({}));
    const action = typeof body.action === 'string' ? body.action : 'list';
    const search = typeof body.search === 'string' ? body.search.trim().slice(0, 120) : '';
    const since = typeof body.since === 'string' ? body.since.slice(0, 40) : '';
    const limit = Math.min(5000, Math.max(1, Number(body.limit) || 5000));

    if (action !== 'list') return json({ error: 'unknown action' }, 400);

    let query = db.from('roleta_signal_usage').select(FIELDS)
      .order('created_at', { ascending: false }).limit(limit);
    if (since) query = query.gte('created_at', since);
    if (search) {
      const esc = search.replace(/[%,]/g, '');
      query = query.or(`name.ilike.%${esc}%,phone.ilike.%${esc}%,email.ilike.%${esc}%`);
    }

    const { data, error } = await query;
    if (error) return json({ error: error.message }, 500);
    return json({ records: data ?? [] });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
