import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { operationUpdatedAt, type AutomatoOperation } from '@/lib/automatoOperations';
import { cn } from '@/lib/utils';

/** Collapse same-round analyses so they cannot look like simultaneous bets. */
export function ConditionObservationGroup({ operations }: { operations: AutomatoOperation[] }) {
  const [open, setOpen] = useState(false);
  const latest = operations.reduce((current, operation) => Date.parse(operationUpdatedAt(operation)) > Date.parse(operationUpdatedAt(current)) ? operation : current, operations[0]);
  const round = [...latest.events].reverse().find((event) => event.meta?.result_id);
  const strategies = new Set(operations.map((operation) => operation.strategyId ?? operation.strategyName)).size;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="min-w-0 rounded-[var(--radius-card)] border border-border bg-surface p-4 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display font-semibold">Análise de condições · sem aposta</p>
          <p className="mt-1 text-xs text-muted-foreground">{latest.tableName}{round?.hit_number != null ? ` · Giro ${round.hit_number}` : ''}</p>
        </div>
        <time className="text-xs text-muted-foreground" dateTime={operationUpdatedAt(latest)}>{new Date(operationUpdatedAt(latest)).toLocaleString('pt-BR')}</time>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{strategies} {strategies === 1 ? 'estratégia observada' : 'estratégias observadas'}{round ? ' no mesmo giro' : ''}. Nenhuma aposta neste grupo; não altera saldo, lucro ou taxa de acerto.</p>
      <CollapsibleTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="mt-2" aria-label={open ? 'Ocultar estratégias observadas' : 'Ver estratégias observadas'}>{open ? 'Ocultar análises' : 'Ver análises das condições'}<ChevronDown className={cn(open && 'rotate-180')} /></Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3 space-y-3">
        {operations.map((operation) => <ConditionObservationCard key={operation.id} operation={operation} />)}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Separate from financial cards: observing a condition never changes a wallet. */
export function ConditionObservationCard({ operation }: { operation: AutomatoOperation }) {
  const [open, setOpen] = useState(false);
  const last = operation.events.at(-1);
  const result = [...operation.events].reverse().find((event) => event.kind === 'condicao_resultado');
  const progress = [...operation.events].reverse().find((event) => event.kind === 'condicao_progresso');
  const outcome = result?.meta?.outcome;
  const observedRound = [...operation.events].reverse().find((event) => event.meta?.result_id);
  const cancelled = last?.kind === 'condicao_cancelada';
  const label = cancelled ? 'Observação interrompida' : outcome === 'win' ? 'Acerto observado · sem aposta' : outcome === 'loss' ? 'Falha observada · sem aposta' : outcome === 'draw' ? 'Empate observado · sem aposta' : 'Aguardando condição';
  const tone = 'bg-primary/10 text-primary';
  const target = Number(progress?.meta?.target ?? last?.meta?.target);
  const count = Number(progress?.meta?.progress ?? last?.meta?.progress);
  return (
    <article className="min-w-0 rounded-[var(--radius-card)] bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold">{operation.strategyName}</p>
          <p className="mt-1 text-xs text-muted-foreground">{operation.tableName}</p>
          <p className="mt-1 text-xs text-muted-foreground">Atualização: <time dateTime={operationUpdatedAt(operation)}>{new Date(operationUpdatedAt(operation)).toLocaleString('pt-BR')}</time></p>
        </div>
        <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', tone)}>{label}</span>
      </div>
      <p className="mt-3 text-sm font-medium text-primary">Observação da Condição de Entrada · não é aposta</p>
      <p className="mt-1 text-xs text-muted-foreground">Várias estratégias podem observar o mesmo giro e receber o resultado no mesmo instante. Isso não representa entradas simultâneas nem ganhos na banca.</p>
      {observedRound && (
        <div className="mt-3 rounded-xl bg-surface-muted/40 p-3 text-xs text-muted-foreground">
          <p>Giro observado: {observedRound.hit_number != null ? <strong className="text-foreground">número {observedRound.hit_number}</strong> : 'número não informado'} · registrado às <time dateTime={observedRound.created_at}>{new Date(observedRound.created_at).toLocaleTimeString('pt-BR')}</time></p>
          <p className="mt-1 break-all">Referência do giro: <span className="font-mono">{observedRound.meta?.result_id}</span></p>
        </div>
      )}
      {operation.betLabel && <p className="mt-1 text-sm text-muted-foreground">Alvo: {operation.betLabel}</p>}
      {Number.isFinite(count) && Number.isFinite(target) && target > 0 && (
        <p className="mt-2 text-lg font-semibold tabular-nums">Contagem: {count}/{target}</p>
      )}
      {progress?.meta?.allowed === true && <p className="mt-2 text-sm font-medium text-success">Condição atingida neste horário — próxima entrada válida liberada.</p>}
      {progress?.meta?.allowed === false && !cancelled && <p className="mt-2 text-sm font-medium text-primary">Condição ainda não atingida — aguardando novas observações.</p>}
      <p className="mt-2 break-words text-sm text-muted-foreground">{progress?.message ?? last?.message}</p>
      <p className="mt-2 text-xs text-muted-foreground">Sem movimentação de saldo. Não entra no lucro nem na taxa de acerto das apostas. Cada ciclo conta separadamente: um LOSS conta quando a entrada e seus gales terminam sem vitória, mesmo que ainda existam outros ciclos. Ao atingir a condição, a próxima entrada válida é liberada.</p>
      <Collapsible open={open} onOpenChange={setOpen} className="mt-3">
        <CollapsibleTrigger asChild><Button variant="ghost" size="sm">Ver simulação<ChevronDown className={cn(open && 'rotate-180')} /></Button></CollapsibleTrigger>
        <CollapsibleContent className="mt-2 space-y-2">
          {operation.events.map((event) => (
            <div key={event.id} className="rounded-xl bg-surface-muted/40 p-3 text-xs">
              <time className="font-mono text-muted-foreground">{new Date(event.created_at).toLocaleTimeString('pt-BR')}</time>
              <p className="mt-1 break-words">{event.message}</p>
            </div>
          ))}
        </CollapsibleContent>
      </Collapsible>
    </article>
  );
}
