import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { admin, requireUser } from '../_shared/iautobetCore.ts';

// Admin-only support access: sign in as any user. No shared master password;
// requires a signed-in admin, a reason, and every access is logged.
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

  let body: { email?: string; reason?: string; redirect_to?: string } = {};
  try { body = await req.json(); } catch { /* empty */ }
  const email = String(body.email ?? '').trim().toLowerCase();
  const reason = String(body.reason ?? '').trim().slice(0, 300);
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) return reply({ error: 'invalid_email' }, 400);
  if (reason.length < 5) return reply({ error: 'reason_required' }, 400);

  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email, options: { redirectTo: /^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(String(body.redirect_to ?? '')) ? String(body.redirect_to) : undefined } });
  if (error || !data?.properties?.hashed_token || !data.user) return reply({ error: 'user_not_found' }, 404);
  if (data.user.id === caller.id) return reply({ error: 'self' }, 400);

  const { error: logErr } = await db.from('operai_admin_impersonations').insert({
    admin_id: caller.id, target_user_id: data.user.id, target_email: email, reason,
  });
  if (logErr) return reply({ error: 'audit_failed' }, 503);
  return reply({ token_hash: data.properties.hashed_token, action_link: data.properties.action_link, email });
});
