import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type OperAIPlanFeatures = {
  demo?: boolean;
  real?: boolean;
  gerenciamento_avancado?: boolean;
  ia_exclusiva?: boolean;
  super_ia?: boolean;
  ranking_estrategias?: boolean;
  grupo_exclusivo?: boolean;
  estrategia_exclusiva?: boolean;
};

export type OperAIPlan = {
  slug: string;
  name: string;
  price_cents: number;
  billing_days: number | null;
  trial_hours: number | null;
  sort_order: number;
  description: string | null;
  features: OperAIPlanFeatures;
};

/** Planos ativos cadastrados em operai_plans (fonte única de verdade), ordenados por sort_order. */
export function useOperAIPlans() {
  const [plans, setPlans] = useState<OperAIPlan[] | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase
          .from('operai_plans')
          .select('slug,name,price_cents,billing_days,trial_hours,sort_order,description,features')
          .eq('is_active', true)
          .order('sort_order', { ascending: true });
        if (!active) return;
        if (error) throw error;
        setPlans((data ?? []) as unknown as OperAIPlan[]);
      } catch (e) {
        console.error('operai_plans fetch failed', e);
        if (active) setPlans([]);
      }
    })();
    return () => { active = false; };
  }, []);

  return plans;
}

export function formatPlanPrice(cents: number): string {
  if (cents === 0) return 'Grátis';
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatPlanBilling(plan: OperAIPlan): string {
  if (plan.billing_days == null) return plan.price_cents === 0 ? '' : 'pagamento único';
  if (plan.billing_days >= 360) return `/${Math.round(plan.billing_days / 365)} ano${plan.billing_days > 365 ? 's' : ''}`;
  if (plan.billing_days >= 170 && plan.billing_days <= 190) return '/6 meses';
  return `/${plan.billing_days} dias`;
}
