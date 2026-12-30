import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { AutomatoBalanceChart, type ChartSession } from '@/components/roleta/AutomatoBalanceChart';
import { groupAutomatoOperations, type OperationEvent } from '@/lib/automatoOperations';

type Mode = 'real' | 'demo';
type Payload = { activity: OperationEvent[]; sessions: ChartSession[]; win: Set<string>; loss: Set<string> };

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function parse(data: unknown): Payload {
  const root = isRecord(data) ? data : {};
  const activity = Array.isArray(root.activity) ? root.activity.filter(isRecord) as unknown as OperationEvent[] : [];
  const sessions: ChartSession[] = (Array.isArray(root.sessions) ? root.sessions : []).filter(isRecord)
    .filter((r) => typeof r.id === 'string' && typeof r.started_at === 'string')
    .map((r) => ({ id: r.id as string, started_at: r.started_at as string, ended_at: typeof r.ended_at === 'string' ? r.ended_at : null, starting_balance: r.starting_balance == null || !Number.isFinite(Number(r.starting_balance)) ? null : Number(r.starting_balance) }));
  const stops = (Array.isArray(root.stops) ? root.stops : []).filter(isRecord);
  const ids = (reason: string) => new Set(stops.filter((s) => s.reason === reason && typeof s.operation_id === 'string').map((s) => s.operation_id as string));
  return { activity, sessions, win: ids('stop_win'), loss: ids('stop_loss') };
}

/** Read-only admin view of a client's balance evolution, using the same chart the client sees. */
export function AdminClientBalanceChart({ userId }: { userId: string }) {
  const [mode, setMode] = useState<Mode>('real');
  const [payload, setPayload] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(80);

  useEffect(() => {
    let active = true;
    setPayload(null); setError(null);
    void supabase.rpc('admin_get_client_balance_chart', { p_user_id: userId, p_mode: mode, p_limit: 1000 }).then(({ data, error: err }) => {
      if (!active) return;
      if (err) setError('Não foi possível carregar o gráfico.'); else setPayload(parse(data));
    });
    return () => { active = false; };
  }, [userId, mode]);

  const operations = useMemo(() => {
    if (!payload) return [];
    return groupAutomatoOperations(payload.activity).flatMap((operation) => {
      if (!['won', 'drawn', 'lost', 'incomplete'].includes(operation.status)) return [];
      const results = operation.events.filter((e) => ['green', 'red', 'draw'].includes(e.kind));
      if (!results.length || results.some((e) => e.meta?.financial !== true || e.meta?.balance_confirmed !== true)) return [];
      const last = results[results.length - 1];
      const balance = Number(last.meta?.balance_after ?? last.balance);
      if (!Number.isFinite(balance)) return [];
      const before = results[0].meta?.balance_before;
      return [{ ...operation, balance, balanceBefore: before == null || !Number.isFinite(Number(before)) ? null : Number(before), profit: results.reduce((s, e) => s + Number(e.profit ?? 0), 0) }];
    });
  }, [payload]);

  const preloaded = useMemo(() => payload ? { sessions: payload.sessions, stopWinIds: payload.win, stopLossIds: payload.loss } : undefined, [payload]);
  const first = operations.length ? [...operations].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))[0] : null;
  const initialBalance = first ? Number(first.balanceBefore ?? first.balance) : null;

  return (
    <div className="space-y-2">
      <div className="flex gap-1 rounded-full border border-border bg-accent/5 p-1">
        {(['real', 'demo'] as Mode[]).map((m) => (
          <Button
            key={m}
            size="sm"
            className={mode === m ? 'flex-1 rounded-full bg-accent text-accent-foreground hover:bg-accent/90' : 'flex-1 rounded-full'}
            variant={mode === m ? 'default' : 'ghost'}
            onClick={() => setMode(m)}
          >{m === 'real' ? 'Real' : 'Demo'}</Button>
        ))}
      </div>
      {error ? <p className="py-8 text-center text-sm text-destructive">{error}</p>
        : !payload ? <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        : initialBalance == null || !preloaded ? <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma operação {mode === 'real' ? 'Real' : 'Demo'} com saldo confirmado.</p>
        : <AutomatoBalanceChart key={`${userId}-${mode}`} userId={userId} mode={mode} operations={operations} initialBalance={initialBalance} operationLimit={limit} onOperationLimitChange={setLimit} initialLabel={mode === 'real' ? 'Primeiro saldo confirmado' : 'Saldo inicial'} preloaded={preloaded} variant="premium" />}
    </div>
  );
}
