import { createClient } from 'npm:@supabase/supabase-js@2';

const ADMIN_EMAIL = 'datacompy71@gmail.com';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  try {
    const db = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: userResult } = await db.auth.getUser(jwt);
    const user = userResult.user;
    if (!user) return json({ error: 'Entre na conta antes de ativar o acesso.' }, 401);
    if (user.email?.toLowerCase() !== ADMIN_EMAIL) {
      return json({ error: 'Este e-mail não pode criar o acesso inicial.' }, 403);
    }
    if (!user.email_confirmed_at) return json({ error: 'Confirme seu e-mail antes de continuar.' }, 403);

    const { data: existingRole, error: existingRoleError } = await db
      .from('user_roles')
      .select('id')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();
    if (existingRoleError) {
      return json({ error: 'Não foi possível verificar sua permissão administrativa.' }, 500);
    }
    if (existingRole) return json({ ok: true, already_active: true });

    const { count, error: countError } = await db
      .from('user_roles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'admin');
    if (countError) return json({ error: 'Não foi possível verificar o acesso administrativo.' }, 500);
    if ((count ?? 0) > 0) return json({ error: 'O acesso inicial já foi criado.' }, 409);

    const { error: roleError } = await db
      .from('user_roles')
      .upsert({ user_id: user.id, role: 'admin' }, { onConflict: 'user_id,role' });
    if (roleError) {
      return json({ error: 'Não foi possível conceder a permissão administrativa.' }, 500);
    }

    return json({ ok: true });
  } catch (error) {
    console.error('bootstrap-admin failed:', error);
    return json({ error: 'Não foi possível restaurar o acesso administrativo.' }, 500);
  }
});