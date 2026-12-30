import { Pencil, ArrowRight, BrainCircuit, Clock3, Eye, Power, Radio, Trophy, WalletCards } from 'lucide-react';
import { AutoRoletaShowcase, AutoRoletaShowcaseContent } from '@/components/roleta/AutoRoletaShowcase';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { AutoMode, AutoStrategy } from '@/hooks/useAutoStrategies';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { allHitResults, lastHitResult, reviewReasonText, type AutomatoOperation } from '@/lib/automatoOperations';
import { RouletteNumber } from '@/components/roleta/RouletteNumber';
import type { UiState } from '@/lib/autoRoletaUiState';
import { StateNotice } from '@/components/roleta/AutoRoletaStatus';
import { DashboardCard, DetailList, DistributionBar, EmptyState, FinancialValue, MetricRow, ModeBadge, SectionHeader, Sparkline, StatusBadge, type DashTone } from '@/components/roleta/dashboard/OperaiDashboard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatBRL, formatSignedBRL } from '@/lib/automatoFormat';
import { cn } from '@/lib/utils';
import { AutoRoletaFirstUse } from '@/components/roleta/AutoRoletaFirstUse';
import type { AutoRoletaBotSession } from '@/lib/autoRoletaBotSession';
import { botSessionLimits } from '@/lib/autoRoletaBotSession';
import type { OpportunityPoint, OpportunityState, OpportunityWindow } from '@/lib/autoRoletaOpportunity';
import { AutoRoletaOpportunitySummary } from '@/components/roleta/AutoRoletaOpportunity';

type TimeEntryRow = { id: string; strategy_id: string; entry_time: string; repeat_daily: boolean; enabled: boolean; run_date: string | null; last_run_date: string | null; table_name: string | null; bet_items: unknown };
const BRT_OFFSET_MS = 3 * 3600_000;
const brtToday = (now: number) => new Date(now - BRT_OFFSET_MS).toISOString().slice(0, 10);
const addDay = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86400_000).toISOString().slice(0, 10);
function nextRun(e: TimeEntryRow, now: number): number | null {
  const time = e.entry_time.slice(0, 8);
  const at = (d: string) => Date.parse(`${d}T${time}-03:00`);
  const today = brtToday(now);
  if (e.run_date) return e.last_run_date === e.run_date || at(e.run_date) < now - 7000 ? null : at(e.run_date);
  if (e.last_run_date !== today && at(today) >= now - 7000) return at(today);
  return e.repeat_daily ? at(addDay(today)) : null;
}
const betLabelOf = (items: unknown) => Array.isArray(items) ? items.map((i) => (i && typeof i === 'object' && typeof (i as { label?: unknown }).label === 'string' ? (i as { label: string }).label : '')).filter(Boolean).join(' + ') : '';

const resultLabel = (status: AutomatoOperation['status'], review = false) => review ? 'Revisão necessária' : status === 'won' ? 'Ganhou' : status === 'drawn' ? 'Empate' : status === 'lost' ? 'Perdeu' : status === 'canceled' ? 'Cancelada' : status === 'blocked' ? 'Bloqueada' : status === 'incomplete' ? 'Interrompida' : status === 'pending' ? 'Confirmando' : 'Em andamento';

function OperationSummary({ operation, dominant = false }: { operation: AutomatoOperation; dominant?: boolean }) {
  const active = ['running', 'pending'].includes(operation.status);
  const unmapped = operation.events.some((event) => event.meta?.reason === 'real_table_unmapped' || event.message.toLowerCase().includes('mesa sem integração real'));
  return <article className={cn('rounded-[var(--radius-card)] bg-surface p-5', dominant && 'p-5 sm:p-6')}>
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium', operation.status === 'won' ? 'bg-success/10 text-success' : operation.status === 'lost' || operation.status === 'blocked' ? 'bg-destructive/10 text-destructive' : active ? 'bg-warning/10 text-warning' : 'bg-muted/40 text-muted-foreground')}>{resultLabel(operation.status, operation.review)}</span><p className={cn('mt-3 truncate font-semibold', dominant && 'text-lg')}>{operation.strategyName}</p><p className="mt-1 truncate text-sm text-muted-foreground">{operation.tableName}</p></div>{!active && !['canceled', 'blocked'].includes(operation.status) && <p className={cn('font-display text-lg font-semibold tabular-nums', operation.profit > 0 ? 'text-success' : operation.profit < 0 ? 'text-destructive' : 'text-muted-foreground')}>{formatSignedBRL(operation.profit)}</p>}</div>
    <p className="mt-4 text-sm">{unmapped ? 'Mesa sem integração Real. Nenhuma entrada foi enviada.' : operation.review ? reviewReasonText(operation.reviewReason) : active ? operation.events.at(-1)?.kind === 'confirmada' ? 'Entrada aceita — aguardando resultado.' : operation.status === 'pending' ? 'Aguardando Confirmação da Estratégia; preparando entrada' : `Aguardando o resultado da ${Math.max(1, operation.attempts.length)}ª tentativa.` : operation.betLabel || 'Operação concluída'}</p>
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{new Date(operation.startedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>{operation.balance != null && !active && operation.status !== 'blocked' && operation.status !== 'canceled' && <span>Saldo após: {formatBRL(operation.balance)}</span>}</div>
  </article>;
}

export function AutoRoletaOverview({ variant = 'default', realConnectionSlot, mode, botEnabled, botState, connectionState, lastSeenAt, balanceConfirmedAt, generatorState, readyCount, tableCount, openOperation, recentOperations, balance, initialBalance, botSession, stopWin, stopLoss, periodResult, periodLabel, onPrimaryAction, primaryLabel, primaryDisabled = false, onOpenOperations, onOpenManagement, onOpenStrategies, analysisStrategies, chart, opportunityState, opportunityWindows, opportunityPoints, opportunityTakeProfit = 0, tutorialHistory = false, chartTutorialHistory = false, onEditDemoBalance, demo = false }: {
  /** 'light' troca o painel completo pelo cartão simplificado (acesso /light), reaproveitando o mesmo visual da Vitrine ao Vivo. */
  variant?: 'default' | 'light';
  /** Lead do funil: apresenta o modo como "Demo" (motor Real Simulado por baixo). */
  demo?: boolean;
  /** Modo Real no /light: o card "Conta Real" (AutoRoletaRealConnection, variant light), já vem pronto para encaixar logo abaixo do card de resultado. */
  realConnectionSlot?: ReactNode;
  onEditDemoBalance?: (value: number) => Promise<boolean>;
  mode: AutoMode;
  botEnabled: boolean;
  botState: UiState;
  connectionState?: UiState;
  lastSeenAt?: string | null;
  balanceConfirmedAt?: string | null;
  generatorState: UiState;
  readyCount: number;
  tableCount: number;
  openOperation?: AutomatoOperation | null;
  recentOperations: AutomatoOperation[];
  balance: number | null;
  initialBalance: number | null;
  botSession?: AutoRoletaBotSession | null;
  stopWin?: number;
  stopLoss?: number;
  periodResult: number;
  periodLabel: string;
  onPrimaryAction: () => void;
  primaryLabel: string;
  primaryDisabled?: boolean;
  onOpenOperations: () => void;
  onOpenManagement?: () => void;
  onOpenStrategies?: () => void;
  analysisStrategies?: AutoStrategy[];
  chart?: React.ReactNode;
  opportunityState?: OpportunityState | null;
  opportunityWindows?: OpportunityWindow[];
  opportunityPoints?: OpportunityPoint[];
  opportunityTakeProfit?: number;
   tutorialHistory?: boolean;
  chartTutorialHistory?: boolean;
}) {
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  // Vitrine ao vivo: liberada só para esta conta por enquanto.
  const [showcaseAllowed, setShowcaseAllowed] = useState(false);
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setShowcaseAllowed((data.user?.email ?? '').trim().toLowerCase() === 'datacompy71@gmail.com');
    });
    return () => { active = false; };
  }, []);
  const analyzing = (analysisStrategies ?? []).filter((strategy) => strategy.active && strategy.ready && strategy.lifecycle === 'active');
  const sessionLimits = botSessionLimits(botSession ?? null, stopWin ?? 0, stopLoss ?? 0, mode === 'real' ? balance : null);
  const completedResults = recentOperations.filter((operation) => operation.status === 'won' || operation.status === 'lost').slice(0, 3);
  // Only refusals from the latest session (on or already stopped) raise the warning; older sessions never do.
  const sessionStartMs = botSession?.startedAt ? Date.parse(botSession.startedAt) : NaN;
  const inCurrentSession = (at: string) => Number.isFinite(sessionStartMs) && Date.parse(at) >= sessionStartMs;
  const latestInsufficientBalance = recentOperations
    .flatMap((operation) => operation.events)
    .filter((event) => event.kind === 'cancelada' && event.meta?.reason === 'insufficient_balance' && inCurrentSession(event.created_at))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  const requiredStake = Number(latestInsufficientBalance?.stake ?? latestInsufficientBalance?.meta?.required_stake);
  const availableAtRefusal = Number(latestInsufficientBalance?.balance ?? latestInsufficientBalance?.meta?.confirmed_balance);
  const currentAvailable = balance ?? (Number.isFinite(availableAtRefusal) ? availableAtRefusal : null);
  const insufficientBalance = Number.isFinite(requiredStake) && requiredStake > 0
    && currentAvailable != null && currentAvailable + 0.000001 < requiredStake;
  const safetyStopped = botState.id === 'safety-stop-insufficient-balance' || botState.id === 'safety-stop-error' || insufficientBalance;
  const latestSafetyEvent = recentOperations.flatMap((operation) => operation.events)
    .filter((event) => event.kind === 'cancelada' && event.meta?.safety_stop === true && inCurrentSession(event.created_at))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  const providerLimit = latestSafetyEvent?.meta?.reason === 'provider_chip_limit' && botState.id === 'safety-stop-error';
  const rejectedChip = Number(latestSafetyEvent?.meta?.rejected_chip_value);
  const safetyState: UiState = safetyStopped
    ? {
        id: 'safety-stop-insufficient-balance',
        label: 'Sistema desativado por segurança',
        detail: providerLimit
          ? `A 1win devolveu “chipValue acima do teto” para uma ficha de ${Number.isFinite(rejectedChip) && rejectedChip > 0 ? formatBRL(rejectedChip) : 'valor registrado no relatório'}, embora o limite informado da mesa seja R$ 250 mil por ficha. A causa da divergência ainda não foi confirmada. Esta tentativa não foi aceita; as perdas anteriores continuam no relatório.`
          : insufficientBalance
          ? `Saldo disponível: ${formatBRL(currentAvailable)}. A próxima tentativa precisa de ${formatBRL(requiredStake)}. Adicione saldo ou reduza o valor da ficha antes de ligar novamente.`
          : botState.detail,
        tone: botState.id === 'safety-stop-error' ? 'danger' : 'warning',
      }
    : botState;
  const panelState = safetyStopped ? { ...botState, id: 'off', label: 'Desligado', detail: 'Nenhuma nova operação será iniciada.', tone: 'neutral' as const } : botState;
  // Real: the session summary counts only operations started in the current session, like the result beside it.
  const finished = recentOperations.filter((operation) => ['won', 'lost', 'drawn'].includes(operation.status)
    && (mode !== 'real' || !Number.isFinite(sessionStartMs) || Date.parse(operation.startedAt) >= sessionStartMs));
  const wins = finished.filter((operation) => operation.status === 'won').length;
  const losses = finished.filter((operation) => operation.status === 'lost').length;
  const draws = finished.filter((operation) => operation.status === 'drawn').length;
  const decided = wins + losses;
  const hitRate = decided ? `${((wins / decided) * 100).toFixed(1).replace('.', ',')}%` : '—';
  // Último win liquidado (do feed): chave da operação + número que venceu. Alimenta o
  // destaque verde do card no momento do win — confiável em todos os modos, sem depender
  // da janela curta em que a operação fica aberta.
  const lastWonOp = [...finished].filter((operation) => operation.status === 'won')
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0] ?? null;
  const lastWin = lastWonOp ? { key: lastWonOp.id, number: lastHitResult(lastWonOp)?.number ?? null } : null;
  // Vitrine (transmissão): as 2 entradas finalizadas mais recentes, no lugar do gráfico.
  const showcaseEntries = recentOperations
    .filter((operation) => operation.status === 'won' || operation.status === 'lost')
    .slice(0, 2)
    .map((operation) => ({ id: operation.id, strategyName: operation.strategyName, profit: operation.profit, won: operation.status === 'won', numbers: allHitResults(operation).map((hit) => ({ number: hit.number, won: hit.won })) }));
  const resultUnavailable = mode === 'real' && balance == null;
  // Sessão encerrada por um limite (Stop Win/Loss): mantém o resultado atingido
  // visível até o bot ligar de novo, em vez de zerar. O modo preview
  // reposicionava a base no saldo atual (base == banca atual => resultado 0);
  // aqui usamos os dados da própria sessão encerrada (saldo final − inicial).
  const endedSession = botSession && !botSession.enabled && botSession.stopReason
    && botSession.startingBalance != null && botSession.stoppedBalance != null
    ? { base: botSession.startingBalance, result: Math.round((botSession.stoppedBalance - botSession.startingBalance) * 100) / 100 }
    : null;
  const baseBalance = endedSession ? endedSession.base : sessionLimits.base ?? initialBalance;
  // The card compares the current balance with the balance shown beside it,
  // so result and percentage must both use that same reference. This is also
  // what "Resultado da sessão" displays below: the real balance movement, not
  // the sum of logged executions, since a bet whose result never got confirmed
  // (connection dropped before the betResult frame arrived) leaves no execution
  // row even though the real balance may have moved — periodResult would then
  // under- or over-count versus what the person's own banca shows.
  const cardResult = endedSession ? endedSession.result : sessionLimits.base != null && balance != null ? Math.round((balance - sessionLimits.base) * 100) / 100 : periodResult;
  const resultTone: DashTone = resultUnavailable ? 'neutral' : cardResult > 0 ? 'success' : cardResult < 0 ? 'danger' : 'neutral';
  const percent = !resultUnavailable && baseBalance != null && baseBalance > 0 && cardResult !== 0 ? (cardResult / baseBalance) * 100 : null;
  const sparkPoints = [...finished].filter((operation) => operation.balance != null)
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt)).map((operation) => Number(operation.balance));
  const ranking = Object.values(finished.reduce<Record<string, { name: string; profit: number; count: number }>>((acc, operation) => {
    const entry = acc[operation.strategyName] ?? { name: operation.strategyName, profit: 0, count: 0 };
    entry.profit += operation.profit; entry.count += 1; acc[operation.strategyName] = entry; return acc;
  }, {})).sort((a, b) => b.profit - a.profit).slice(0, 3);
  const active = analysisStrategies ? analyzing.length : null;
  const aiCount = analysisStrategies ? analyzing.filter((strategy) => strategy.origin === 'automatic').length : null;
  const toneOf = (state: UiState): DashTone => state.tone;
  const timeListOnly = analyzing.length > 0 && analyzing.every((strategy) => strategy.origin !== 'automatic' && strategy.readingItems.length === 0);
  const timeListIds = timeListOnly ? analyzing.map((strategy) => strategy.id).sort().join(',') : '';
  const [timeEntries, setTimeEntries] = useState<TimeEntryRow[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!timeListIds) { setTimeEntries([]); return; }
    let alive = true;
    const load = () => supabase.from('iautobet_strategy_time_entries').select('id,strategy_id,entry_time,repeat_daily,enabled,run_date,last_run_date,table_name,bet_items').in('strategy_id', timeListIds.split(',')).eq('enabled', true)
      .then(({ data }) => { if (alive && Array.isArray(data)) setTimeEntries(data as TimeEntryRow[]); });
    load();
    const reload = window.setInterval(load, 30_000);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => { alive = false; window.clearInterval(reload); window.clearInterval(tick); };
  }, [timeListIds]);
  const upcoming = useMemo(() => timeEntries.map((entry) => ({ entry, at: nextRun(entry, nowMs) })).filter((x): x is { entry: TimeEntryRow; at: number } => x.at != null).sort((a, b) => a.at - b.at), [timeEntries, nowMs]);
  const strategyById = new Map(analyzing.map((strategy) => [strategy.id, strategy]));
  const fmtTime = (ms: number) => new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const fmtDay = (ms: number) => brtToday(ms) === brtToday(nowMs) ? 'hoje' : brtToday(ms) === addDay(brtToday(nowMs)) ? 'amanhã' : new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
  const countdown = (ms: number) => { const s = Math.max(0, Math.round((ms - nowMs) / 1000)); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const sec = s % 60; return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min ${String(sec).padStart(2, '0')}s`; };
  const showTimeList = timeListOnly && botEnabled && !openOperation && panelState.id === 'waiting-pattern';
  const [editOpen, setEditOpen] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [recentView, setRecentView] = useState<'numbers' | 'profit'>('numbers');
  const editAmount = Number(editValue.replace(',', '.'));
  const editValid = Number.isFinite(editAmount) && editAmount > 0;
  const opActive = openOperation && ['running', 'pending'].includes(openOperation.status);
  const nextAction = !openOperation ? null : openOperation.events.at(-1)?.kind === 'confirmada' ? 'Aguardando resultado' : openOperation.status === 'pending' ? 'Aguardando confirmação' : `${Math.max(1, openOperation.attempts.length)}ª tentativa em andamento`;

  if (variant === 'light') {
    const relativeTime = (iso: string) => {
      const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
      if (mins < 1) return 'agora';
      if (mins < 60) return `há ${mins} min`;
      const hours = Math.round(mins / 60);
      return hours < 24 ? `há ${hours}h` : `há ${Math.round(hours / 24)}d`;
    };
    const feedItems = recentOperations.filter((operation) => operation.status === 'won' || operation.status === 'lost').slice(0, 5);
    return <div className="-mx-4 -my-5 min-h-full lg:-mx-6" style={{ background: '#05070a' }}>
      {(safetyStopped || botState.id === 'no-active-strategies' || botState.id === 'no-monitored-tables') && <div className="mx-auto max-w-[430px] px-5 pt-4"><StateNotice state={safetyStopped ? safetyState : botState} /></div>}
      <AutoRoletaShowcaseContent fullHeight={false} mode={mode} botEnabled={botEnabled} openOperation={openOperation} balance={balance} baseBalance={baseBalance} cardResult={cardResult} percent={percent} periodResult={periodResult} resultUnavailable={resultUnavailable} resultTone={resultTone} sparkPoints={sparkPoints} finishedCount={finished.length} wins={wins} losses={losses} hitRate={hitRate} stopWin={stopWin} stopReason={botSession?.stopReason ?? null} lastWin={lastWin} recentEntries={showcaseEntries} />
      <div className="mx-auto max-w-[430px] px-5 pb-8" style={{ color: '#eef3f0' }}>
        {mode === 'demo' && botSession?.stopReason === 'stop_win' && <div className="mb-4 overflow-hidden rounded-2xl border" style={{ borderColor: 'rgba(0,230,118,0.35)', background: 'linear-gradient(135deg, rgba(0,230,118,0.14), rgba(0,230,118,0.04))' }}>
          <div className="p-4">
            <div className="flex items-center gap-2">
              <span className="text-lg" aria-hidden>🎯</span>
              <span style={{ color: '#00e676' }} className="text-sm font-bold">Meta batida no teste!</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: '#cfe8da' }}>
              O robô fechou a sessão em <strong style={{ color: '#00e676' }}>{formatSignedBRL(stopWin ?? 0)}</strong> de lucro operando sozinho. Veja agora cada entrada, os acertos e o resultado completo da sessão.
            </p>
            <button type="button" onClick={onOpenOperations}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors"
              style={{ background: '#00e676', color: '#05241a' }}>
              Ver minhas operações<ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-2.5 text-center text-xs" style={{ color: 'rgba(207,232,218,0.75)' }}>
              Quer de novo? É só ligar o sistema abaixo para um novo teste.
            </p>
          </div>
        </div>}
        {mode === 'demo' && <button type="button" disabled={primaryDisabled} onClick={onPrimaryAction}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60">
          <Power className="h-4 w-4" />{primaryLabel}
        </button>}
        <div className="mt-5 rounded-2xl border p-4" style={{ borderColor: 'rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.03)' }}>
          <div className="flex items-center justify-between gap-2">
            <span style={{ fontFamily: 'ui-monospace, monospace' }} className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Entradas recentes</span>
            <div className="flex items-center gap-2">
              {decided > 0 && <span style={{ fontFamily: 'ui-monospace, monospace', color: '#00e676' }} className="text-[10px] font-bold">{hitRate} de acerto</span>}
              <button type="button" onClick={() => setRecentView((v) => (v === 'numbers' ? 'profit' : 'numbers'))}
                className="rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground"
                style={{ borderColor: 'rgba(255,255,255,0.14)', fontFamily: 'ui-monospace, monospace' }}>
                {recentView === 'numbers' ? 'Ver R$' : 'Ver números'}
              </button>
            </div>
          </div>
          {feedItems.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Assim que o sistema operar, as entradas aparecem aqui.</p> : <div className="mt-3 flex flex-col gap-2.5">
            {feedItems.map((operation) => {
              const hits = allHitResults(operation);
              return <div key={operation.id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{operation.strategyName}</p><p className="text-xs text-muted-foreground">{relativeTime(operation.startedAt)}</p></div>
                {recentView === 'numbers' && hits.length > 0
                  ? <span className="flex shrink-0 items-center gap-1.5">
                      {[...hits].reverse().map((hit, index) => <RouletteNumber key={hits.length - 1 - index} n={hit.number} size={26} highlight={hit.won} />)}
                    </span>
                  : <span className={cn('shrink-0 text-sm font-bold tabular-nums', operation.profit > 0 ? 'text-success' : operation.profit < 0 ? 'text-destructive' : 'text-muted-foreground')}>{formatSignedBRL(operation.profit)}</span>}
              </div>;
            })}
          </div>}
        </div>
        {mode === 'real' && realConnectionSlot && <div className="mt-5">{realConnectionSlot}</div>}
      </div>
    </div>;
  }

  const editDialog = onEditDemoBalance ? <Dialog open={editOpen} onOpenChange={(o) => { if (!editBusy) setEditOpen(o); }}>
    <DialogContent className="roleta-theme border-border bg-background font-sans text-foreground sm:max-w-md">
      <DialogHeader><DialogTitle className="font-display text-xl">Editar saldo da banca Demo</DialogTitle><DialogDescription>O novo valor vira a banca inicial. O resultado é zerado e as operações Demo são pausadas.</DialogDescription></DialogHeader>
      <label className="block text-sm font-medium" htmlFor="demo-balance-edit">Novo saldo (R$)</label>
      <Input id="demo-balance-edit" type="number" inputMode="decimal" min={1} step={10} value={editValue} onChange={(e) => setEditValue(e.target.value)} className="h-12 text-lg tabular-nums" />
      <div className="flex justify-end gap-2"><Button variant="ghost" disabled={editBusy} onClick={() => setEditOpen(false)}>Cancelar</Button><Button disabled={!editValid || editBusy} onClick={async () => { setEditBusy(true); const ok = await onEditDemoBalance(Math.round(editAmount * 100) / 100); setEditBusy(false); if (ok) setEditOpen(false); }}>{editBusy ? 'Salvando...' : 'Salvar saldo'}</Button></div>
    </DialogContent>
  </Dialog> : null;

  return <>{editDialog}
    <AutoRoletaShowcase open={showcaseAllowed && showcaseOpen} onClose={() => setShowcaseOpen(false)} mode={mode} botEnabled={botEnabled} openOperation={openOperation} balance={balance} baseBalance={baseBalance} cardResult={cardResult} percent={percent} periodResult={periodResult} resultUnavailable={resultUnavailable} resultTone={resultTone} sparkPoints={sparkPoints} finishedCount={finished.length} wins={wins} losses={losses} hitRate={hitRate} stopWin={stopWin} stopReason={botSession?.stopReason ?? null} lastWin={lastWin} recentEntries={showcaseEntries} />
    <div className="-mx-4 -my-5 min-h-full bg-canvas px-4 py-6 sm:py-8 lg:-mx-6 lg:px-6">
    <div className="mx-auto max-w-6xl space-y-8 sm:space-y-10">
      {(safetyStopped || botState.id === 'no-active-strategies' || botState.id === 'no-monitored-tables') && <div className="space-y-3">
        {safetyStopped && <StateNotice state={safetyState} />}
        {(botState.id === 'no-active-strategies' || botState.id === 'no-monitored-tables') && <div className="flex flex-wrap items-center gap-3"><StateNotice state={botState} />{onOpenStrategies && <Button variant="outline" onClick={onOpenStrategies}><BrainCircuit className="h-4 w-4" />Conferir estratégias e mesas</Button>}</div>}
      </div>}

      {mode === 'demo' && readyCount === 0 && onOpenManagement && onOpenStrategies && <AutoRoletaFirstUse onManagement={onOpenManagement} onStrategies={onOpenStrategies} />}

      <section aria-labelledby="ov-geral">
        <SectionHeader title="Visão geral" description={(demo || mode === 'demo') ? 'Ambiente de demonstração' : 'Conta real · valores confirmados pela 1win'} />
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
          <DashboardCard title="Banca atual" badge={<ModeBadge mode={demo ? 'demo' : mode} />} action={mode === 'demo' && onEditDemoBalance ? <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => { setEditValue(String(balance ?? initialBalance ?? 1000)); setEditOpen(true); }}><Pencil className="h-4 w-4" />Editar saldo</Button> : undefined}>
            <FinancialValue size="xl" value={balance == null ? 'Aguardando' : formatBRL(balance)} />
            {balance == null && mode === 'real' && <p className="mt-2 text-sm text-muted-foreground">Saldo ainda não confirmado pela 1win.</p>}
            <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
              <div><p className="text-xs text-muted-foreground">{sessionLimits.base != null ? 'Banca ao ligar o sistema' : 'Banca inicial'}</p><p className="mt-1 text-base font-semibold tabular-nums">{baseBalance == null ? 'Não disponível' : formatBRL(baseBalance)}</p></div>
              {!resultUnavailable && cardResult !== 0 && <div className={cn('text-right', (cardResult > 0 ? 'success' : 'danger') === 'success' ? 'text-success' : 'text-destructive')}><p className="text-base font-semibold tabular-nums">{formatSignedBRL(cardResult)}</p>{percent != null && <p className="text-xs tabular-nums">{percent > 0 ? '+' : ''}{percent.toFixed(1).replace('.', ',')}%</p>}</div>}
            </div>
            {sessionLimits.base != null && <p className="mt-4 text-xs text-muted-foreground">{sessionLimits.winTarget != null ? `${sessionLimits.preview ? 'Próxima meta' : 'Meta'} ${formatBRL(sessionLimits.winTarget)}` : 'Sem Stop Win'} · {sessionLimits.lossFloor != null ? `${sessionLimits.preview ? 'próximo piso' : 'piso'} ${formatBRL(sessionLimits.lossFloor)}` : 'sem Stop Loss'}</p>}
          </DashboardCard>

          <DashboardCard title="Resultado da sessão" badge={<span className="text-xs text-muted-foreground">{periodLabel}</span>} action={showcaseAllowed ? <Button variant="ghost" size="sm" className="text-muted-foreground" title="Abrir vitrine ao vivo" onClick={() => setShowcaseOpen(true)}><Eye className="h-4 w-4" /></Button> : undefined}>
            <FinancialValue size="lg" tone={resultTone} value={resultUnavailable ? 'Aguardando' : formatSignedBRL(cardResult)} />
            {finished.length ? <>
              <Sparkline points={sparkPoints} tone={resultTone === 'danger' ? 'danger' : 'info'} className="mt-4" />
              <div className="mt-5"><MetricRow items={[{ label: 'Operações', value: String(finished.length) }, { label: 'Greens', value: String(wins), tone: 'success' }, { label: 'Losses', value: String(losses), tone: losses ? 'danger' : undefined }, { label: 'Taxa de acerto', value: hitRate }]} /></div>
            </> : <EmptyState className="mt-5" icon={WalletCards} title="Ainda não há operações nesta sessão." description="A evolução aparecerá aqui após as primeiras operações." />}
          </DashboardCard>

          <DashboardCard title="Operação atual" badge={<ModeBadge mode={demo ? 'demo' : mode} />} className={cn(panelState.id === 'stop-win-reached' && 'ring-1 ring-success/40')}>
            <div className="flex items-center gap-3">
              {panelState.id === 'stop-win-reached' ? <Trophy className="h-5 w-5 text-success motion-safe:animate-pulse" /> : <Radio className={cn('h-5 w-5', toneOf(panelState) === 'neutral' ? 'text-muted-foreground' : toneOf(panelState) === 'success' ? 'text-success' : toneOf(panelState) === 'warning' ? 'text-warning' : toneOf(panelState) === 'danger' ? 'text-destructive' : 'text-primary')} />}
              {showTimeList ? <Clock3 className="h-5 w-5 text-primary" /> : null}
              <StatusBadge tone={toneOf(panelState)} label={showTimeList ? 'Ativa com lista de horários' : panelState.label} className="text-lg font-semibold" />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{showTimeList ? 'A operação está ligada e entra somente nos horários da lista (horário de Brasília). Fora desses horários nenhuma aposta é feita.' : panelState.detail}</p>
            {showTimeList && <div className="mt-4 rounded-[var(--radius-card)] bg-surface p-4">
              {upcoming.length ? <>
                <div className="flex items-baseline justify-between gap-3"><p className="text-xs text-muted-foreground">Próxima entrada</p><p className="text-xs tabular-nums text-primary">em {countdown(upcoming[0].at)}</p></div>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{fmtTime(upcoming[0].at)} <span className="text-sm font-normal text-muted-foreground">{fmtDay(upcoming[0].at)}</span></p>
                <p className="mt-1 truncate text-sm text-muted-foreground">{[upcoming[0].entry.table_name, betLabelOf(upcoming[0].entry.bet_items) || 'Entrada principal da estratégia'].filter(Boolean).join(' · ')}</p>
                {upcoming.length > 1 && <ul className="mt-3 divide-y divide-surface-line border-t border-surface-line">{upcoming.slice(1, 6).map(({ entry, at }) => <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="shrink-0 tabular-nums font-medium">{fmtTime(at)} <span className="text-xs font-normal text-muted-foreground">{fmtDay(at)}</span></span>
                  <span className="min-w-0 truncate text-right text-xs text-muted-foreground">{[entry.table_name, betLabelOf(entry.bet_items)].filter(Boolean).join(' · ') || strategyById.get(entry.strategy_id)?.name}</span>
                </li>)}</ul>}
              </> : <p className="text-sm text-muted-foreground">Nenhum horário pendente. Todos os horários da lista já passaram ou estão desligados.</p>}
            </div>}
            <div className="mt-5">
              <DetailList items={[
                { label: 'Modo', value: (demo || mode === 'demo') ? 'Demo' : 'Real' },
                ...(showTimeList ? [{ label: 'Lista', value: analyzing.map((strategy) => strategy.name).join(', ') }, { label: 'Horários restantes', value: String(upcoming.length) }] : []),
                ...(openOperation ? [{ label: 'Estratégia atual', value: openOperation.strategyName }, { label: 'Mesa', value: openOperation.tableName }] : [{ label: 'Estratégias prontas', value: String(readyCount) }, { label: 'Mesas disponíveis', value: String(tableCount) }]),
                ...(opActive && nextAction ? [{ label: 'Próxima ação', value: nextAction }] : []),
                ...(openOperation && !opActive && !['canceled', 'blocked'].includes(openOperation.status) ? [{ label: 'Resultado', value: <span className={openOperation.profit > 0 ? 'text-success' : openOperation.profit < 0 ? 'text-destructive' : ''}>{formatSignedBRL(openOperation.profit)}</span> }] : []),
              ]} />
            </div>
            <div className="mt-auto flex flex-col gap-2 pt-6 sm:flex-row">
              {mode === 'demo' && <Button className="h-11 flex-1 font-semibold" variant={botEnabled ? 'outline' : 'default'} disabled={primaryDisabled} onClick={onPrimaryAction}><Power className="h-4 w-4" />{primaryLabel}</Button>}
              <Button variant={mode === 'demo' ? 'ghost' : 'outline'} className="h-11 flex-1" onClick={onOpenOperations}>Ver operações<ArrowRight /></Button>
            </div>
          </DashboardCard>

          <DashboardCard title="Estratégias">
            <FinancialValue size="lg" value={`${readyCount} ${readyCount === 1 ? 'disponível' : 'disponíveis'}`} />
            <div className="mt-5">
              <DetailList items={[
                ...(active != null ? [{ label: 'Em análise agora', value: String(active) }] : []),
                ...(aiCount != null ? [{ label: 'Geradas pela IA', value: String(aiCount) }] : []),
                { label: 'Gerador IA', value: <StatusBadge tone={toneOf(generatorState)} label={generatorState.label} className="justify-end" /> },
                ...(connectionState ? [{ label: 'Conexão', value: <StatusBadge tone={toneOf(connectionState)} label={connectionState.label} className="justify-end" /> }] : []),
              ]} />
            </div>
            {(analysisStrategies || onOpenStrategies) && <div className="mt-auto pt-6"><Button variant="outline" className="h-11 w-full" onClick={analysisStrategies ? () => setAnalysisOpen(true) : onOpenStrategies}><BrainCircuit className="h-4 w-4" />Ver estratégias</Button></div>}
          </DashboardCard>
        </div>
      </section>

      {opportunityState && <AutoRoletaOpportunitySummary state={opportunityState} windows={opportunityWindows ?? []} points={opportunityPoints} mode={mode} takeProfit={opportunityTakeProfit} />}

      {chart && <section aria-label="Desempenho">
        <SectionHeader title="Desempenho" />
        <DashboardCard title={chartTutorialHistory ? 'Evolução simulada da banca' : 'Resultado das operações'}>
          <div className="operai-chart">{chart}</div>
          {finished.length > 0 && <div className="mt-6 border-t border-surface-line pt-6"><MetricRow items={[{ label: 'Resultado', value: resultUnavailable ? '—' : formatSignedBRL(cardResult), tone: resultTone === 'neutral' ? undefined : resultTone }, { label: 'Operações', value: String(finished.length) }, { label: 'Greens · Losses', value: `${wins} · ${losses}` }, { label: 'Taxa de acerto', value: hitRate }]} /></div>}
        </DashboardCard>
      </section>}

      <section aria-label="Análise">
        <SectionHeader title="Análise" description={tutorialHistory ? 'Histórico simulado' : undefined} />
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
          <DashboardCard title="Melhores estratégias" action={<Button variant="ghost" size="sm" onClick={onOpenOperations}>Ver todas<ArrowRight /></Button>}>
            {ranking.length ? <ol className="divide-y divide-surface-line">{ranking.map((item, index) => <li key={item.name} className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <span className="flex min-w-0 items-center gap-3"><span className="w-5 text-sm text-muted-foreground tabular-nums">{index + 1}.</span><span className="min-w-0"><span className="block truncate text-sm font-medium">{item.name}</span><span className="text-xs text-muted-foreground">{item.count} {item.count === 1 ? 'operação' : 'operações'}</span></span></span>
              <span className={cn('shrink-0 text-sm font-semibold tabular-nums', item.profit > 0 ? 'text-success' : item.profit < 0 ? 'text-destructive' : 'text-muted-foreground')}>{formatSignedBRL(item.profit)}</span>
            </li>)}</ol> : <EmptyState icon={BrainCircuit} title="Os resultados aparecerão aqui conforme as estratégias forem utilizadas." description="Use uma estratégia para começar a gerar dados." />}
          </DashboardCard>
          <DashboardCard title="Distribuição das operações" action={<Button variant="ghost" size="sm" onClick={onOpenOperations}>Ver relatório<ArrowRight /></Button>}>
            {finished.length ? <DistributionBar segments={[{ label: 'Greens', value: wins, tone: 'success' }, { label: 'Losses', value: losses, tone: 'danger' }, ...(draws ? [{ label: 'Empates', value: draws, tone: 'neutral' as const }] : [])]} /> : <EmptyState icon={WalletCards} title="Nenhum ganho ou perda finalizado neste modo." description="A distribuição aparecerá após as primeiras operações." />}
          </DashboardCard>
        </div>
      </section>

      {completedResults.length > 0 && <section aria-label="Últimas operações">
        <SectionHeader title="Últimas operações" action={<Button variant="ghost" size="sm" onClick={onOpenOperations}>Ver todas<ArrowRight /></Button>} />
        <div className="grid gap-4 xl:grid-cols-3">{completedResults.map((operation) => <OperationSummary key={operation.id} operation={operation} />)}</div>
      </section>}
    </div>

    {analysisStrategies && <Dialog open={analysisOpen} onOpenChange={setAnalysisOpen}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg"><DialogHeader><DialogTitle>Estratégias em análise</DialogTitle><DialogDescription>Estratégias ativas acompanhando as mesas agora.</DialogDescription></DialogHeader>{analyzing.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma estratégia ativa em análise no momento.</p> : <ul className="space-y-2">{analyzing.map((strategy) => <li key={strategy.id} className="rounded-xl bg-muted/40 p-3"><div className="flex items-center justify-between gap-2"><p className="font-semibold">{strategy.name}</p><span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{strategy.origin === 'automatic' ? 'Automática' : 'Manual'}</span></div>{strategy.publicDescription && <p className="mt-1 text-xs text-muted-foreground">{strategy.publicDescription}</p>}{strategy.tableNames.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Mesas: {strategy.tableNames.join(', ')}</p>}</li>)}</ul>}</DialogContent></Dialog>}
  </div></>;
}