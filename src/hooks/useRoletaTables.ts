import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface RoletaTable {
  id?: string;
  roleta: string;
  total: number;
  ultimo: string | null;
  provider?: string;
  external_id?: string;
  status?: string;
  auto_mode?: 'off' | 'demo' | 'real';
  dealer?: string | null;
  last_seen_at?: string | null;
  gateway_roulette?: string | null;
  catalog_supported?: boolean;
  feed_confirmed_at?: string | null;
  real_handshake_confirmed_at?: string | null;
  verification_error?: string | null;
}

/**
 * Lista todas as roletas que enviam dados para roleta_resultados,
 * com total de resultados e horário do último. Atualiza periodicamente.
 */
export function useRoletaTables(refreshKey?: string | null) {
  const [tables, setTables] = useState<RoletaTable[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
      const { data: catalog, error: catalogError } = await supabase
        .from('roleta_mesas')
        .select('id, name, provider, external_id, status, auto_mode, dealer, last_result_at, last_seen_at, gateway_roulette, catalog_supported, feed_confirmed_at, real_handshake_confirmed_at, verification_error')
        .order('last_seen_at', { ascending: false });
      if (catalogError) {
        console.error('Falha ao carregar lista de roletas:', catalogError);
      } else {
        setTables(((catalog as any[]) ?? []).map((row) => ({
          id: row.id, roleta: row.name, total: 0, ultimo: row.last_result_at,
          provider: row.provider, external_id: row.external_id, status: row.status,
          auto_mode: row.auto_mode, dealer: row.dealer, last_seen_at: row.last_seen_at,
           gateway_roulette: row.gateway_roulette, catalog_supported: row.catalog_supported,
           feed_confirmed_at: row.feed_confirmed_at, real_handshake_confirmed_at: row.real_handshake_confirmed_at,
           verification_error: row.verification_error,
        })));
      }
      setIsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    const safeLoad = async () => {
      if (!active) return;
      await load();
    };

    safeLoad();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void safeLoad();
    }, 60000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') safeLoad();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load, refreshKey]);

  return { tables, isLoading, reload: load };
}
