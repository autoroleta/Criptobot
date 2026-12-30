import { corsHeaders, json, admin } from '../_shared/iautobetCore.ts';

// Checa se um ID da corretora JÁ está vinculado a uma conta OperAI (reuso).
// Chamado pelo funil do Telegram (ManyLead) como GET:
//   ?user_id=<id>&secret=<token>
// Pública (verify_jwt=false): autentica pelo secret no handler, igual ao hub
// /operai/verificar. Responde { ok, user_id, ja_integrado: 'sim' | 'não' }.
const SECRET = Deno.env.get('ONEWIN_VERIFY_TOKEN') || 'op_03563345c124eac73cdeea0cebd1d8b21f071d79';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const url = new URL(req.url);
  const secret = url.searchParams.get('secret') || req.headers.get('x-secret') || '';
  if (secret !== SECRET) return json({ ok: false, error: 'unauthorized' }, 401);

  const onewinId = String(url.searchParams.get('user_id') || '').replace(/\D/g, '');
  if (!/^[0-9]{3,20}$/.test(onewinId)) return json({ ok: false, error: 'invalid_id' }, 200);

  const db = admin();
  const { data, error } = await db
    .from('operai_1win_id_integrations')
    .select('user_id')
    .eq('onewin_profile_id', onewinId)
    .maybeSingle();
  // Em caso de erro de banco, NÃO bloqueia o lead (fail-open): o app ainda deduplica
  // pela constraint UNIQUE. Retorna 'não' para o funil seguir.
  if (error) return json({ ok: false, error: 'db_error', ja_integrado: 'não' }, 200);

  return json({ ok: true, user_id: onewinId, ja_integrado: data ? 'sim' : 'não' }, 200);
});
