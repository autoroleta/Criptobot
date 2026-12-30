/**
 * Regras de migração (upgrade) do mensal/anual para o VITALÍCIO.
 *
 * Só é elegível quem tem licença PAGA ATIVA de mensal/anual e usou
 * no máximo 50% do período contratado. Passou de 50% -> nova compra.
 *
 * Este módulo é a única fonte da regra: usado tanto pela consulta
 * (roleta-upgrade-quote) quanto pela concessão (cakto-webhook).
 */

export type UpgradeSourcePlan = 'mensal' | 'anual';
export type UpgradeTargetPlan = 'anual' | 'vitalicio';

/** Plano de upgrade -> plano pago de origem exigido. */
export const UPGRADE_PLANS: Record<string, UpgradeSourcePlan> = {
  upgrade_mensal: 'mensal',
  upgrade_anual: 'anual',
  upgrade_mensal_anual: 'mensal',
};

/** Plano de upgrade -> plano concedido após o pagamento. */
export const UPGRADE_TARGET: Record<string, UpgradeTargetPlan> = {
  upgrade_mensal: 'vitalicio',
  upgrade_anual: 'vitalicio',
  upgrade_mensal_anual: 'anual',
};

/** Ofertas de upgrade disponíveis por plano de origem (ordem de exibição). */
export const UPGRADE_OFFERS_BY_SOURCE: Record<UpgradeSourcePlan, string[]> = {
  mensal: ['upgrade_mensal', 'upgrade_mensal_anual'],
  anual: ['upgrade_anual'],
};

export interface LicenseRow {
  id: string;
  plan: string | null;
  status: string | null;
  activated_at: string | null;
  expires_at: string | null;
  phone?: string | null;
}

export interface EligibilityResult {
  eligible: boolean;
  reason?: 'no_license' | 'not_paid_plan' | 'inactive' | 'expired' | 'over_half' | 'invalid_dates';
  fromPlan?: UpgradeSourcePlan;
  usedPercent?: number;
  daysLeft?: number;
  licenseId?: string;
}

export function evaluateUpgradeEligibility(lic: LicenseRow | null, now = new Date()): EligibilityResult {
  if (!lic) return { eligible: false, reason: 'no_license' };

  const plan = String(lic.plan || '').toLowerCase();
  if (plan !== 'mensal' && plan !== 'anual') return { eligible: false, reason: 'not_paid_plan' };
  if (String(lic.status || '').toLowerCase() !== 'active') return { eligible: false, reason: 'inactive' };

  const start = lic.activated_at ? new Date(lic.activated_at) : null;
  const end = lic.expires_at ? new Date(lic.expires_at) : null;
  if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return { eligible: false, reason: 'invalid_dates' };
  }
  if (end.getTime() <= now.getTime()) return { eligible: false, reason: 'expired', fromPlan: plan };

  const total = end.getTime() - start.getTime();
  const used = Math.max(0, now.getTime() - start.getTime());
  const usedPercent = Math.round((used / total) * 1000) / 10;
  const daysLeft = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000));

  if (usedPercent > 50) {
    return { eligible: false, reason: 'over_half', fromPlan: plan, usedPercent, daysLeft, licenseId: lic.id };
  }

  return { eligible: true, fromPlan: plan, usedPercent, daysLeft, licenseId: lic.id };
}

/** Licença mais recente do telefone informado. */
export async function latestLicenseByPhone(db: any, phone: string): Promise<LicenseRow | null> {
  if (!phone || phone.length < 10) return null;
  const { data } = await db
    .from('roleta_licenses')
    .select('id, plan, status, activated_at, expires_at, phone')
    .eq('phone', phone)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as LicenseRow) ?? null;
}
