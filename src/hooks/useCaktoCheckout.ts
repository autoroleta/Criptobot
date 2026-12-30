import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type CaktoPlan = 'mensal' | 'anual' | 'vitalicio';

/**
 * Loads the Cakto checkout links for the IA Roleta plans.
 * Isolated hook: used only by the Roleta sales surfaces.
 */
export function useCaktoCheckout(enabled = true) {
  const [links, setLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) { setLinks({}); setLoading(false); return; }
    let active = true;
    (async () => {
      const { data } = await supabase
        .from('cakto_products')
        .select('plan, checkout_url')
        .eq('product', 'roleta')
        .eq('is_active', true);
      if (!active) return;
      const map: Record<string, string> = {};
      (data || []).forEach((row: any) => {
        if (row.checkout_url) map[row.plan] = row.checkout_url;
      });
      setLinks(map);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [enabled]);

  const openCheckout = (plan: CaktoPlan) => {
    const url = links[plan];
    if (!url) return false;
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  };

  return { links, loading, openCheckout };
}
