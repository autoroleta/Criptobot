// Relatório em tempo real do Automato: passos da operação (entrada, gales, resultado).
// Módulo isolado — apenas leitura da auditoria gravada pelo backend.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface AutomatoActivity {
  id: string;
  created_at: string;
  stage: string | null;
  kind: string;
  message: string;
  table_name: string | null;
  chip: number | null;
  stake: number | null;
  result: string | null;
  profit: number | null;
  balance_before: number | null;
  balance_after: number | null;
  signal_id: string | null;
  execution_id: string | null;
  meta: { bet_area?: string; bet_label?: string } | null;
}

const COLUMNS = 'id, created_at, stage, kind, message, table_name, chip, stake, result, profit, balance_before, balance_after, signal_id, execution_id, meta';

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any;

/** Lê o relatório do usuário (ou de um cliente, no admin) e acompanha em tempo real. */
export function useAutomatoActivity(userId?: string | null, limit = 60) {
  const [items, setItems] = useState<AutomatoActivity[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    let query = db.from('iautobet_activity').select(COLUMNS).order('created_at', { ascending: false }).limit(limit);
    if (userId) query = query.eq('user_id', userId);
    const { data } = await query;
    setItems((data as AutomatoActivity[]) ?? []);
    setLoading(false);
  }, [userId, limit]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel(`iautobet-activity-${userId ?? 'self'}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'iautobet_activity',
          ...(userId ? { filter: `user_id=eq.${userId}` } : {}),
        },
        (payload: { new: AutomatoActivity }) => {
          setItems((prev) => [payload.new, ...prev].slice(0, limit));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, limit]);

  return { items, loading, reload: load };
}
