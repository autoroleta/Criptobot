import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ChevronDown, Copy, Download, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatBRL, friendlyTableName } from '@/lib/automatoFormat';
import { auditVerdict, auditWarnings, type WagerAuditEvent, type WagerAuditOperation } from '@/lib/wagerAudit';

const LIMIT = 20;
const date = (value?: string | null) => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' }) : 'Não registrado';
const money = (value?: number | null) => value == null ? 'Não registrado' : formatBRL(Number(value));
const shown = (value?: string | number | null) => value == null || value === '' ? 'Não registrado' : String(value);
const labels: Record<string, string> = {
  signal_created: 'Sinal preparado', submitted: 'Envio solicitado', accepted: 'Resposta do gateway', acknowledged: 'Estado da fila',
  result_received: 'Resposta da 1win', green: 'Vitória registrada', red: 'Perda registrada', draw: 'Empate registrado',
  entrada_preparada: 'Entrada preparada', confirmada: 'Entrada confirmada', aguardando_resultado: 'Aguardando resultado',
  blocked: 'Bloqueada', cancelada: 'Cancelada', recusada: 'Recusada', gale: 'Gale', ciclo: 'Ciclo',
};
const text = (kind: string) => labels[kind] ?? kind.replace(/_/g, ' ');

function evidence(event: WagerAuditEvent) {
  const fields: [string, string | number | null | undefined][] = [
    ['Fase', event.stage], ['Sinal', event.signal_id], ['Aposta 1win', event.bet_id], ['Rodada 1win', event.round_id],
    ['Mesa', event.table_name], ['Alvo', event.target], ['Área', event.target_area],
    ['Ficha', event.chip == null ? null : money(event.chip)], ['Valor solicitado', event.stake == null ? null : money(event.stake)],
    ['Saldo antes (registro)', event.balance_before == null ? null : money(event.balance_before)],
    ['Saldo depois (consulta)', event.balance_after == null ? null : money(event.balance_after)],
    ['Saldo registrado', event.balance == null ? null : money(event.balance)],
    ['Resultado 1win', event.bookmaker_result], ['Retorno informado 1win', event.bookmaker_payout],
    ['Número sorteado', event.hit_number], ['Resultado financeiro', event.profit == null ? null : money(event.profit)],
    ['Situação da fila (estado atual)', event.ack_status], ['Estado informado (estado atual)', event.provider_state], ['Erro (estado atual)', event.ack_error],
    ['Motivo', event.reason === 'insufficient_balance' ? 'Saldo insuficiente antes do envio' : event.reason],
    ['Origem do saldo', event.balance_source], ['Resultado de referência', event.result_id],
  ];
  return fields.filter(([, value]) => value != null && value !== '');
}

function exportOperation(operation: WagerAuditOperation, customer: string) {
  return {
    exported_at: new Date().toISOString(), customer, operation_id: operation.operation_id, mode: operation.mode,
    strategy: { id: operation.strategy_id, name: operation.strategy_name, origin: operation.strategy_origin },
    table: operation.table_name, target: operation.target, target_area: operation.target_area,
    assessment: auditVerdict(operation), warnings: auditWarnings(operation), events: operation.events,
    note: 'Relatório dos registros disponíveis; aceite, resultado e liquidação são evidências distintas. Não substitui comprovante oficial da casa.',
  };
}

export function AutoRoletaWagerAudit({ userId, customer }: { userId: string; customer: string }) {
  const [mode, setMode] = useState<'real' | 'demo'>('real');
  const [rows, setRows] = useState<WagerAuditOperation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(0);

  const load = useCallback(async (offset = 0) => {
    setLoading(true);
    setError('');
    try {
      const { data, error: requestError } = await supabase.rpc('get_iautobet_admin_user_wager_audit', {
        p_user_id: userId, p_mode: mode, p_limit: LIMIT, p_offset: offset,
      });
      if (requestError || !Array.isArray(data)) {
        setError('Não foi possível carregar os registros. Tente novamente.');
      } else {
        const next = data as unknown as WagerAuditOperation[];
        setRows((previous) => offset ? [...previous, ...next] : next);
        setPage(offset);
        setMore(next.length === LIMIT);
      }
    } catch {
      setError('Não foi possível carregar os registros. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }, [mode, userId]);

  useEffect(() => { setRows([]); void load(); }, [load]);

  const download = (operation: WagerAuditOperation) => {
    const file = new Blob([JSON.stringify(exportOperation(operation, customer), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `auditoria-${operation.operation_id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return <section className="mt-6 border-t border-border pt-5" aria-label="Auditoria de operações automáticas">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-semibold">Auditoria de operações automáticas</h3><p className="text-xs text-muted-foreground">Etapas e valores registrados por operação · horários locais</p></div>
      <div className="flex items-center gap-2"><Select value={mode} onValueChange={(value: 'real' | 'demo') => setMode(value)}><SelectTrigger className="w-28" aria-label="Modo da auditoria"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="real">Real</SelectItem><SelectItem value="demo">Demo</SelectItem></SelectContent></Select><Button variant="outline" size="icon" title="Atualizar auditoria" aria-label="Atualizar auditoria" disabled={loading} onClick={() => void load()}><RefreshCw className="h-4 w-4" /></Button></div>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    {loading && rows.length === 0 && <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin" />}
    {!loading && !error && rows.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma operação registrada neste modo.</p>}
    <div className="mt-4 divide-y divide-border border-y border-border">
      {rows.map((operation) => {
        const warnings = auditWarnings(operation);
        const verdict = auditVerdict(operation);
        const settlements = operation.events.filter((event) => event.source === 'settlement');
        const signals = operation.events.filter((event) => event.source === 'dispatch' && event.kind === 'signal_created');
        return <Collapsible key={operation.operation_id}>
          <div className="py-4"><CollapsibleTrigger asChild><Button variant="ghost" className="group h-auto w-full justify-between gap-3 px-1 text-left hover:bg-muted/30"><span className="min-w-0"><strong className="block truncate">{operation.strategy_name || 'Estratégia não disponível'}</strong><span className="mt-1 block text-xs font-normal text-muted-foreground">{friendlyTableName(operation.table_name)} · {date(operation.last_at)} · {signals.length} {signals.length === 1 ? 'tentativa' : 'tentativas'}</span><span className="mt-1 block text-xs font-medium text-primary">{verdict}</span></span><ChevronDown className="h-4 w-4 shrink-0 group-data-[state=open]:rotate-180" /></Button></CollapsibleTrigger>
            <CollapsibleContent className="space-y-4 pt-4 text-sm">
              <div className="grid gap-3 border-y border-border/60 py-4 sm:grid-cols-2">
                <div><p className="text-xs text-muted-foreground">Estratégia / modo</p><p className="font-medium">{operation.strategy_name || 'Não registrada'} · {operation.mode.toUpperCase()}</p><p className="break-all text-xs text-muted-foreground">ID {shown(operation.strategy_id)} · origem {shown(operation.strategy_origin)}</p></div>
                <div><p className="text-xs text-muted-foreground">Mesa / alvo registrado</p><p>{friendlyTableName(operation.table_name)} · {operation.target || signals.map((event) => event.target).find(Boolean) || 'Não registrado'}</p><p className="text-xs text-muted-foreground">Área: {shown(operation.target_area)} · operação {operation.operation_id}</p></div>
                <div><p className="text-xs text-muted-foreground">Valores solicitados</p><p>{signals.length ? signals.map((event) => `${text(event.stage || 'entrada')}: ${money(event.stake)} · ficha ${money(event.chip)}${event.ack_error === 'insufficient_balance' ? ' · não enviada: saldo insuficiente' : ''}`).join(' | ') : 'Não registrados'}</p></div>
                <div><p className="text-xs text-muted-foreground">Liquidações registradas</p><p>{settlements.length ? settlements.map((event) => `${text(event.kind)}: ${money(event.profit)} · saldo depois ${event.balance_source === '1win_balance_api' ? money(event.balance_after) : 'não confirmado'}`).join(' | ') : 'Nenhuma liquidação confirmada'}</p></div>
              </div>
              {warnings.map((warning) => <p key={warning} className="flex gap-2 text-xs text-warning"><AlertTriangle className="h-4 w-4 shrink-0" />{warning}</p>)}
              <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(JSON.stringify(exportOperation(operation, customer), null, 2)).then(() => toast.success('Relatório copiado')).catch(() => toast.error('Não foi possível copiar')); }}><Copy className="h-4 w-4" /> Copiar</Button><Button size="sm" variant="outline" onClick={() => download(operation)}><Download className="h-4 w-4" /> Baixar JSON</Button></div>
              <ol className="space-y-0 border-l border-border pl-4">{operation.events.map((event, index) => <li key={`${event.record_id}-${event.kind}-${index}`} className="relative border-b border-border/50 py-3 last:border-0"><span className="absolute -left-[21px] top-5 h-2 w-2 rounded-full bg-primary" /><p className="font-semibold">{text(event.kind)} <span className="font-normal text-muted-foreground">· {date(event.at)}</span></p><p className="text-xs text-muted-foreground">{event.message}</p><dl className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">{evidence(event).map(([label, value]) => <div key={label} className="flex min-w-0 gap-2"><dt className="shrink-0 text-muted-foreground">{label}:</dt><dd className="min-w-0 break-all font-mono">{value}</dd></div>)}{event.target_numbers?.length ? <div className="sm:col-span-2"><dt className="text-muted-foreground">Números do sinal:</dt><dd>{event.target_numbers.join(', ')}</dd></div> : null}{event.legs != null && <div className="sm:col-span-2"><dt className="text-muted-foreground">Apostas por área / fichas:</dt><dd className="whitespace-pre-wrap break-all font-mono">{JSON.stringify(event.legs)}</dd></div>}</dl><p className="mt-2 break-all font-mono text-[10px] text-muted-foreground">Registro {shown(event.record_id)}</p></li>)}</ol>
              <p className="text-xs text-muted-foreground">Aceite, resposta e liquidação são eventos distintos. Campos da fila refletem o estado mais recente do registro e não necessariamente seu valor no instante de cada etapa. Nome e origem da estratégia refletem o cadastro atual; eventos preservam seus próprios identificadores e horários. Ausência de comprovante não comprova perda ou vitória.</p>
            </CollapsibleContent></div>
        </Collapsible>;
      })}
    </div>
    {more && <Button className="mt-4" size="sm" variant="outline" disabled={loading} onClick={() => void load(page + LIMIT)}>{loading ? 'Carregando…' : 'Carregar mais operações'}</Button>}
  </section>;
}