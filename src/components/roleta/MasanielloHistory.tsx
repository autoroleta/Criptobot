import { planStatusLabel } from '@/lib/planOutcome';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { formatBRL as brl } from '@/lib/automatoFormat';

type Row = { id: string; status: string; initial_bank: number; final_bank: number; wins: number; losses: number; target_wins: number; operations_done: number; total_operations: number; ended_at: string };
const LABEL: Record<string, string> = { completed: 'Meta batida', failed: 'Meta perdida', infeasible: 'Inviável', ended: 'Encerrada' };

export function MasanielloHistory({ userId, mode, strategyId, refreshKey }: { userId: string; mode: 'demo' | 'real'; strategyId?: string; refreshKey?: unknown }) {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    let q = supabase.from('iautobet_masaniello_series').select('*').eq('user_id', userId).eq('mode', mode).order('ended_at', { ascending: false }).limit(10);
    q = strategyId ? q.eq('strategy_id', strategyId) : q.eq('scope', 'global');
    void q.then(({ data }) => setRows((data as Row[]) ?? []));
  }, [userId, mode, strategyId, refreshKey]);
  if (!rows.length) return null;
  return <div className="space-y-1 text-xs">
    <p className="font-medium">Séries anteriores</p>
    {rows.map((r) => <p key={r.id} className="flex flex-wrap justify-between gap-2 border-t border-border/40 pt-1">
      <span>{new Date(r.ended_at).toLocaleDateString('pt-BR')} · {planStatusLabel(r)}</span>
      <span>{r.wins}/{r.target_wins} wins · {r.losses} losses · {r.operations_done}/{r.total_operations} op.</span>
      <span className={r.final_bank >= r.initial_bank ? 'text-success' : 'text-destructive'}>{brl(r.initial_bank)} → {brl(r.final_bank)}</span>
    </p>)}
  </div>;
}
