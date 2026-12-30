import { corsHeaders, json, admin, requireUser } from '../_shared/iautobetCore.ts';

async function isAdmin(req: Request) {
  const db = admin();
  const user = await requireUser(req, db);
  if (!user) return false;
  const { data } = await db.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle();
  return !!data;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (!(await isAdmin(req))) return json({ error: 'forbidden' }, 403);
  return json({
    error: 'vps_orchestration_retired',
    message: 'A integração usa somente os endpoints documentados do motor; acesso interno à VPS está desativado.',
  }, 410);
});
