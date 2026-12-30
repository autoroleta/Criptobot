import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type BacboOutcome = 'Banker' | 'Player' | 'Tie';

export interface BacboResultado {
  id: string;
  resultado: BacboOutcome;
  created_at: string;
  banker_total?: number | null;
  player_total?: number | null;
  banker_dice?: number[] | null;
  player_dice?: number[] | null;
}

/**
 * Resultados reais do BacBo (Evolution), mais recente primeiro,
 * com atualização em tempo real e recuperação ao voltar para a aba.
 */
export function useBacboResults(limit = 2000) {
  const historyLimit = Math.max(10, Math.min(2000, Math.floor(limit) || 2000));
  const [results, setResults] = useState<BacboResultado[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);

    const load = async () => {
      // A API limita 1000 linhas por requisição: buscamos em páginas até o limite.
      const pageSize = 1000;
      const all: BacboResultado[] = [];
      for (let from = 0; from < historyLimit; from += pageSize) {
        const to = Math.min(from + pageSize, historyLimit) - 1;
        const { data, error } = await supabase
          .from('bacbo_resultados')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to);

        if (error) {
          console.error('Falha ao carregar resultados do BacBo:', error);
          break;
        }
        const page = (data as BacboResultado[]) ?? [];
        all.push(...page);
        if (page.length < to - from + 1) break;
      }

      if (!active) return;
      setResults(all);
      setIsLoading(false);
    };


    load();

    const mergeRow = (row: BacboResultado) => {
      setResults(prev => {
        if (prev.some(r => r.id === row.id)) return prev;
        return [row, ...prev].slice(0, historyLimit);
      });
    };

    const channel = supabase
      .channel('bacbo_resultados_live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'bacbo_resultados' },
        payload => mergeRow(payload.new as BacboResultado),
      )
      .subscribe();

    const poll = async () => {
      const { data } = await supabase
        .from('bacbo_resultados')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);
      if (!active || !data) return;
      (data as BacboResultado[]).slice().reverse().forEach(mergeRow);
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
  }, [historyLimit]);

  const stats = useMemo(() => {
    const total = results.length;
    const banker = results.filter(r => r.resultado === 'Banker').length;
    const player = results.filter(r => r.resultado === 'Player').length;
    const tie = results.filter(r => r.resultado === 'Tie').length;

    // Sequência atual (ignora Tie, que não quebra a sequência)
    let streakSide: BacboOutcome | null = null;
    let streak = 0;
    for (const r of results) {
      if (r.resultado === 'Tie') continue;
      if (!streakSide) {
        streakSide = r.resultado;
        streak = 1;
      } else if (r.resultado === streakSide) {
        streak += 1;
      } else break;
    }

    return { total, banker, player, tie, streakSide, streak };
  }, [results]);

  return { results, stats, isLoading };
}
