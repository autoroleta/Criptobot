import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface RoletaResultado {
  id: string;
  roleta: string;
  numero: number;
  cor: string;
  dealer: string | null;
  created_at: string;
}

const DEFAULT_HISTORY_LIMIT = 200;

/**
 * Resultados reais da mesa selecionada (mais recente primeiro),
 * com atualização em tempo real.
 */
export function useRoletaResults(tableId: string | null, limit: number = DEFAULT_HISTORY_LIMIT) {
  const historyLimit = Math.max(10, Math.min(1000, Math.floor(limit) || DEFAULT_HISTORY_LIMIT));
  const [results, setResults] = useState<RoletaResultado[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!tableId) {
      setResults([]);
      return;
    }

    let active = true;
    setIsLoading(true);

    const load = async () => {
      const { data, error } = await supabase
        .from('roleta_resultados')
        .select('*')
        .eq('roleta', tableId)
        .order('created_at', { ascending: false })
        .limit(historyLimit);

      if (!active) return;
      if (error) console.error('Falha ao carregar resultados da roleta:', error);
      setResults((data as RoletaResultado[]) ?? []);
      setIsLoading(false);
    };

    load();

    const mergeRow = (row: RoletaResultado) => {
      setResults(prev => {
        if (prev.some(r => r.id === row.id)) return prev;
        return [row, ...prev].slice(0, historyLimit);
      });
    };

    const channel = supabase
      .channel(`roleta_resultados_${tableId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'roleta_resultados',
          filter: `roleta=eq.${tableId}`,
        },
        payload => mergeRow(payload.new as RoletaResultado),
      )
      .subscribe();

    // Recupera lacunas quando a aba volta ou a conexão é restabelecida, sem
    // manter polling permanente em todas as abas enquanto o tempo real funciona.
    const poll = async () => {
      const { data } = await supabase
        .from('roleta_resultados')
        .select('*')
        .eq('roleta', tableId)
        .order('created_at', { ascending: false })
        .limit(Math.min(40, historyLimit));
      if (!active || !data) return;
      (data as RoletaResultado[]).slice().reverse().forEach(mergeRow);
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') poll();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', poll);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', poll);
      supabase.removeChannel(channel);
    };
  }, [tableId, historyLimit]);

  const latestDealer = useMemo(() => results[0]?.dealer || null, [results]);

  return {
    results,
    numbers: results.map(r => r.numero),
    isLoading,
    hasData: results.length > 0,
    latestDealer,
  };
}
