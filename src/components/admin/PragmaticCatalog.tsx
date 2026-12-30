import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { RefreshCw } from 'lucide-react';

type Round = { provider: string; table_id: string; game_id: string; table_name: string; number: number; observed_at: string; source_seq: number };
type Status = { configured?: boolean; tables?: string[]; last_success_at?: string | null; last_error?: string | null; missing?: string[]; error?: string };
const defaultTables = ['203', '205', '237'];
const RED = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const dateLabel = (iso: string) => new Date(iso).toLocaleString();

export function PragmaticCatalog() {
  const [status, setStatus] = useState<Status | null>(null);
  const [tableId, setTableId] = useState('205');
  const [rounds, setRounds] = useState<Round[]>([]);
  const [busy, setBusy] = useState(false);
  const [readError, setReadError] = useState(false);
  const tables = status?.tables?.length ? status.tables : defaultTables;

  const loadStatus = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke('sync-pragmatic-catalog', { body: { action: 'status' } });
    if (data) { setStatus(data as Status); return; }
    const response = (error as { context?: Response } | null)?.context;
    const details = response instanceof Response ? await response.json().catch(() => null) : null;
    setStatus(details && typeof details === 'object' ? details as Status : { error: 'Não foi possível consultar o estado do consumidor.' });
  }, []);
  const loadRounds = useCallback(async () => {
    const { data, error } = await supabase.from('catalog_rounds')
      .select('provider,table_id,game_id,table_name,number,observed_at,source_seq')
      .eq('provider', 'pragmatic').eq('table_id', tableId)
      .order('source_seq', { ascending: false }).limit(100);
    if (error) setReadError(true);
    else { setRounds(data ?? []); setReadError(false); }
  }, [tableId]);

  useEffect(() => {
    void loadStatus();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void loadStatus(); }, 30000);
    return () => window.clearInterval(timer);
  }, [loadStatus]);
  useEffect(() => {
    void loadRounds();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void loadRounds(); }, 15000);
    return () => window.clearInterval(timer);
  }, [loadRounds]);
  const sync = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('sync-pragmatic-catalog', { body: { action: 'sync' } });
    await Promise.all([loadStatus(), loadRounds()]);
    if (error || (data as Status)?.error) setStatus(prev => ({ ...prev, error: (data as Status)?.error ?? 'Falha na sincronização.' }));
    setBusy(false);
  };
  const latest = rounds[0]?.observed_at;
  const stale = latest ? Date.now() - Date.parse(latest) > 120000 : false;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="font-bold">Resultados Pragmatic · catálogo central</h3>
            <p className="text-xs text-muted-foreground">Histórico da VPS, somente leitura. Observação não é o horário oficial do giro. Não alimenta apostas automáticas.</p></div>
          <button type="button" disabled={busy || !status?.configured} onClick={sync} className="rounded-lg border border-primary/40 px-3 py-2 text-xs text-primary disabled:opacity-50">
            <RefreshCw className={cn('inline h-3.5 w-3.5 mr-1', busy && 'animate-spin')} />Sincronizar agora
          </button>
        </div>
        {!status?.configured ? (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">
            Aguardando configuração. {status?.missing?.length ? `Variáveis ausentes no servidor: ${status.missing.join(', ')}.` : status?.error ?? 'Verificando configuração do servidor…'}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Última sincronização: {status.last_success_at ? dateLabel(status.last_success_at) : 'Ainda não realizada'}
            {status.last_error && <span className="text-amber-300"> · Erro de conexão/sincronização: {status.last_error}</span>}
          </p>
        )}
      </div>
      <div className="rounded-xl border border-border p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="catalog-table" className="text-sm">Mesa:</label>
          <select id="catalog-table" value={tableId} onChange={e => setTableId(e.target.value)} className="rounded-md border border-border bg-background p-2 text-sm">
            {tables.map(id => <option key={id} value={id}>{rounds.find(r => r.table_id === id)?.table_name ?? `Mesa ${id}`} ({id})</option>)}
          </select>
          <span className="text-xs text-muted-foreground">Última observação: {latest ? dateLabel(latest) : 'Nenhuma rodada recebida'}</span>
        </div>
        {stale && <p className="text-xs text-amber-300">Sem novas observações há mais de 120 segundos; o histórico permanece disponível.</p>}
        {readError && <p className="text-xs text-amber-300">Erro ao consultar o histórico salvo.</p>}
        <p className="text-xs text-muted-foreground">Últimas {rounds.length} rodadas gravadas · resultados consecutivos iguais são preservados</p>
        <div className="flex flex-wrap gap-1.5">
          {rounds.map(r => <span key={`${r.table_id}:${r.game_id}`} title={`ID ${r.game_id} · Observado: ${dateLabel(r.observed_at)}`}
            className={cn('flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold text-white', r.number === 0 ? 'bg-green-700' : RED.has(r.number) ? 'bg-violet-700' : 'bg-gray-900')}>
            {r.number}</span>)}
        </div>
        {!rounds.length && !readError && <p className="text-xs text-muted-foreground">Nenhuma rodada do novo catálogo nesta mesa. Não são usados dados simulados.</p>}
      </div>
    </div>
  );
}
