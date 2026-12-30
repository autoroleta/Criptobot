import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Fonte ÚNICA de permissões do OperAI (tiers A/B/C/D).
 * Lê a função canônica do banco `operai_user_entitlements` (que também é usada
 * pelos guards do backend), para não espalhar regras de plano pela UI.
 *
 * Tiers:
 *  A — lead no demo do funil (sem depósito/licença)
 *  B — converteu (depósito R$50) → 7 dias de demo+real, recursos limitados
 *  C — licença paga (mensal/anual/semestral): tudo menos comunidade/masaniello/super IA
 *  D — vitalício: 100%
 *
 * Regra de ouro do produto: nunca esconder função. A UI mostra tudo; o que o
 * tier não cobre vira CTA de conversão (ver useFeatureGate).
 */
export type Capability =
  | 'mode_demo' | 'mode_real' | 'mode_completo'
  | 'ia_all_types' | 'entry_conditional' | 'recovery_real_loss'
  | 'manual_strategy' | 'bets_special' | 'management_advanced'
  | 'masaniello_gerenci' | 'community_ranking' | 'super_ia';

export type Tier = 'A' | 'B' | 'C' | 'D';

export interface Entitlements {
  tier: Tier;
  converted: boolean;      // já depositou R$50 alguma vez (marcador funil_real)
  plan: string | null;     // slug do plano pago ativo, se houver
  bExpiresAt: string | null; // fim da janela de 7 dias do tier B
  caps: Record<Capability, boolean>;
}

const ALL_FALSE: Record<Capability, boolean> = {
  mode_demo: true, mode_real: false, mode_completo: false,
  ia_all_types: false, entry_conditional: false, recovery_real_loss: false,
  manual_strategy: false, bets_special: false, management_advanced: false,
  masaniello_gerenci: false, community_ranking: false, super_ia: false,
};

function parse(raw: unknown): Entitlements {
  const o = (raw ?? {}) as Record<string, unknown>;
  const caps = (o.caps ?? {}) as Partial<Record<Capability, boolean>>;
  return {
    tier: (o.tier as Tier) || 'A',
    converted: Boolean(o.converted),
    plan: (o.plan as string | null) ?? null,
    bExpiresAt: (o.b_expires_at as string | null) ?? null,
    caps: { ...ALL_FALSE, ...caps },
  };
}

export function useEntitlements(userId: string | null | undefined) {
  const [ent, setEnt] = useState<Entitlements | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) { setEnt(parse({ tier: 'A' })); setLoading(false); return; }
    setLoading(true);
    try {
      // A função usa auth.uid() por padrão; não precisa passar o id.
      const { data, error } = await (supabase as unknown as {
        rpc: (fn: string) => Promise<{ data: unknown; error: unknown }>;
      }).rpc('operai_user_entitlements');
      if (error) throw error;
      setEnt(parse(data));
    } catch (e) {
      console.error('entitlements load failed', e);
      setEnt(parse({ tier: 'A' })); // fail-safe: trava tudo (A)
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  /** Permissão para uma capacidade. Enquanto carrega, retorna false (fail-safe). */
  const can = useCallback((c: Capability) => Boolean(ent?.caps?.[c]), [ent]);

  return { ent, tier: ent?.tier ?? null, loading, can, refresh };
}
