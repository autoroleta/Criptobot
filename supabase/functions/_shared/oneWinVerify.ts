import { vincularLead } from './crmLead.ts';

export type OneWinVerifyResult =
  | { ok: true; found: true; bonusGranted: boolean; bonusAt: string | null }
  | { ok: true; found: false }
  | { ok: false; error: string };

/**
 * Confirms a 1win profile ID against OperAI's referral base (ONEWIN_VERIFY_URL)
 * and, when found ("liberado"), links it to the signed-in user in
 * operai_1win_id_integrations and grants the one-time 30-day connect bonus.
 *
 * Shared between operai-1win-verify-id (user types the ID manually) and
 * iautobet-visual-connect (ID captured automatically from the VNC login),
 * so both paths confirm against the same base the same way.
 */
export async function verifyAndLinkOnewinId(db: any, userId: string, onewinId: string): Promise<OneWinVerifyResult> {
  if (!/^\d{5,12}$/.test(onewinId)) return { ok: false, error: 'invalid_id' };

  // Endpoint dedicado do 1Win Hub — o MESMO que o funil (ManyLead) usa: /operai/verificar
  // sobre HTTPS, auth por x-secret, contrato { ok:true, cadastrado:bool, liberado:'sim'|'não' }.
  // (Antes apontava para o /postback/verify antigo, que esperava `liberado` booleano — quebrado.)
  // URL fixa do endpoint dedicado (estável, não sensível). Não lê ONEWIN_VERIFY_URL
  // de propósito: esse secret antigo apontava para o endpoint quebrado.
  const base = 'https://postback.187-77-240-224.sslip.io/operai/verificar';
  const token = Deno.env.get('ONEWIN_VERIFY_TOKEN') || '';
  if (!token) return { ok: false, error: 'service_not_configured' };
  const url = new URL(base);
  url.search = '';
  url.searchParams.set('user_id', onewinId);
  let body: Record<string, unknown> | null = null;
  try {
    const res = await fetch(url, { headers: { 'x-secret': token }, signal: AbortSignal.timeout(10_000) });
    body = await res.json().catch(() => null);
  } catch { /* handled below */ }
  if (!body || body.ok !== true) {
    console.error('verify_unavailable', JSON.stringify(body)?.slice(0, 200));
    return { ok: false, error: 'verify_unavailable' };
  }
  if (body.cadastrado !== true) return { ok: true, found: false };

  const { data: owner } = await db.from('operai_1win_id_integrations').select('user_id').eq('onewin_profile_id', onewinId).maybeSingle();
  if (owner && owner.user_id !== userId) return { ok: false, error: 'id_linked_elsewhere' };
  const { error } = await db.from('operai_1win_id_integrations').upsert({ user_id: userId, onewin_profile_id: onewinId, verified_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) return { ok: false, error: error.code === '23505' ? 'id_linked_elsewhere' : 'save_failed' };

  // Bônus de 30 dias por conexão: REMOVIDO por decisão de produto (dez/2026).
  // A integração já foi feita acima; aqui só vincula o lead no CRM. Nenhum
  // trial/bônus é concedido — o acesso é regido pelos entitlements (A/B/C/D).
  await vincularLead(db, userId, onewinId);
  return { ok: true, found: true, bonusGranted: false, bonusAt: null };
}
