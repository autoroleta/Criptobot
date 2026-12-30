import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface UpgradeOffer {
  plan: string;
  targetPlan: 'anual' | 'vitalicio';
  price: number;
  checkoutUrl: string;
}

export interface UpgradeQuote {
  eligible: boolean;
  fromPlan?: 'mensal' | 'anual';
  usedPercent?: number;
  daysLeft?: number;
  offers?: UpgradeOffer[];
  plan?: string;
  price?: number;
  checkoutUrl?: string;
}

/**
 * Modo de prévia (somente teste visual): `?upgrade_preview=mensal|anual`
 * simula a visão de um assinante elegível, com as ofertas reais do servidor.
 * A concessão continua revalidada no webhook — a prévia não concede nada.
 */
export function getUpgradePreview(): 'mensal' | 'anual' | null {
  if (typeof window === 'undefined') return null;
  const v = new URLSearchParams(window.location.search).get('upgrade_preview');
  return v === 'mensal' || v === 'anual' ? v : null;
}

/**
 * Migração para o vitalício pagando só a diferença.
 * A elegibilidade é decidida sempre no servidor (Brasil / Cakto).
 */
export function useRoletaUpgrade(enabled: boolean) {
  const [quote, setQuote] = useState<UpgradeQuote | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) {
      setQuote(null);
      return;
    }
    setLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        setQuote(null);
        return;
      }
      const preview = getUpgradePreview();
      const { data, error } = await supabase.functions.invoke('roleta-upgrade-quote', {
        body: preview ? { preview } : {},
      });
      if (error) {
        setQuote(null);
        return;
      }
      setQuote((data as UpgradeQuote) ?? null);
    } catch {
      setQuote(null);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { quote, loading, refresh, isEligible: !!quote?.eligible };
}
