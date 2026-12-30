import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { admin, requireUser } from '../_shared/iautobetCore.ts';

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const db = admin();
  let caller;
  try { caller = await requireUser(req, db); } catch { return reply({ error: 'auth_required' }, 401); }
  if (!caller) return reply({ error: 'auth_required' }, 401);
  const { data: isAdmin } = await db.rpc('has_role', { _user_id: caller.id, _role: 'admin' });
  if (!isAdmin) return reply({ error: 'forbidden' }, 403);

  const body = await req.json().catch(() => ({}));
  const userId = typeof body.user_id === 'string' && UUID_RE.test(body.user_id) ? body.user_id : null;
  if (!userId) return reply({ error: 'Usuário inválido.' }, 400);

  const { data: account } = await db.from('iautobet_accounts').select('id, username')
    .eq('user_id', userId).eq('house', '1win').maybeSingle();
  if (!account) return reply({ error: 'Este usuário não tem conta 1win conectada.' }, 404);

  const { data: lock, error: lockError } = await db.from('iautobet_native_execution_locks')
    .select('bet_id').eq('user_id', userId).eq('active', true).limit(1).maybeSingle();
  if (lockError) return reply({ error: 'Não foi possível verificar apostas em andamento.' }, 503);
  if (lock) return reply({ error: 'Há uma aposta aguardando resultado da 1win. Tente de novo em instantes.' }, 409);

  const now = new Date().toISOString();
  await db.from('iautobet_bot_settings').update({ enabled: false, stop_reason: 'admin_1win_disconnect', stopped_at: now })
    .eq('user_id', userId).eq('mode', 'real').eq('enabled', true);

  // Libera o login 1win para ser conectado em outra conta do OperAI.
  const released = `${account.username}#desvinculado-${Date.now()}`;
  const { error } = await db.from('iautobet_accounts').update({
    connected: false, balance_confirmed_at: null, username: released, updated_at: now,
  }).eq('id', account.id);
  if (error) { console.error('admin disconnect', error.message); return reply({ error: 'Não foi possível desconectar.' }, 503); }
  return reply({ ok: true });
});
