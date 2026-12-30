import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

type Decision = { allowed: boolean; reason: string; source: string };

/** Discreet status of the "Condição de Entrada" gate; hidden when no rule applies. */
export function EntryConditionBadge({ strategyId }: { strategyId: string }) {
  const [d, setD] = useState<Decision | null>(null);
  useEffect(() => {
    let off = false;
    const load = async () => {
      const { data } = await supabase.rpc('iautobet_evaluate_entry_condition', { p_strategy_id: strategyId });
      if (!off && data && typeof data === 'object') setD(data as unknown as Decision);
    };
    void load();
    const t = window.setInterval(load, 30000);
    return () => { off = true; window.clearInterval(t); };
  }, [strategyId]);
  if (!d || d.source === 'default') return null;
  return <span title={d.source === 'strategy' ? 'Condição própria da estratégia' : 'Condição global'}
    className={cn('inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[11px]', d.allowed ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning')}>
    {d.allowed ? 'Entrada liberada' : `Aguardando condição · ${d.reason}`}
  </span>;
}
