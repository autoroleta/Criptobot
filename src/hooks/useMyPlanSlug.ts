import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Slug do plano pago ativo do usuário (roleta_licenses.plan), lido separadamente
 * de useHasActiveLicense para não alterar esse hook já usado em vários pontos.
 * null = sem licença paga ativa (trial/sem plano); undefined = carregando.
 */
export function useMyPlanSlug(userId: string | null): string | null | undefined {
  const [planSlug, setPlanSlug] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    if (!userId) { setPlanSlug(null); return; }
    setPlanSlug(undefined);
    void (async () => {
      try {
        const { data } = await supabase
          .from('roleta_licenses')
          .select('plan,expires_at')
          .eq('auth_user_id', userId)
          .eq('status', 'active')
          .order('activated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!active) return;
        const ok = !!data && (!data.expires_at || new Date(data.expires_at).getTime() > Date.now());
        setPlanSlug(ok ? (data?.plan ?? null) : null);
      } catch (e) {
        console.error('plan slug check failed', e);
        if (active) setPlanSlug(null);
      }
    })();
    return () => { active = false; };
  }, [userId]);

  return planSlug;
}
