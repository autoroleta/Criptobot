import { planStatusLabel } from '@/lib/planOutcome';
import { useEffect, useState } from 'react';
import { Sigma, SlidersHorizontal } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

const db = supabase as unknown as { from: (t: string) => any };
const brl = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const STATUS: Record<string, string> = { active: 'Ativo', paused: 'Pausado', completed: 'Meta batida', failed: 'Meta perdida', infeasible: 'Inviável' };

type Plan = { method?: string; enabled: boolean; status: string; current_bank: number; initial_bank: number; wins_remaining: number; operations_remaining: number };

export function CrashManagementBadge({ mode, table = 'iautobet_crash_masaniello', note = 'Valor, gales e ciclos definidos na Gestão.' }: { mode: 'demo' | 'real'; table?: string; note?: string }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const uid = (await supabase.auth.getUser()).data.user?.id;
      if (!uid) return;
      const { data } = await db.from(table).select('method,enabled,status,current_bank,initial_bank,wins_remaining,operations_remaining').eq('user_id', uid).eq('mode', mode).maybeSingle();
      if (alive) setPlan((data ?? null) as Plan | null);
    };
    load();
    const t = setInterval(load, 10000);
    return () => { alive = false; clearInterval(t); };
  }, [mode, table]);

  const masa = !!plan?.enabled;
  const Icon = masa ? Sigma : SlidersHorizontal;
  return <section role="status" className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-4 py-3', masa ? 'border-primary/60 bg-primary/10 shadow-[0_0_24px_-6px_hsl(var(--primary)/0.6)]' : 'border-border bg-card')}>
    <div className="flex items-center gap-2">
      <Icon className={cn('h-5 w-5', masa ? 'text-primary' : 'text-muted-foreground')} />
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Gerenciamento em uso · {mode === 'real' ? 'Real' : 'Demo'}</p>
        <p className={cn('font-display text-base font-black', masa && 'text-primary')}>{masa ? (plan!.method === 'gerenci' ? 'Gerenci.App' : 'Masaniello') : 'Gestão padrão'}</p>
      </div>
      {masa && <span className="rounded bg-primary/20 px-2 py-0.5 text-xs font-bold text-primary">{planStatusLabel(plan!)}</span>}
    </div>
    {masa
      ? <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Banca do plano <b className="text-foreground">{brl(plan!.current_bank)}</b> de {brl(plan!.initial_bank)}</span>
          <span>Faltam <b className="text-foreground">{plan!.wins_remaining}</b> wins em <b className="text-foreground">{plan!.operations_remaining}</b> entradas</span>
        </div>
      : <span className="text-xs text-muted-foreground">{note}</span>}
  </section>;
}
