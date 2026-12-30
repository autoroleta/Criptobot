import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Estado do lead do funil no /light.
 * O lead opera no modo DEMO de verdade, com resultado forçado por um roteiro
 * (iautobet_demo_script) limitado a 20 operações. Quando o roteiro se esgota, o
 * bot para sozinho (stop_reason='demo_complete') e o roteiro fica active=false.
 *
 * - isFunnelLead    = existe linha de roteiro (é um lead do funil).
 * - demoExhausted   = o roteiro já foi todo consumido (demonstração concluída).
 * - funnelConverted = o lead já depositou os R$50 e destravou o modo real
 *                     (marcador de conversão: licença plan='funil_real'). É
 *                     permanente — o real continua liberado (o premium segue
 *                     atrás da assinatura, com CTA).
 *
 * RLS: "Owner reads own demo script" e a policy de leitura própria de
 * roleta_licenses permitem o usuário ler as próprias linhas.
 */
export function useFunnelDemo(userId: string | null | undefined) {
  const [isFunnelLead, setIsFunnelLead] = useState<boolean | null>(null);
  const [demoExhausted, setDemoExhausted] = useState<boolean | null>(null);
  const [funnelConverted, setFunnelConverted] = useState<boolean | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) {
      setIsFunnelLead(false);
      setDemoExhausted(false);
      setFunnelConverted(false);
      return false;
    }
    try {
      const [scriptRes, convRes] = await Promise.all([
        supabase
          .from('iautobet_demo_script')
          .select('active')
          .eq('user_id', userId)
          .maybeSingle(),
        supabase
          .from('roleta_licenses')
          .select('id')
          .eq('auth_user_id', userId)
          .eq('plan', 'funil_real')
          .limit(1)
          .maybeSingle(),
      ]);
      const exists = scriptRes.data != null;
      setIsFunnelLead(exists);
      setDemoExhausted(exists && scriptRes.data?.active !== true);
      setFunnelConverted(convRes.data != null);
      return exists;
    } catch {
      setIsFunnelLead(false);
      setDemoExhausted(false);
      setFunnelConverted(false);
      return false;
    }
  }, [userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  return { isFunnelLead, demoExhausted, funnelConverted, refresh };
}
