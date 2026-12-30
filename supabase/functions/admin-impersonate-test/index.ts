import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { admin, requireUser } from '../_shared/iautobetCore.ts';

// Admin-only: sign in as the single test account. Never any other user.
const TEST_EMAIL = 'datacompy71@gmail.com';
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const db = admin();
  let caller;
  try { caller = await requireUser(req, db); } catch { return reply({ error: 'auth_required' }, 401); }
  if (!caller) return reply({ error: 'auth_required' }, 401);
  const { data: isAdmin } = await db.rpc('has_role', { _user_id: caller.id, _role: 'admin' });
  if (!isAdmin) return reply({ error: 'forbidden' }, 403);

  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email: TEST_EMAIL });
  if (error || !data?.properties?.hashed_token) return reply({ error: 'link_failed' }, 503);
  console.log(JSON.stringify({ event: 'admin_impersonate_test', admin_id: caller.id, target: TEST_EMAIL }));
  return reply({ token_hash: data.properties.hashed_token, email: TEST_EMAIL });
});
