import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { blockedReason, blockedTitle, blockedExplanation } from '@/lib/blockedReason';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, CalendarDays, ChevronDown, CircleCheck, Clock3, FileText, Gem, Loader2, Radio, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import {
  groupAutomatoOperations, latestRobotStatus, operationCancellationReason, operationScoreboard,
  type AutomatoOperation, type OperationEvent, type OperationStatus,
  directSequenceLabel, allHitResults,
  isStrategicWinNegativePnl, reviewReasonText, isConditionObservation, sortOperationsNewestFirst,
} from '@/lib/automatoOperations';
import { RouletteNumber } from '@/components/roleta/RouletteNumber';
import { formatBRL, formatSignedBRL } from '@/lib/automatoFormat';
import { ConditionObservationCard, ConditionObservationGroup } from './ConditionObservationCard';
import { groupConditionObservations } from '@/lib/conditionObservationGroups';
import { useConditionHistory } from '@/hooks/useConditionHistory';
import { mergeConditionHistory, operationUpdatedAt } from '@/lib/automatoOperations';

type Filter = 'all' | 'bets' | 'condition' | OperationStatus;

export const matchesOperationFilter = (status: OperationStatus, filter: Filter, observation = false) =>
  filter === 'all' || (filter === 'bets' ? !observation : filter === 'condition' ? observation : observation ? filter === 'running' && status === 'running' : status === filter || (filter === 'running' && status === 'pending'));

/** Demo: entradas executadas por padrão; observações efetivamente simuladas só na auditoria explícita. */
export const operationsForHistory = (operations: AutomatoOperation[], demo: boolean, showConditions = false) =>
  demo ? operations.filter((operation) => isConditionObservation(operation)
    ? showConditions && operation.events.some((event) => ['condicao_tentativa', 'condicao_resultado'].includes(event.kind))
    : operation.events.some((event) => ['entrada', 'aguardando_resultado', 'green', 'draw', 'red'].includes(event.kind))
      || operation.attempts.some((attempt) => attempt.result !== 'pending')) : operations;

const historyStart = (operations: AutomatoOperation[]) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(Math.min(today.getTime(), ...operations.map((operation) => Date.parse(operation.startedAt)).filter(Number.isFinite))).toISOString();
};

const time = (value: string) => new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const cardDate = (value: string) => new Date(value).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(',', '');
const RED_NUMBERS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const rouletteColor = (number: number) => number === 0 ? 'verde' : RED_NUMBERS.has(number) ? 'vermelho' : 'preto';

function phaseLabel(event: OperationEvent): string | null {
  const gale = /^gale(\d+)$/i.exec(event.stage ?? '')?.[1];
  if (event.kind === 'entrada_bloqueada') return `Aguardando Condição de Entrada${event.meta?.reason ? ` — ${String(event.meta.reason)}` : ''} · sem operação enviada`;
  if (event.kind.startsWith('condicao_')) return event.message;
  if (event.kind === 'sinal') return 'Estratégia confirmada';
  if (event.kind === 'entrada_preparada') return 'Preparando entrada';
  if (event.kind === 'provider_queued') return 'Confirmada pela corretora — aguardando a rodada';
  if (event.kind === 'provider_accepted') return 'Confirmada pela corretora — aguardando resultado';
  if (event.kind === 'provider_result') return 'Resultado recebido — conferindo saldo';
  if (event.kind === 'provider_balance') return 'Saldo conferido — registrando resultado';
  if (event.kind === 'confirmada') return 'Aceita — aguardando resultado';
  if (event.kind === 'gale') return `Indo para Gale ${gale ?? ''}`.trim();
  if (event.kind === 'entrada') return gale ? `Entrada do Gale ${gale}` : 'Realizando entrada';
  if (event.kind === 'aguardando_resultado') return gale ? `Aguardando Gale ${gale}` : 'Aguardando resultado';
  const result = event.hit_number == null ? '' : ` · Saiu ${event.hit_number} ${rouletteColor(event.hit_number)}`;
  if (event.kind === 'green') return `Ganhou${result}`;
  if (event.kind === 'draw') return `Empatou${result}`;
  if (event.kind === 'red' && isStrategicWinNegativePnl(event)) return `${gale ? `Gale ${gale} · ` : ''}WIN estratégico · Resultado financeiro ${formatBRL(Number(event.profit ?? 0))}${result}`;
  if (event.kind === 'red') return `${gale ? `Perdeu no Gale ${gale}` : 'Perdeu'}${result}`;
  if (event.kind === 'loss_completo') return 'Perdeu a operação';
  if (event.kind === 'estrategia_descartada') return 'Operação encerrada';
  if (event.kind === 'cancelada') {
    if (event.meta?.reason === 'settled_attempts_no_next_stage') return 'Sem próxima tentativa registrada';
    const reason = operationCancellationReason({ events: [event] });
    if (reason === 'insufficient-balance') return 'Saldo insuficiente — tentativa não enviada';
    if (reason === 'provider-chip-limit') return 'Corretora recusou o valor da operação — motivo em apuração';
    if (reason === 'provider-rejected') return 'Corretora recusou a tentativa — nenhuma operação aceita';
    if (reason === 'table-timeout') return 'Cancelada: mesa sem resposta';
    if (reason === 'paused') return 'Interrompida: estratégia ou modo pausado';
    if (reason === 'robot-unconfirmed') return 'Cancelada: robô sem confirmação';
    if (reason === 'robot-failed') return 'Cancelada: falha informada pelo robô';
    if (reason === 'real-table-unmapped') return 'Mesa sem integração Real';
    if (reason === 'real-table-unverified') return 'Cancelada: mesa ainda não verificada';
    if (reason === 'feed-unverified') return 'Cancelada: resultados da mesa indisponíveis';
    return 'Operação cancelada';
  }
   if (event.kind === 'blocked') return blockedTitle(blockedReason([event]));
  return null;
}

function safeEventDetail(event: OperationEvent): string {
  return phaseLabel(event) ?? 'Atualização da operação';
}

/** Renderiza o rótulo da etapa trocando o "· Saiu N cor" em texto pela ficha de roleta colorida. */
function phaseLabelNode(event: OperationEvent, label: string): React.ReactNode {
  if (event.hit_number == null) return label;
  const base = label.replace(/ · Saiu \d+ (?:verde|vermelho|preto)$/u, '');
  return <>{base} · Saiu <span style={{ display: 'inline-flex', verticalAlign: 'middle' }}><RouletteNumber n={event.hit_number} size={18} /></span></>;
}

type RecoveryProgress = { remaining: number; total: number | null; done: number | null; carry: number; closed: boolean };

/** Lê a anotação de Recuperação por Prejuízo Real anexada a esta operação (se houver). */
function recoveryProgress(operation: AutomatoOperation): RecoveryProgress | null {
  const event = [...operation.events].reverse().find((item) => item.meta?.management_mode === 'real_loss_recovery');
  if (!event) return null;
  const remaining = Number(event.meta?.remaining_installments ?? 0);
  const totalRaw = Number(event.meta?.total_installments ?? NaN);
  const total = Number.isFinite(totalRaw) && totalRaw > 0 ? totalRaw : null;
  const carry = Number(event.meta?.carry_after ?? event.meta?.carry_before ?? 0);
  return { remaining, total, done: total != null ? Math.max(0, total - remaining) : null, carry, closed: event.kind === 'recuperacao_encerrada' };
}

function RecoveryBadge({ progress }: { progress: RecoveryProgress }) {
  const quitado = !progress.closed && progress.remaining === 0;
  const valor = formatBRL(Math.abs(progress.carry));
  const title = progress.closed
    ? `Recuperação por Prejuízo Real encerrada · perda real ${valor} não recuperada`
    : quitado
      ? `Recuperação por Prejuízo Real · prejuízo real quitado`
      : `Recuperação por Prejuízo Real · parcela ${progress.done ?? '—'} de ${progress.total ?? '—'} · faltam ${valor} para zerar`;
  return (
    <div
      title={title}
      aria-label={title}
      className={cn(
        'absolute -bottom-2 -right-2 flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-lg ring-1 backdrop-blur-sm',
        progress.closed
          ? 'bg-gradient-to-br from-zinc-600 to-zinc-800 text-zinc-100 ring-zinc-400/30'
          : 'bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 text-amber-950 ring-amber-200/70 shadow-amber-500/30',
      )}
    >
      <Gem className="h-3 w-3 shrink-0" />
      {progress.closed ? 'Encerrada' : quitado ? 'Quitado' : `${progress.done}/${progress.total}`}
    </div>
  );
}

function elapsedLabel(since: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - new Date(since).getTime()) / 1000));
  if (seconds < 60) return `há ${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `há ${minutes}min ${seconds % 60}s`;
  return `há ${Math.floor(minutes / 60)}h ${minutes % 60}min`;
}

type NativeStep = { id: number; step: string; detail: Record<string, unknown>; created_at: string };

const brl = (value: unknown) => typeof value === 'number' ? formatBRL(value) : null;

/** Etapas puramente técnicas (conexão/sinalização interna) que não agregam valor para o usuário
 * final — ficam fora do acompanhamento em tempo real, que mostra só o essencial da operação. */
const TECHNICAL_STEPS = new Set(['socket_opened', 'cleanup_response', 'activation_sent', 'on_table_confirmed', 'prearmed_on_table', 'deactivation_response', 'native_settled_timing', 'socket_closed']);

function nativeStepLabel(step: NativeStep): React.ReactNode {
  if (TECHNICAL_STEPS.has(step.step)) return null;
  const d = step.detail ?? {};
  switch (step.step) {
    case 'bet_sent': return 'Operação enviada à corretora';
    case 'bet_accepted': return `Corretora confirmou a operação${d.queued ? ' (na fila da próxima rodada)' : ''}${d.roundId ? ` · rodada ${d.roundId}` : ''}`;
    case 'waiting_bet_result': return 'Aguardando o resultado da rodada';
    case 'bet_result_received': {
      const isWin = d.result === 'win';
      const isLoss = d.result === 'loss';
      const resultText = isWin ? 'WIN' : isLoss ? 'LOSS' : String(d.result ?? '—');
      const tone = isWin ? 'text-success font-semibold' : isLoss ? 'text-warning font-semibold' : '';
      const payout = brl(d.payout);
      return (
        <>
          Resultado: <span className={tone}>{resultText}</span>
          {typeof d.crash === 'number' ? <> · saiu <span style={{ display: 'inline-flex', verticalAlign: 'middle' }}><RouletteNumber n={d.crash} size={18} /></span></> : null}
          {d.roundId ? ` · rodada ${d.roundId}` : null}
          {payout ? <> · retorno <span className={tone}>{payout}</span></> : null}
        </>
      );
    }
    case 'balance_updated': return `Saldo confirmado: ${brl(d.balance) ?? '—'}`;
    default: return null;
  }
}

function LiveSteps({ operation }: { operation: AutomatoOperation }) {
  const [now, setNow] = useState(() => Date.now());
  const [steps, setSteps] = useState<NativeStep[]>([]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data } = await supabase.from('iautobet_native_bet_steps').select('id,step,detail,created_at')
        .eq('operation_id', operation.id).order('created_at', { ascending: true }).limit(200);
      if (alive && data) setSteps(data as NativeStep[]);
    };
    void load();
    const channel = supabase.channel(`bet-steps-${operation.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'iautobet_native_bet_steps', filter: `operation_id=eq.${operation.id}` }, () => { void load(); })
      .subscribe();
    const poll = setInterval(load, 5000);
    return () => { alive = false; clearInterval(poll); void supabase.removeChannel(channel); };
  }, [operation.id]);
  const visibleSteps = steps
    .map((step) => ({ step, label: nativeStepLabel(step) }))
    .filter((item): item is { step: NativeStep; label: React.ReactNode } => item.label != null);
  const last = visibleSteps.at(-1)?.step;
  return (
    <div className="rounded-xl bg-surface p-3" aria-label="Acompanhamento da operação em tempo real">
      <p className="text-xs font-semibold uppercase text-muted-foreground">Acompanhamento em tempo real</p>
      <p className="mt-0.5 text-xs text-muted-foreground">Entrada na roleta <span className="font-semibold text-foreground">{operation.tableName}</span></p>
      {visibleSteps.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">Nenhuma atualização recebida ainda para esta operação.</p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {visibleSteps.map(({ step, label }) => {
            const isLast = step.id === last?.id;
            return (
              <li key={step.id} className={cn('flex items-center gap-2 text-xs', isLast ? 'text-secondary' : 'text-foreground')}>
                <span className={cn('h-2 w-2 shrink-0 rounded-full', isLast ? 'animate-pulse bg-secondary motion-reduce:animate-none' : 'bg-primary')} />
                <span className="min-w-0 flex-1 break-words">{label}</span>
                <time className="shrink-0 font-mono text-muted-foreground">{time(step.created_at)}</time>
              </li>
            );
          })}
        </ol>
      )}
      {last && <p className="mt-2 text-xs text-muted-foreground">Última atualização {elapsedLabel(last.created_at, now)}</p>}
    </div>
  );
}

function EntradaValue({ label }: { label: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = label.length > 20;
  if (!long) return <span className="block truncate">{label}</span>;
  return (
    <button
      type="button"
      onClick={() => setExpanded((value) => !value)}
      aria-expanded={expanded}
      className="-m-1 flex w-full items-start gap-1 rounded-lg p-1 text-left transition-colors active:bg-surface-muted/60"
    >
      <span className={cn('min-w-0 flex-1', expanded ? 'whitespace-normal break-words' : 'truncate')}>{label}</span>
      <ChevronDown className={cn('mt-0.5 h-3.5 w-3.5 shrink-0 text-primary transition-transform', expanded && 'rotate-180')} />
    </button>
  );
}

function OperationCard({ operation, tutorial = false, demo = false }: { operation: AutomatoOperation; tutorial?: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  if (isConditionObservation(operation)) return <ConditionObservationCard operation={operation} />;
  const phases = operation.events.map((event) => ({ event, label: phaseLabel(event) })).filter((phase): phase is { event: OperationEvent; label: string } => Boolean(phase.label));
  const currentPhase = phases.at(-1)?.label;
  const latestProviderPhase = [...phases].reverse().find(({ event }) => event.kind.startsWith('provider_'))?.label;
  const wonAttempt = operation.attempts.find((attempt) => attempt.result === 'won');
  const attempts = operation.attempts.length || 1;
  const cancellationReason = operationCancellationReason(operation);
  const unfunded = [...operation.events].reverse().find((event) => event.kind === 'cancelada' && event.meta?.reason === 'insufficient_balance');
  const required = Number(unfunded?.meta?.required_stake ?? NaN);
  const available = Number(unfunded?.meta?.confirmed_balance ?? NaN);
  const amounts = Number.isFinite(required) && Number.isFinite(available) ? `${formatBRL(required)} necessários; ${formatBRL(available)} disponíveis. ` : '';
  const unfundedPhrase = unfunded ? `Saldo insuficiente para a próxima tentativa: ${amounts}Nenhuma operação foi enviada nesta etapa.` : null;
  const rejectedChip = Number([...operation.events].reverse().find((event) => event.meta?.reason === 'provider_chip_limit')?.meta?.rejected_chip_value);
  const providerRejection = cancellationReason === 'provider-chip-limit' ? `A corretora recusou o valor da operação (ficha de ${Number.isFinite(rejectedChip) && rejectedChip > 0 ? formatBRL(rejectedChip) : 'valor registrado no histórico'}); o limite da mesa é R$ 250 mil por ficha. Esta tentativa não foi aceita; os resultados anteriores permanecem registrados.`
    : cancellationReason === 'provider-rejected' ? 'A corretora recusou a tentativa antes de aceitá-la. Os resultados anteriores permanecem registrados.' : null;
  const canceledPhrase = unfundedPhrase ?? providerRejection ?? (cancellationReason === 'table-timeout'
    ? 'Cancelada porque a mesa parou de enviar resultados'
    : cancellationReason === 'real-table-unmapped'
      ? 'Mesa sem integração Real; nenhuma entrada foi enviada'
    : cancellationReason === 'real-table-unverified'
      ? 'Mesa ainda não verificada; nenhuma entrada foi enviada'
    : cancellationReason === 'feed-unverified'
      ? 'Resultados da mesa indisponíveis; nenhuma entrada foi enviada'
    : cancellationReason === 'paused'
      ? 'Interrompida porque a estratégia ou o modo foi pausado'
      : cancellationReason === 'robot-unconfirmed'
        ? 'Cancelada sem aposta: o robô não confirmou a entrada'
        : cancellationReason === 'robot-failed'
          ? 'Cancelada sem resultado: o robô informou falha na entrada'
            : 'Cancelada antes da confirmação da entrada');
  const phrase = operation.status === 'won'
    ? `Acertou na ${wonAttempt?.number ?? attempts}ª tentativa`
    : operation.status === 'drawn'
      ? `Empatou na ${attempts}ª tentativa`
    : operation.status === 'lost'
       ? `Perdeu após ${attempts} ${attempts === 1 ? 'tentativa' : 'tentativas'}${operation.restarts ? `, com ${operation.restarts} ${operation.restarts === 1 ? 'recomeço' : 'recomeços'}` : ''}`
          : operation.status === 'incomplete' ? providerRejection ? `Interrompida. ${providerRejection}` : operation.events.some((event) => event.meta?.reason === 'settled_attempts_no_next_stage') ? 'Tentativas anteriores liquidadas; nenhuma próxima tentativa foi registrada.' : operation.stale ? 'Tentativa confirmada no histórico; próxima etapa sem encerramento registrado. Não está mais em andamento.' : unfundedPhrase ? `Interrompida. ${unfundedPhrase}` : `Interrompida após ${attempts} ${attempts === 1 ? 'tentativa resolvida' : 'tentativas resolvidas'}`
         : operation.status === 'blocked' ? operation.review ? reviewReasonText(operation.reviewReason) : blockedReason(operation.events) === 'management-plan' ? blockedExplanation('management-plan') : blockedReason(operation.events) === 'table-limit' ? (operation.events.find((event) => event.meta?.reason === 'bet_above_table_limit')?.message ?? blockedExplanation('table-limit')) : operation.stale || blockedReason(operation.events) === 'result-unconfirmed' ? blockedExplanation('result-unconfirmed') : blockedExplanation('other')
        : operation.status === 'canceled' ? canceledPhrase
         : operation.status === 'pending' ? latestProviderPhase ?? 'Aguardando Confirmação da Estratégia; preparando entrada'
       : latestProviderPhase ?? currentPhase ?? `Aguardando resultado da ${attempts}ª tentativa`;
  const label = operation.status === 'blocked' && !operation.review && (blockedReason(operation.events) === 'management-plan' || blockedReason(operation.events) === 'table-limit') ? blockedTitle(blockedReason(operation.events)) : operation.stale ? operation.status === 'blocked' ? 'Sem confirmação' : 'Interrompida' : operation.status === 'won' ? 'Ganhou' : operation.status === 'drawn' ? 'Empate' : operation.status === 'lost' ? 'Perdeu' : operation.status === 'incomplete' ? 'Interrompida' : operation.status === 'blocked' ? operation.review ? 'Revisão necessária' : 'Bloqueada' : operation.status === 'canceled' ? 'Cancelada' : operation.status === 'pending' ? 'Confirmando' : 'Em andamento';
  const currentStake = [...operation.events].reverse().find((event) => event.stake != null)?.stake;
  const zeroProtectionStake = [...operation.events].reverse().find((event) => Number(event.meta?.zero_protection_stake) > 0)?.meta?.zero_protection_stake;
  const financialEvents = operation.events.filter((event) => event.meta?.financial === true);
  const hasConfirmedBalance = financialEvents.some((event) => event.meta?.balance_confirmed === true);
  const hasFinancialMismatch = financialEvents.some((event) => event.meta?.financial_inconsistency === true);
  const recovery = recoveryProgress(operation);

  const tone = operation.stale ? 'bg-warning/10 text-warning' : operation.status === 'won' ? 'bg-success/10 text-success' : operation.status === 'lost' ? 'bg-destructive/10 text-destructive' : operation.status === 'drawn' ? 'bg-surface-muted text-muted-foreground' : operation.status === 'incomplete' ? 'bg-warning/10 text-warning' : operation.status === 'blocked' ? 'bg-destructive/10 text-destructive/80' : operation.status === 'canceled' ? 'bg-surface-muted text-muted-foreground' : 'bg-primary/10 text-primary';
  const live = operation.status === 'running' || operation.status === 'pending';
  const settled = !['running', 'pending', 'blocked', 'canceled'].includes(operation.status);

  return (
    <article className="relative min-w-0 animate-in fade-in slide-in-from-top-2 rounded-[var(--radius-card)] bg-surface p-5 duration-300 motion-reduce:animate-none">
      {recovery && <RecoveryBadge progress={recovery} />}
      <div className="flex min-w-0 items-start gap-3">
        <time dateTime={operationUpdatedAt(operation)} title={`Última atualização: ${new Date(operationUpdatedAt(operation)).toLocaleString('pt-BR')} · Início: ${new Date(operation.startedAt).toLocaleString('pt-BR')}`} className="shrink-0 pt-0.5 font-mono text-xs tabular-nums text-muted-foreground">{cardDate(operationUpdatedAt(operation))}</time>
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{tutorial ? 'Operação do tutorial' : demo ? 'Operação Demo · saldo virtual' : 'Operação Real · Corretora'}</p>
          <p className="truncate font-display text-base font-semibold tracking-tight" title={operation.strategyName}>{operation.strategyName}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{operation.tableName}{directSequenceLabel(operation) && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">{directSequenceLabel(operation)}</span>}</p>
        </div>
        <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium', tone)}>{live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />}{label}</span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Entrada</dt><dd className="mt-1 text-sm font-medium"><EntradaValue label={operation.betLabel || 'Alvo não informado'} /></dd></div>
        {live && currentStake != null ? <div><dt className="text-xs text-muted-foreground">Valor em jogo</dt><dd className="mt-1 text-sm font-semibold tabular-nums text-primary">{formatBRL(Number(currentStake))}</dd></div>
          : <div><dt className="text-xs text-muted-foreground">Resultado</dt><dd className={cn('mt-1 text-lg font-semibold tabular-nums', !settled ? 'text-muted-foreground' : operation.profit > 0 ? 'text-success' : operation.profit < 0 ? 'text-destructive' : 'text-foreground')}>{settled ? formatSignedBRL(operation.profit) : '—'}</dd></div>}
        {settled && operation.balance != null && <div className="min-w-0"><dt className="text-xs text-muted-foreground">{tutorial ? 'Saldo simulado após' : 'Saldo após'}</dt><dd className="mt-1 truncate text-sm font-medium tabular-nums">{formatBRL(operation.balance)}</dd></div>}
      </dl>

      {(() => {
        const hits = allHitResults(operation);
        return hits.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">{hits.length > 1 ? 'Números' : 'Número'}</span>
            {[...hits].reverse().map((hit, i) => <RouletteNumber key={hits.length - 1 - i} n={hit.number} size={26} highlight={hit.won} />)}
          </div>
        ) : null;
      })()}

      <p className="mt-3 text-sm text-muted-foreground">{phrase}</p>
      {hasFinancialMismatch && <p className="mt-2 flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="h-3.5 w-3.5" />Eventos divergentes detectados; o valor exibido usa a liquidação oficial.</p>}
      {operation.balanceBefore != null && operation.balance != null && operation.status !== 'running' && Math.abs(operation.balanceBefore + operation.profit - operation.balance) > 0.011 && <p className="mt-2 flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="h-3.5 w-3.5" />Os valores desta operação precisam de conferência.</p>}

      <Collapsible open={open} onOpenChange={setOpen} className="mt-3">
        <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="-ml-2 text-primary hover:text-primary">Ver detalhes<ChevronDown className={cn('transition-transform', open && 'rotate-180')} /></Button></CollapsibleTrigger>
        <CollapsibleContent><div className="mt-2 min-w-0 space-y-3 rounded-2xl bg-surface-muted/40 p-3">
          {!tutorial && live && <LiveSteps operation={operation} />}
          {live && currentStake != null && Number(zeroProtectionStake) > 0 && <p className="text-xs text-muted-foreground">Valor em jogo inclui {formatBRL(Number(zeroProtectionStake))} de proteção no zero.</p>}
          {operation.coverage != null && <p className="text-xs text-muted-foreground">Cobre {operation.coverage} de 37 números · {operation.betTargetType === 'mixed' ? 'pagamento conforme cada aposta' : `pagamento ${operation.payout ?? '—'}x`}</p>}
          {!tutorial && !demo && settled && !hasConfirmedBalance && <p className="flex items-center gap-1 text-xs text-warning"><AlertTriangle className="h-3.5 w-3.5" />Saldo após não confirmado pela casa.</p>}
          {financialEvents.length > 0 && !hasFinancialMismatch && <p className="flex items-center gap-1 text-xs text-success"><CircleCheck className="h-3.5 w-3.5" />Resultado registrado a partir da rodada confirmada.</p>}
          <div className="flex max-w-full items-center gap-2 overflow-x-auto pb-1" aria-label="Linha do tempo da operação">
            {phases.map(({ event, label }, index) => (
              <div key={event.id} className="flex shrink-0 items-center gap-2">
                {index > 0 && <span className="h-px w-4 bg-surface-line" />}
                <span className={cn('flex items-center gap-1.5 whitespace-nowrap text-xs', event.kind === 'green' ? 'text-success' : event.kind === 'red' || event.kind === 'loss_completo' || event.kind === 'estrategia_descartada' ? 'text-destructive' : 'text-muted-foreground')}>
                  <span className={cn('h-2 w-2 rounded-full', event.kind === 'green' ? 'bg-success' : event.kind === 'red' || event.kind === 'loss_completo' || event.kind === 'estrategia_descartada' ? 'bg-destructive' : index === phases.length - 1 && operation.status === 'running' ? 'animate-pulse bg-primary motion-reduce:animate-none' : 'bg-muted-foreground')} />
                  {phaseLabelNode(event, label)}
                </span>
              </div>
            ))}
          </div>
          {operation.events.map((event) => { const zero = Number(event.meta?.zero_protection_stake ?? 0); const cycleLevel = Number(event.meta?.cycle_level ?? 0); const cycleScope = event.meta?.cycle_scope === 'global' ? 'Global' : 'da estratégia'; return <div key={event.id} className="grid min-w-0 gap-1 rounded-xl bg-surface p-2.5 text-xs sm:grid-cols-[54px_minmax(0,1fr)_auto]"><time className="font-mono text-muted-foreground">{time(event.created_at)}</time><div className="min-w-0"><span className="block break-words">{phaseLabelNode(event, safeEventDetail(event))}</span>{event.stake != null && <span className="mt-1 block text-muted-foreground">{event.kind === 'cancelada' && event.meta?.reason === 'insufficient_balance' ? 'Tentativa não enviada' : 'Operação'}: {formatBRL(Number(event.stake))}{zero > 0 ? ` · Proteção zero: ${formatBRL(zero)}` : ''}</span>}{event.meta?.cycle_scope && <span className="mt-1 block text-muted-foreground">Recomeço {cycleScope}{cycleLevel > 0 ? ` · nível ${cycleLevel}` : ''}</span>}</div><div className="text-left font-mono tabular-nums sm:text-right">{event.profit != null && <span className={cn('block', Number(event.profit) > 0 ? 'text-success' : Number(event.profit) < 0 ? 'text-destructive' : 'text-muted-foreground')}>{formatSignedBRL(Number(event.profit))}</span>}{event.balance != null && <span className="mt-1 block text-muted-foreground">Saldo {formatBRL(Number(event.balance))}</span>}</div></div>; })}
        </div></CollapsibleContent>
      </Collapsible>
    </article>
  );
}

const localDateKey = (date: Date) => format(date, 'yyyy-MM-dd');

function OperationsReport({ open, onOpenChange, operations, loading, tutorial = false, demo = false }: {
  demo?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  operations: AutomatoOperation[];
  loading: boolean;
  tutorial?: boolean;
}) {
  const [day, setDay] = useState<Date | undefined>(() => new Date());
  const [startTime, setStartTime] = useState('00:00');
  const [endTime, setEndTime] = useState('23:59');
  const [filter, setFilter] = useState<Filter>(demo ? 'bets' : 'all');
  const [strategy, setStrategy] = useState('all');
  const from = day ? new Date(day.getFullYear(), day.getMonth(), day.getDate()).toISOString() : historyStart(operations);
  const to = day ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).toISOString() : undefined;
  const conditions = useConditionHistory(demo ? 'demo' : 'real', from, to, open && !tutorial && (!demo || filter === 'condition'));
  const combined = useMemo(() => operationsForHistory(mergeConditionHistory(operations, conditions.events), demo, filter === 'condition'), [operations, conditions.events, demo, filter]);
  const strategies = useMemo(() => [...new Set(combined.map((operation) => operation.strategyName))].sort(), [combined]);
  const invalidTime = startTime > endTime;
  const filtered = useMemo(() => combined.filter((operation) => {
    const updatedAt = new Date(operationUpdatedAt(operation));
    const operationTime = format(updatedAt, 'HH:mm');
    return (!day || localDateKey(updatedAt) === localDateKey(day))
      && (!day || (!invalidTime && operationTime >= startTime && operationTime <= endTime))
      && matchesOperationFilter(operation.status, filter, isConditionObservation(operation))
      && (strategy === 'all' || operation.strategyName === strategy);
  }), [day, endTime, filter, invalidTime, combined, startTime, strategy]);
  const bets = filtered.filter((operation) => !isConditionObservation(operation));
  const finalized = bets.filter((operation) => ['won', 'drawn', 'lost'].includes(operation.status));
  const wins = finalized.filter((operation) => operation.status === 'won').length;
  const reportResult = bets.filter((operation) => ['won', 'drawn', 'lost', 'incomplete'].includes(operation.status)).reduce((sum, operation) => sum + operation.profit, 0);
  const clearFilters = () => {
    setDay(undefined);
    setStartTime('00:00');
    setEndTime('23:59');
    setFilter(demo ? 'bets' : 'all');
    setStrategy('all');
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="flex h-[calc(100svh-1rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:h-[min(900px,calc(100svh-2rem))] sm:max-w-5xl">
      <DialogHeader className="border-b border-border px-4 py-4 pr-12 text-left sm:px-6">
        <DialogTitle className="flex items-center gap-2 font-display"><FileText className="h-5 w-5 text-primary" />{tutorial || demo ? 'Relatório de operações simuladas' : 'Relatório de operações'}</DialogTitle>
        <DialogDescription>{day ? `Operações de ${format(day, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}` : 'Todas as operações disponíveis'}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 border-b border-border bg-card/45 p-4 sm:grid-cols-[minmax(180px,1fr)_130px_130px_auto] sm:items-end sm:px-6">
        <div className="space-y-1.5">
          <Label>Dia</Label>
          <Popover>
            <PopoverTrigger asChild><Button type="button" variant="outline" className={cn('w-full justify-start font-normal', !day && 'text-muted-foreground')}><CalendarDays />{day ? format(day, 'dd/MM/yyyy') : 'Todos os dias'}</Button></PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={day} onSelect={setDay} locale={ptBR} initialFocus className="pointer-events-auto p-3" /></PopoverContent>
          </Popover>
        </div>
        <div className="space-y-1.5"><Label htmlFor="report-start-time">Hora inicial</Label><Input id="report-start-time" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} disabled={!day} /></div>
        <div className="space-y-1.5"><Label htmlFor="report-end-time">Hora final</Label><Input id="report-end-time" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} disabled={!day} /></div>
        <Button type="button" variant="ghost" onClick={clearFilters}>Limpar filtros</Button>
        {invalidTime && day && <p className="text-xs text-destructive sm:col-span-4">A hora final precisa ser posterior à hora inicial.</p>}
      </div>
      <div className="border-b border-border px-4 py-3 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div><p className="text-xs text-muted-foreground">Operações</p><p className="font-mono text-xl font-bold">{finalized.length}</p></div>
          <div><p className="text-xs text-muted-foreground">Acertos</p><p className="font-mono text-xl font-bold text-primary">{wins}</p></div>
          <div><p className="text-xs text-muted-foreground">Taxa de acerto</p><p className="font-mono text-xl font-bold">{finalized.length ? ((wins / finalized.length) * 100).toFixed(0) : '0'}%</p></div>
          <div><p className="text-xs text-muted-foreground">Resultado</p><p className={cn('font-mono text-xl font-bold', reportResult > 0 ? 'text-success' : reportResult < 0 ? 'text-destructive' : 'text-warning')}>{formatSignedBRL(reportResult)}</p></div>
        </div>
        <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row">
          <Select value={filter} onValueChange={(value) => setFilter(value as Filter)}><SelectTrigger className="w-full sm:w-44" aria-label="Filtrar resultado do relatório"><SelectValue /></SelectTrigger><SelectContent>{!demo && <SelectItem value="all">Tudo: operações + condições</SelectItem>}<SelectItem value="bets">{demo ? 'Todas as operações' : 'Somente operações'}</SelectItem><SelectItem value="condition">{demo ? 'Simulações da condição (sem saldo)' : 'Somente condições'}</SelectItem><SelectItem value="running">Em andamento</SelectItem><SelectItem value="won">Ganhou</SelectItem><SelectItem value="drawn">Empate</SelectItem><SelectItem value="lost">Perdeu</SelectItem><SelectItem value="incomplete">Interrompida</SelectItem><SelectItem value="blocked">Bloqueada</SelectItem></SelectContent></Select>
          <Select value={strategy} onValueChange={setStrategy}><SelectTrigger className="w-full sm:flex-1" aria-label="Filtrar estratégia do relatório"><SelectValue placeholder="Todas as estratégias" /></SelectTrigger><SelectContent><SelectItem value="all">Todas as estratégias</SelectItem>{strategies.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select>
          <p className="self-center whitespace-nowrap text-xs text-muted-foreground">{filtered.length} {filtered.length === 1 ? 'registro' : 'registros'}</p>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
        <p className="mb-3 text-xs text-muted-foreground">{demo ? filter === 'condition' ? 'Simulações da condição: sem aposta na banca e fora dos totais. A contagem de losses é por estratégia e por ciclo concluído, incluindo seus gales. Abra o grupo para conferir as etapas e a contagem.' : 'Somente entradas efetivamente simuladas na banca desde o último reinício. Para conferir os losses observados antes da entrada, escolha “Simulações da condição (sem saldo)”. Período e ordem pela última atualização.' : `Período e ordem pela última atualização. Os totais acima consideram apenas operações, sem simulações da condição. ${filtered.length - bets.length} simulações neste filtro. Operações exibidas conforme o histórico carregado.`}</p>
        {conditions.loading && <p role="status" className="mb-3 text-xs text-muted-foreground">Atualizando simulações do período…</p>}
        {conditions.error && <div role="alert" className="mb-3 text-sm text-destructive">As simulações do período não foram carregadas completamente. <Button variant="ghost" size="sm" onClick={conditions.reload}>Tentar novamente</Button></div>}
        {loading || (conditions.loading && conditions.events.length === 0) ? <div className="flex h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          : filtered.length === 0 ? <p className="py-16 text-center text-sm text-muted-foreground">Nenhuma operação encontrada neste período.</p>
             : <div className="space-y-3">{groupConditionObservations(filtered).map((item) => item.kind === 'observations' ? <ConditionObservationGroup key={item.id} operations={item.operations} /> : <OperationCard key={item.id} operation={item.operation} tutorial={tutorial} demo={demo} />)}</div>}
      </div>
    </DialogContent>
  </Dialog>;
}

export function AutomatoOperationsFeed({ events = [], operations: suppliedOperations, reportEvents, reportOperations: suppliedReportOperations, reportLoading = false, onOpenReport, scoreboard: suppliedScoreboard, running, tutorial = false, demo = false, emptyMessage = 'As operações realizadas aparecerão aqui.', summaryAside }: { demo?: boolean; summaryAside?: React.ReactNode; events?: OperationEvent[]; operations?: AutomatoOperation[]; reportEvents?: OperationEvent[]; reportOperations?: AutomatoOperation[]; reportLoading?: boolean; onOpenReport?: () => void; scoreboard?: ReturnType<typeof operationScoreboard>; running: boolean; tutorial?: boolean; emptyMessage?: string }) {
  const [filter, setFilter] = useState<Filter>(demo ? 'bets' : 'all');
  const [strategy, setStrategy] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(6);
  const [search, setSearch] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const groupedOperations = useMemo(() => groupAutomatoOperations(events), [events]);
  const conditions = useConditionHistory(demo ? 'demo' : 'real', historyStart(suppliedOperations ?? groupedOperations), undefined, !tutorial && (!demo || filter === 'condition'));
  const baseOperations = useMemo(() => {
    if (!suppliedOperations) return sortOperationsNewestFirst(groupedOperations);
    const suppliedIds = new Set(suppliedOperations.map((operation) => operation.id));
    // O motor aceita uma única operação por usuário/modo. Atividades antigas sem
    // execução não podem reaparecer como várias operações simultâneas no feed.
    const latestFinishedAt = suppliedOperations.reduce((latest, operation) => {
      if (!operation.endedAt) return latest;
      return Math.max(latest, new Date(operation.endedAt).getTime());
    }, 0);
    const observations = groupedOperations.filter((operation) => isConditionObservation(operation) && !suppliedIds.has(operation.id));
    const pending = groupedOperations.filter((operation) => !isConditionObservation(operation)
      && (operation.status === 'running' || operation.status === 'pending')
      && !suppliedIds.has(operation.id)
      && new Date(operation.startedAt).getTime() > latestFinishedAt).slice(0, 1);
    return sortOperationsNewestFirst([...observations, ...pending, ...suppliedOperations]);
  }, [groupedOperations, suppliedOperations]);
  const operations = useMemo(() => operationsForHistory(mergeConditionHistory(baseOperations, conditions.events), demo, filter === 'condition'), [baseOperations, conditions.events, demo, filter]);
  const calculatedScoreboard = useMemo(() => operationScoreboard(operations), [operations]);
  const scoreboard = suppliedScoreboard ?? calculatedScoreboard;
  const hasOpenOperation = operations.some((operation) => operation.status === 'running' || operation.status === 'pending');
  const eventRobotStatus = useMemo(() => latestRobotStatus(events, running), [events, running]);
  const robotStatus = running && !hasOpenOperation
    ? { text: 'Aguardando próxima operação', error: false }
    : eventRobotStatus;
  const strategies = useMemo(() => [...new Set(operations.map((operation) => operation.strategyName))].sort(), [operations]);
   const query = search.trim().toLocaleLowerCase('pt-BR');
  const visible = operations.filter((operation) => matchesOperationFilter(operation.status, filter, isConditionObservation(operation)) && (strategy === 'all' || operation.strategyName === strategy) && (!query || `${operation.strategyName} ${operation.tableName}`.toLocaleLowerCase('pt-BR').includes(query)));
  const historyItems = groupConditionObservations(visible);
  const displayedItems = historyItems.slice(0, visibleLimit);
  const simResets = useSimulatedBankResets(!demo && !tutorial);
  const remainingCount = Math.max(0, historyItems.length - visibleLimit);
  const filters: { id: Filter; label: string }[] = [...(demo ? [] : [{ id: 'all' as const, label: 'Tudo: operações + condições' }]), { id: 'bets', label: demo ? 'Todas as operações' : 'Somente operações' }, { id: 'condition' as const, label: demo ? 'Simulações da condição (sem saldo)' : 'Somente condições' }, { id: 'running', label: 'Em andamento' }, { id: 'won', label: 'Ganhou' }, { id: 'drawn', label: 'Empate' }, { id: 'lost', label: 'Perdeu' }, { id: 'incomplete', label: 'Interrompida' }, { id: 'blocked', label: 'Bloqueada' }];
  const reportGroupedOperations = useMemo(() => groupAutomatoOperations(reportEvents ?? []), [reportEvents]);
  const reportOperations = useMemo(() => {
    const base = suppliedReportOperations ?? reportGroupedOperations;
    const ids = new Set(base.map((operation) => operation.id));
    const observations = [...reportGroupedOperations, ...groupedOperations].filter((operation) => {
      if (!isConditionObservation(operation) || ids.has(operation.id)) return false;
      ids.add(operation.id);
      return true;
    });
    return sortOperationsNewestFirst([...base, ...observations]);
  }, [suppliedReportOperations, reportGroupedOperations, groupedOperations]);
  const openReport = () => {
    setReportOpen(true);
    onOpenReport?.();
  };

  const empty = operations.length === 0 && scoreboard.operations === 0;
  const resultPositive = scoreboard.result > 0;
  const resultNegative = scoreboard.result < 0;
  const resultCard = { label: 'Resultado', value: formatSignedBRL(scoreboard.result), tone: resultPositive ? 'text-success' : resultNegative ? 'text-destructive' : 'text-foreground' };
  const summary = [
    { label: 'Operações', value: String(scoreboard.operations) },
    { label: 'Greens', value: String(scoreboard.wins), tone: 'text-success' },
    { label: 'Perdas e empates', value: String(Math.max(0, scoreboard.operations - scoreboard.wins)) },
    { label: 'Taxa de acerto', value: `${scoreboard.hitRate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` },
  ];

  return <div className="min-w-0 max-w-full space-y-10">
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="font-display text-xl font-semibold tracking-tight">Resumo de hoje</h2><p className={cn('mt-1 flex items-center gap-2 text-sm', robotStatus.error ? 'text-destructive' : 'text-muted-foreground')}>{robotStatus.error ? <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> : <Radio className={cn('h-3.5 w-3.5 shrink-0', running && 'text-primary')} />}{robotStatus.text}</p></div>
        <Button type="button" variant="secondary" size="sm" onClick={openReport}><FileText />Relatório por período</Button>
      </div>
      <div className={cn('grid gap-3', summaryAside && 'xl:grid-cols-[minmax(0,1fr)_340px]')}>
        {empty ? <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] bg-surface px-6 py-10 text-center"><Clock3 className="h-5 w-5 text-muted-foreground" /><p className="mt-3 text-sm font-medium">Sem operações neste período.</p><p className="mt-1 text-xs text-muted-foreground">As operações realizadas aparecerão aqui.</p></div>
          : <div className="min-w-0 space-y-3">
            <div className={cn('min-w-0 rounded-[var(--radius-card)] border px-5 py-5', resultPositive ? 'border-success/30 bg-success/10' : resultNegative ? 'border-destructive/30 bg-destructive/10' : 'border-transparent bg-surface')}>
              <p className="text-xs text-muted-foreground">{resultCard.label}</p>
              <p className={cn('mt-1 break-all font-display text-3xl font-bold leading-tight tabular-nums tracking-tight sm:text-4xl', resultCard.tone)}>{resultCard.value}</p>
            </div>
            <div className="grid grid-cols-2 content-start gap-3 sm:grid-cols-4">{summary.map((item) => <div key={item.label} className="min-w-0 rounded-[var(--radius-card)] bg-surface px-4 py-4"><p className="truncate text-xs text-muted-foreground">{item.label}</p><p className={cn('mt-1 truncate font-display text-2xl font-semibold tabular-nums tracking-tight', item.tone)} title={item.value}>{item.value}</p></div>)}</div>
          </div>}
        {summaryAside}
      </div>
    </section>

    <section>
      <div className="mb-4"><h2 className="font-display text-xl font-semibold tracking-tight">{tutorial || demo ? 'Operações simuladas' : 'Operações'}</h2><p className="mt-1 text-sm text-muted-foreground">Mais recentes primeiro, pelo horário da última atualização · mostrando {displayedItems.length} de {historyItems.length} {demo ? 'operações' : 'blocos'}.</p><p className="mt-1 text-xs text-muted-foreground">{demo ? filter === 'condition' ? 'Auditoria sem movimentação de saldo: cada estratégia conta seus próprios resultados observados. Um loss conta ao terminar a entrada e seus gales de um ciclo, mesmo que existam outros ciclos. Resultados do mesmo giro ficam agrupados; abra o bloco para ver a contagem e as etapas.' : 'Somente entradas efetivamente simuladas na banca. Para conferir os losses que liberaram uma entrada, escolha “Simulações da condição (sem saldo)”. Essas observações não alteram a banca nem os totais. O reinício da banca limita o histórico de operações às entradas posteriores ao reinício.' : '“Somente operações” exibe as apostas. Nos outros filtros, análises do mesmo giro ficam reunidas em um único bloco recolhido, separado das apostas. Para consultar outro dia, abra o relatório por período.'}</p></div>
      {conditions.loading && <p role="status" className="mb-3 text-xs text-muted-foreground">Atualizando simulações da condição…</p>}
      {conditions.error && <div role="alert" className="mb-3 text-sm text-destructive">Não foi possível carregar todas as simulações. O histórico pode estar incompleto. <Button variant="ghost" size="sm" onClick={conditions.reload}>Tentar novamente</Button></div>}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex min-w-0 max-w-full gap-2 overflow-x-auto px-1 pb-1">{filters.map((item) => <button key={item.id} type="button" onClick={() => { setFilter(item.id); setVisibleLimit(6); }} className={cn('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors', filter === item.id ? 'bg-primary/15 text-primary' : 'bg-surface text-muted-foreground hover:text-foreground')}>{item.label}</button>)}</div>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 sm:w-56"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar por estratégia ou mesa" value={search} onChange={(event) => { setSearch(event.target.value); setVisibleLimit(6); }} placeholder="Buscar por estratégia ou mesa" className="rounded-xl border-transparent bg-surface pl-9" /></div>
          <Select value={strategy} onValueChange={(value) => { setStrategy(value); setVisibleLimit(6); }}><SelectTrigger className="w-full rounded-xl border-transparent bg-surface sm:w-52" aria-label="Filtrar por estratégia"><SelectValue placeholder="Todas as estratégias" /></SelectTrigger><SelectContent><SelectItem value="all">Todas as estratégias</SelectItem>{strategies.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select>
        </div>
      </div>
      {visible.length === 0 ? <div className="flex flex-col items-center rounded-[var(--radius-card)] bg-surface px-6 py-12 text-center"><Clock3 className="h-5 w-5 text-muted-foreground" /><p className="mt-3 text-sm font-medium">{operations.length ? 'Nenhuma operação neste filtro.' : 'Sem operações neste período.'}</p><p className="mt-1 text-xs text-muted-foreground">{operations.length ? 'Tente outro status, estratégia ou busca.' : emptyMessage}</p></div>
        : <div className="grid min-w-0 gap-3 lg:grid-cols-2">{displayedItems.flatMap((item, index) => {
          const card = item.kind === 'observations' ? <ConditionObservationGroup key={item.id} operations={item.operations} /> : <OperationCard key={item.id} operation={item.operation} tutorial={tutorial} demo={demo} />;
          const at = item.kind === 'observations' ? item.operations[0] && operationUpdatedAt(item.operations[0]) : operationUpdatedAt(item.operation);
          const prev = index > 0 ? displayedItems[index - 1] : null;
          const prevAt = prev ? (prev.kind === 'observations' ? prev.operations[0] && operationUpdatedAt(prev.operations[0]) : operationUpdatedAt(prev.operation)) : null;
          const markers = resetsBetween(simResets, at, prevAt).map((reset) => <SimResetMarker key={`reset-${reset.reset_at}`} reset={reset} />);
          return [...markers, card];
        })}</div>}
      {remainingCount > 0 && <div className="mt-4 flex flex-wrap gap-2"><Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={() => setVisibleLimit((current) => current + 6)}>Ver mais {Math.min(6, remainingCount)} {demo ? 'operações' : 'blocos'}<ChevronDown /></Button><Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setVisibleLimit(historyItems.length)}>{demo ? 'Mostrar todas as operações' : 'Mostrar todos os blocos'} ({historyItems.length})</Button></div>}
      {visibleLimit > 6 && <Button type="button" variant="ghost" className="mt-2 w-full sm:w-auto" onClick={() => setVisibleLimit(6)}>Mostrar só os mais recentes</Button>}
    </section>
     <OperationsReport open={reportOpen} onOpenChange={setReportOpen} operations={reportOperations} loading={reportLoading} tutorial={tutorial} demo={demo} />
  </div>;
}
type SimReset = { reset_at: string; previous_balance: number | null; start_balance: number };
/** Reinícios da banca do Real Simulado (só existem para a conta autorizada; RLS = dono). */
function useSimulatedBankResets(enabled: boolean) {
  const [rows, setRows] = useState<SimReset[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    supabase.from('iautobet_simulated_real_resets').select('reset_at,previous_balance,start_balance').order('reset_at', { ascending: false }).limit(50)
      .then(({ data }) => { if (alive && data) setRows(data.map((r) => ({ reset_at: r.reset_at, previous_balance: r.previous_balance == null ? null : Number(r.previous_balance), start_balance: Number(r.start_balance) }))); });
    return () => { alive = false; };
  }, [enabled]);
  return rows;
}
/** Reinícios entre esta operação (mais antiga) e a anterior na lista (mais nova). */
export function resetsBetween(resets: SimReset[], itemAt: string | null | undefined, newerAt: string | null | undefined) {
  if (!itemAt) return [];
  const t = new Date(itemAt).getTime();
  const upper = newerAt ? new Date(newerAt).getTime() : Infinity;
  return resets.filter((r) => { const x = new Date(r.reset_at).getTime(); return x > t && x <= upper; });
}
function SimResetMarker({ reset }: { reset: SimReset }) {
  return <div className="col-span-full flex items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-primary/40 px-4 py-3 text-xs text-muted-foreground">
    <Radio className="h-3.5 w-3.5 shrink-0 text-primary" />
    <span>Banca reiniciada às {format(new Date(reset.reset_at), 'HH:mm', { locale: ptBR })}{reset.previous_balance != null ? ` · de ${formatBRL(reset.previous_balance)}` : ''} para {formatBRL(reset.start_balance)}. Os saldos acima partem deste novo valor.</span>
  </div>;
}
