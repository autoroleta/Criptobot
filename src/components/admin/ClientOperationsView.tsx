import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, RefreshCw } from 'lucide-react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Source = 'status' | 'roleta_real' | 'roleta_demo' | 'crash_real' | 'crash_demo';
type Row = Record<string, any>;

const brl = (v: any) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dt = (v: any) => v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
const STOP: Record<string, string> = { stop_win: 'Stop Win', stop_loss: 'Stop Loss', insufficient_balance: 'Saldo insuficiente', safety_error: 'Erro de segurança' };

function resultBadge(r: Row) {
  const res = r.result ?? r.status;
  if (res === 'green' || res === 'win') return <Badge variant="outline" className="border-success/50 text-success">GANHOU</Badge>;
  if (res === 'red' || res === 'loss') return <Badge variant="outline" className="border-destructive/50 text-destructive">PERDEU</Badge>;
  if (res === 'cancelada') return <Badge variant="outline" className="border-warning/50 text-warning">CANCELADA</Badge>;
  if (res === 'blocked' || res === 'bloqueada') return <Badge variant="outline" className="border-destructive/50 text-destructive">BLOQUEADA</Badge>;
  if (res === 'aviso' || res === 'erro') return <Badge variant="outline" className="border-warning/50 text-warning">{res === 'aviso' ? 'AVISO' : 'ERRO'}</Badge>;
  if (['refused', 'rejected', 'failed', 'not_sent', 'blocked', 'error'].includes(res)) return <Badge variant="outline" className="border-warning/50 text-warning">NÃO APOSTOU</Badge>;
  return <Badge variant="outline">{res ? String(res).toUpperCase() : 'AGUARDANDO'}</Badge>;
}

function stageLabel(r: Row) {
  if (r.stage) return r.stage === 'entrada' ? 'Entrada' : String(r.stage).replace('gale', 'Gale ');
  if (r.gale_step != null) return Number(r.gale_step) === 0 ? 'Entrada' : `Gale ${r.gale_step}`;
  return '—';
}

export function ClientOperationsView({ userId, source }: { userId: string; source: Source }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState<Row | null>(null);
  const [limit, setLimit] = useState(50);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    const { data, error } = await (supabase as any).rpc('admin_client_plays', { p_user_id: userId, p_source: source, p_limit: limit });
    if (error) setErr(error.message);
    else if (source === 'status') setStatus(data as Row);
    else setRows((data as Row[]) ?? []);
    setLoading(false);
  }, [userId, source, limit]);
  useEffect(() => { load(); }, [load]);

  const stats = useMemo(() => {
    const done = rows.filter((r) => ['green', 'red', 'win', 'loss'].includes(r.result));
    const profit = done.reduce((a, r) => a + Number(r.profit || 0), 0);
    const failed = rows.filter((r) => !r.result && ['refused', 'rejected', 'failed', 'not_sent', 'blocked', 'error', 'cancelada', 'bloqueada', 'erro'].includes(r.status)).length;
    const last = rows[0]?.created_at;
    return { total: rows.length, wins: done.filter((r) => ['green', 'win'].includes(r.result)).length, losses: done.filter((r) => ['red', 'loss'].includes(r.result)).length, profit, failed, last };
  }, [rows]);

  const toolbar = <div className="mb-3 flex flex-wrap items-center gap-2">
    <Button size="sm" variant="outline" onClick={load} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</Button>
    {source !== 'status' && <Button size="sm" variant="ghost" onClick={() => setLimit((l) => l + 50)}>Carregar mais 50</Button>}
  </div>;

  if (err) return <div>{toolbar}<p className="text-sm text-destructive">{err}</p></div>;
  if (loading && !rows.length && !status) return <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  if (source === 'status') {
    const bots: Row[] = status?.bots ?? [];
    const strats: Row[] = status?.strategies ?? [];
    const acc = status?.account;
    return <div>{toolbar}
      <div className="grid gap-3 sm:grid-cols-3">
        {['real', 'demo'].map((m) => {
          const b = bots.find((x) => x.mode === m);
          return <div key={m} className="rounded-lg border border-border p-3 text-sm">
            <p className="font-semibold">Roleta {m === 'real' ? 'Real' : 'Demo'}: {b?.enabled ? <span className="text-success">LIGADO</span> : <span className="text-muted-foreground">DESLIGADO</span>}</p>
            <p className="text-xs text-muted-foreground">Ligado em: {dt(b?.session_started_at)}</p>
            <p className="text-xs text-muted-foreground">Desligado em: {dt(b?.stopped_at)}{b?.stop_reason ? ` · ${STOP[b.stop_reason] ?? b.stop_reason}` : ''}</p>
            <p className="text-xs text-muted-foreground">Estratégias automáticas: {b?.automatic_strategies_enabled ? 'sim' : 'não'}</p>
            <p className="mt-1 text-xs">{strats.filter((s) => s.mode === m).map((s) => `${s.origin === 'manual' ? 'Manuais' : 'Automáticas'}: ${s.ativas} ativas, ${s.reserva} reserva`).join(' · ') || 'Nenhuma estratégia'}</p>
          </div>;
        })}
        <div className="rounded-lg border border-border p-3 text-sm">
          <p className="font-semibold">Conta 1win: {acc?.connected ? <span className="text-success">CONECTADA</span> : <span className="text-destructive">NÃO CONECTADA</span>}</p>
          <p className="text-xs text-muted-foreground">Saldo: {brl(acc?.last_balance)}</p>
          <p className="text-xs text-muted-foreground">Confirmado em: {dt(acc?.balance_confirmed_at)}</p>
        </div>
      </div>
    </div>;
  }

  const crash = source.startsWith('crash');
  return <div>{toolbar}
    <div className="mb-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-6">
      {[['Registros', stats.total], ['Ganhos', stats.wins], ['Perdas', stats.losses], ['Canceladas / não apostou', stats.failed], ['Resultado', brl(stats.profit)], ['Última', dt(stats.last)]].map(([l, v]) =>
        <div key={l as string} className="rounded-lg border border-border p-2"><p className="text-[11px] text-muted-foreground">{l}</p><p className="text-sm font-bold">{v}</p></div>)}
    </div>
    {!rows.length ? <p className="py-8 text-center text-muted-foreground">Nenhuma jogada neste modo.</p> :
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-left text-muted-foreground"><tr>
            <th className="p-2">Data</th><th className="p-2">{crash ? 'Jogo' : 'Mesa'}</th><th className="p-2">Estratégia</th><th className="p-2">Etapa</th>
            <th className="p-2 text-right">Valor</th><th className="p-2">{crash ? 'Saída / caiu em' : 'Número'}</th><th className="p-2">Resultado</th>
            <th className="p-2 text-right">Lucro</th><th className="p-2 text-right">Saldo antes → depois</th>
          </tr></thead>
          <tbody>{rows.map((r, i) => {
            const newOp = i === 0 || !r.operation_id || r.operation_id !== rows[i - 1].operation_id;
            return <tr key={r.id} className={newOp ? 'border-t border-border' : ''}>
              <td className="whitespace-nowrap p-2 text-muted-foreground">{dt(r.created_at)}</td>
              <td className="p-2">{String(r.table_name ?? '—').replace(/_/g, ' ')}</td>
              <td className="max-w-[180px] truncate p-2" title={r.strategy_name}>{r.strategy_name ?? '—'}{r.origin === 'manual' && <span className="ml-1 text-muted-foreground">(manual)</span>}</td>
              <td className="p-2">{stageLabel(r)}</td>
              <td className="p-2 text-right">{brl(r.stake)}</td>
              <td className="p-2 font-mono">{crash ? `${r.auto_cash_out ?? '—'}x / ${r.crash != null ? `${r.crash}x` : '—'}` : (r.hit_number ?? '—')}</td>
              <td className="p-2">{resultBadge(r)}{r.error && <div className="mt-1 max-w-[200px] text-[10px] text-warning">{r.error}</div>}</td>
              <td className={`p-2 text-right font-semibold ${Number(r.profit) > 0 ? 'text-success' : Number(r.profit) < 0 ? 'text-destructive' : ''}`}>{r.profit != null ? brl(r.profit) : '—'}</td>
              <td className="whitespace-nowrap p-2 text-right text-muted-foreground">{brl(r.balance_before)} → {brl(r.balance_after)}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
  </div>;
}
