import { corsHeaders, json, admin, requireUser } from '../_shared/iautobetCore.ts';
import { verifyAndLinkOnewinId } from '../_shared/oneWinVerify.ts';

// Verifies a 1win profile ID against OperAI's referral base and, when found,
// links it to the signed-in user and grants the 30-day connect bonus once.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const db = admin();
  const user = await requireUser(req, db).catch(() => null);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const input = await req.json().catch(() => ({})) as { onewinId?: unknown };
  const id = typeof input.onewinId === 'string' ? input.onewinId.trim() : '';
  if (!/^\d{5,12}$/.test(id)) return json({ error: 'invalid_id' }, 400);

  const result = await verifyAndLinkOnewinId(db, user.id, id);
  if (!result.ok) {
    const status = result.error === 'id_linked_elsewhere' ? 409 : result.error === 'invalid_id' ? 400 : 503;
    return json({ error: result.error }, status);
  }
  return json(result);
});
