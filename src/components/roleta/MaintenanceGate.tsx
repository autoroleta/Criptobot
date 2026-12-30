import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Wrench } from 'lucide-react';

type M = { enabled: boolean; title: string | null; message: string | null; eta: string | null };

export function MaintenanceGate({ children }: { children: ReactNode }) {
  const [m, setM] = useState<M | null>(null);
  const [exempt, setExempt] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data: blk } = await (supabase.rpc as any)('operai_my_block');
      const b = Array.isArray(blk) ? blk[0] : null;
      if (b) { setExempt(false); setM({ enabled: true, title: b.title, message: b.message, eta: null }); return; }
      const { data } = await supabase.from('operai_maintenance' as any).select('enabled,title,message,eta').maybeSingle();
      setM((data as any) ?? null);
      if ((data as any)?.enabled) {
        const { data: applies } = await (supabase.rpc as any)('operai_maintenance_applies_to_me');
        setExempt(applies === false);
      }
    };
    load();
    const ch = supabase.channel('operai-maintenance').on('postgres_changes', { event: '*', schema: 'public', table: 'operai_maintenance' }, load).subscribe();
    const { data: sub } = supabase.auth.onAuthStateChange(() => { load(); });
    return () => { supabase.removeChannel(ch); sub.subscription.unsubscribe(); };
  }, []);

  if (!m?.enabled || exempt) return <>{children}</>;
  return <main className="roleta-theme flex min-h-[100svh] items-center justify-center bg-background px-4 text-foreground">
    <div className="w-full max-w-md rounded-2xl border border-border bg-card/70 p-8 text-center">
      <Wrench className="mx-auto h-10 w-10 text-primary" />
      <h1 className="mt-4 font-display text-xl font-semibold">{m.title || 'OPERAI EM MANUTENÇÃO'}</h1>
      <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">{m.message}</p>
      {m.eta && <p className="mt-4 text-sm text-primary">Previsão de retorno: {m.eta}</p>}
    </div>
  </main>;
}
