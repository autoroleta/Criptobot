import { describe, expect, it } from 'vitest';
import { evaluateUpgradeEligibility, UPGRADE_PLANS, UPGRADE_TARGET, UPGRADE_OFFERS_BY_SOURCE } from '../../supabase/functions/_shared/upgradeEligibility.ts';

const now = new Date('2026-09-12T12:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
const daysAhead = (d: number) => new Date(now.getTime() + d * 86400000).toISOString();

const lic = (over: Record<string, unknown>) => ({
  id: 'lic-1',
  plan: 'mensal',
  status: 'active',
  activated_at: daysAgo(10),
  expires_at: daysAhead(20),
  ...over,
} as any);

describe('evaluateUpgradeEligibility', () => {
  it('mensal com 10 de 30 dias usados: elegível', () => {
    const r = evaluateUpgradeEligibility(lic({}), now);
    expect(r.eligible).toBe(true);
    expect(r.fromPlan).toBe('mensal');
    expect(r.usedPercent).toBeCloseTo(33.3, 1);
  });

  it('mensal com 20 de 30 dias usados: recusa por passar de 50%', () => {
    const r = evaluateUpgradeEligibility(lic({ activated_at: daysAgo(20), expires_at: daysAhead(10) }), now);
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe('over_half');
  });

  it('anual com 300 de 365 dias usados: recusa', () => {
    const r = evaluateUpgradeEligibility(
      lic({ plan: 'anual', activated_at: daysAgo(300), expires_at: daysAhead(65) }),
      now,
    );
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe('over_half');
  });

  it('anual com 100 de 365 dias usados: elegível', () => {
    const r = evaluateUpgradeEligibility(
      lic({ plan: 'anual', activated_at: daysAgo(100), expires_at: daysAhead(265) }),
      now,
    );
    expect(r.eligible).toBe(true);
    expect(r.fromPlan).toBe('anual');
  });

  it('sem licença: recusa', () => {
    expect(evaluateUpgradeEligibility(null, now)).toMatchObject({ eligible: false, reason: 'no_license' });
  });

  it('licença vencida: recusa', () => {
    const r = evaluateUpgradeEligibility(lic({ activated_at: daysAgo(40), expires_at: daysAgo(10) }), now);
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe('expired');
  });

  it('licença inativa: recusa', () => {
    expect(evaluateUpgradeEligibility(lic({ status: 'expired' }), now).reason).toBe('inactive');
  });

  it('já vitalício ou trial: recusa', () => {
    expect(evaluateUpgradeEligibility(lic({ plan: 'vitalicio', expires_at: null }), now).reason).toBe('not_paid_plan');
    expect(evaluateUpgradeEligibility(lic({ plan: 'trial' }), now).reason).toBe('not_paid_plan');
  });
});

describe('mapas de upgrade (origem/destino/ofertas)', () => {
  it('mensal pode migrar para vitalício ou anual; anual só para vitalício', () => {
    expect(UPGRADE_OFFERS_BY_SOURCE.mensal).toEqual(['upgrade_mensal', 'upgrade_mensal_anual']);
    expect(UPGRADE_OFFERS_BY_SOURCE.anual).toEqual(['upgrade_anual']);
  });

  it('cada plano de upgrade tem origem e destino corretos', () => {
    expect(UPGRADE_PLANS.upgrade_mensal).toBe('mensal');
    expect(UPGRADE_TARGET.upgrade_mensal).toBe('vitalicio');
    expect(UPGRADE_PLANS.upgrade_anual).toBe('anual');
    expect(UPGRADE_TARGET.upgrade_anual).toBe('vitalicio');
    expect(UPGRADE_PLANS.upgrade_mensal_anual).toBe('mensal');
    expect(UPGRADE_TARGET.upgrade_mensal_anual).toBe('anual');
  });
});
