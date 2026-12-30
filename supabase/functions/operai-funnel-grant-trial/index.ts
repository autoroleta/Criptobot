import { corsHeaders, json, admin, requireUser } from '../_shared/iautobetCore.ts';

// Confere o depósito do lead no onewinhub (valor já convertido para BRL) e, se
// ≥ R$50, libera o modo real. O lead do funil não usa mais Real Simulado — ele
// opera no Demo forçado (iautobet_demo_script) até converter. "Liberar o real"
// aqui significa:
//   1) abrir a janela operai_trials (gate do real para quem não tem licença
//      premium) de forma permanente — o real continua liberado depois, só com
//      CTA de upgrade;
//   2) gravar um marcador de conversão (licença status='trial' plan='funil_real').
// NÃO cria licença status='active' de propósito: o premium (IA / gestão avançada
// / comunidade) continua atrás da assinatura. O ganho do depósito é só o real.

const ONEWINHUB_URL = 'https://postback.187-77-240-224.sslip.io/operai/deposito';
const ONEWINHUB_TOKEN = Deno.env.get('OPERAI_VERIFY_TOKEN') || 'op_03563345c124eac73cdeea0cebd1d8b21f071d79';
const MIN_DEPOSIT = 50; // em BRL — o onewinhub já converte USD→BRL antes de comparar.
const CONVERSION_PLAN = 'funil_real';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const db = admin();
  const user = await requireUser(req, db).catch(() => null);
  if (!user) return json({ error: 'unauthorized' }, 401);

  // Já convertido antes? (idempotente) — marcador de conversão do funil.
  const { data: marker } = await db
    .from('roleta_licenses')
    .select('id')
    .eq('auth_user_id', user.id)
    .eq('plan', CONVERSION_PLAN)
    .limit(1)
    .maybeSingle();
  if (marker) return json({ ok: true, already: true });

  // ID da corretora do lead.
  const { data: integ } = await db
    .from('operai_1win_id_integrations')
    .select('onewin_profile_id')
    .eq('user_id', user.id)
    .maybeSingle();
  const onewinId = String(integ?.onewin_profile_id || '').replace(/\D/g, '');
  if (!/^[0-9]{3,20}$/.test(onewinId)) return json({ ok: false, reason: 'no_id' }, 200);

  // Consulta o depósito no onewinhub (total_depositado já em BRL).
  let dep: { total_depositado?: number; qualifica?: boolean } = {};
  try {
    const r = await fetch(`${ONEWINHUB_URL}?user_id=${onewinId}&minimo=${MIN_DEPOSIT}&secret=${ONEWINHUB_TOKEN}`);
    dep = await r.json();
  } catch {
    return json({ ok: false, reason: 'verify_unavailable' }, 200);
  }
  if (!dep.qualifica) {
    return json({ ok: false, reason: 'insufficient', total: Number(dep.total_depositado || 0), minimo: MIN_DEPOSIT }, 200);
  }

  // Depósito confirmado → marca a conversão (tier B) e abre a janela do real.
  const now = new Date().toISOString();
  const farFuture = new Date(Date.now() + 100 * 365 * 86400000).toISOString();

  // Telefone do lead: roleta_licenses.phone é NOT NULL, então precisa ser enviado
  // (sem ele o insert do marcador falhava em silêncio e a conversão nunca completava).
  const { data: prof } = await db
    .from('autoroleta_profiles')
    .select('phone')
    .eq('user_id', user.id)
    .maybeSingle();
  const phone = String(prof?.phone || '').replace(/\D/g, '') || onewinId;

  // Marcador de conversão = tier B (não destrava premium: status != 'active').
  // É o que os entitlements leem para liberar o modo real, então uma falha aqui
  // precisa ser reportada (não pode ser best-effort silencioso).
  const { error: markErr } = await db.from('roleta_licenses').insert({
    auth_user_id: user.id, phone, plan: CONVERSION_PLAN, status: 'trial', amount_paid: 0, activated_at: now, expires_at: null,
  });
  if (markErr && markErr.code !== '23505') return json({ ok: false, reason: 'unlock_failed', detail: markErr.message }, 200);

  // Janela operai_trials: o gate do real (guard_operai_trial) exige ends_at no
  // futuro para lead sem licença premium. Deixamos permanente para o real seguir
  // liberado; o CTA de upgrade fica por conta do banner de plano.
  const { error: trialErr } = await db
    .from('operai_trials')
    .upsert({ user_id: user.id, ends_at: farFuture }, { onConflict: 'user_id' });
  if (trialErr) return json({ ok: false, reason: 'unlock_failed', detail: trialErr.message }, 200);

  return json({ ok: true, unlocked: true, total: Number(dep.total_depositado || 0) });
});
