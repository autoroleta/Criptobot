import { useEffect, useMemo, useRef, useState } from 'react';
import { Area, Brush, CartesianGrid, ComposedChart, ReferenceDot, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, BarChart3, ChevronDown, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import type { AutomatoOperation } from '@/lib/automatoOperations';
import { formatBRL, formatSignedBRL } from '@/lib/automatoFormat';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

const chartConfig = { balance: { label: 'Saldo', color: 'hsl(var(--primary))' } } satisfies ChartConfig;

export type BalancePoint = {
  index: number;
  label: string;
  balance: number;
  profit: number;
  status: AutomatoOperation['status'] | 'start';
  time?: string;
  stopWin?: boolean;
  stopLoss?: boolean;
};

export function buildBalanceCurve(operations: AutomatoOperation[], initialBalance: number, stopWinIds: ReadonlySet<string> = new Set(), stopLossIds: ReadonlySet<string> = new Set(), sessionStart = false): BalancePoint[] {
  const finished = operations
    .filter((operation) => ['won', 'drawn', 'lost', 'incomplete'].includes(operation.status) && operation.balance != null)
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());
  const start = sessionStart ? initialBalance : finished[0]?.balanceBefore ?? initialBalance;
  return [
    { index: 0, label: 'Início', balance: Number(start), profit: 0, status: 'start' },
    ...finished.map((operation, index) => ({
      index: index + 1,
      label: `Operação ${index + 1}`,
      balance: Number(operation.balance),
      profit: Number(operation.profit),
      status: operation.status,
      stopWin: stopWinIds.has(operation.id),
      stopLoss: stopLossIds.has(operation.id),
      time: new Date(operation.endedAt ?? operation.startedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
    })),
  ];
}

function BalanceChartDot({ cx, cy, payload: point, active = false }: { cx?: number; cy?: number; payload?: BalancePoint; active?: boolean }) {
  if (!point) return <g />;
  const isStop = point.stopWin || point.stopLoss;
  const color = point.stopWin ? 'success' : point.stopLoss ? 'warning' : point.status === 'won' ? 'success' : point.status === 'lost' ? 'destructive' : 'primary';
  const glow = point.stopWin || (!point.stopLoss && point.status === 'won') ? 'balance-stop-glow' : point.stopLoss ? 'balance-stop-loss-glow' : point.status === 'lost' ? 'balance-negative-glow' : 'balance-positive-glow';
  return <circle cx={cx} cy={cy} r={isStop ? 7 : active ? 6 : 3} fill={`hsl(var(--${color}))`} stroke="hsl(var(--background))" strokeWidth={isStop || active ? 2 : 1.5} filter={`url(#${glow})`} aria-label={point.stopWin ? 'Stop Win' : point.stopLoss ? 'Stop Loss' : point.status === 'won' ? 'Win' : undefined} />;
}

type DateRange = 'today' | '7d' | '30d' | 'all';
export type ChartSession = { id: string; started_at: string; ended_at: string | null; starting_balance: number | null };

export function operationsForChartSession(operations: AutomatoOperation[], session: ChartSession | undefined): AutomatoOperation[] {
  if (!session) return [];
  const start = Date.parse(session.started_at);
  const end = session.ended_at ? Date.parse(session.ended_at) : Infinity;
  return operations.filter((operation) => {
    const started = Date.parse(operation.startedAt);
    const ended = Date.parse(operation.endedAt ?? operation.startedAt);
    return started >= start && started <= end && ended <= end;
  });
}

const DATE_FILTERS: { value: DateRange; label: string }[] = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'all', label: 'Tudo' },
];

function inDateRange(operation: AutomatoOperation, range: DateRange) {
  if (range === 'all') return true;
  const date = new Date(operation.endedAt ?? operation.startedAt);
  const now = new Date();
  if (range === 'today') return date.toDateString() === now.toDateString();
  const days = range === '7d' ? 7 : 30;
  return date.getTime() >= now.getTime() - days * 86_400_000;
}

export function AutomatoBalanceChart({ operations, initialBalance, operationLimit, onOperationLimitChange, initialLabel = 'Saldo inicial', mode, userId, tutorialSessions, preloaded, variant = 'default' }: {
  operations: AutomatoOperation[];
  initialBalance: number;
  operationLimit: number;
  onOperationLimitChange: (limit: number) => void;
  initialLabel?: string;
  mode: 'real' | 'demo';
  userId: string | null;
  tutorialSessions?: ChartSession[];
  /** Admin view: data preloaded server-side for another user; skips own-user queries. */
  preloaded?: { sessions: ChartSession[]; stopWinIds: ReadonlySet<string>; stopLossIds: ReadonlySet<string> };
  /** Purely visual. 'premium' is the dark/accent prova-social look used in the admin client dialog; data/behavior are identical either way. */
  variant?: 'default' | 'premium';
}) {
  const premium = variant === 'premium';
  const premiumChartConfig = { balance: { label: 'Saldo', color: 'hsl(var(--accent))' } } satisfies ChartConfig;
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [sessions, setSessions] = useState<ChartSession[]>([]);
  // Regra: o gráfico sempre ABRE mostrando só a ÚLTIMA sessão (a mais recente),
  // para analisar apenas a sessão atual (da ativação até o stop). Define só a
  // seleção inicial — depois o usuário pode trocar/limpar à vontade.
  const didInitSession = useRef(false);
  useEffect(() => {
    let active = true;
    didInitSession.current = false;
    setSessions([]);
    setSelectedSessionIds([]);
    const applyDefault = (list: ChartSession[]) => {
      if (didInitSession.current || list.length === 0) return;
      const newest = [...list].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))[0];
      setSelectedSessionIds([newest.id]);
      didInitSession.current = true;
    };
    if (tutorialSessions) { setSessions(tutorialSessions); applyDefault(tutorialSessions); return () => { active = false; }; }
    if (preloaded) { setSessions(preloaded.sessions); applyDefault(preloaded.sessions); return () => { active = false; }; }
    if (!userId) return () => { active = false; };
    const load = async () => {
      const { data, error } = await supabase.from('iautobet_chart_sessions')
        .select('id, started_at, ended_at, starting_balance')
        .eq('user_id', userId).eq('mode', mode).order('started_at', { ascending: false }).limit(100);
      if (active && !error) {
        const mapped = (data ?? []).map((row) => ({ ...row, starting_balance: row.starting_balance == null ? null : Number(row.starting_balance) }));
        setSessions(mapped);
        applyDefault(mapped);
      }
    };
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [mode, userId, tutorialSessions, preloaded]);
  const [stopWinIds, setStopWinIds] = useState<ReadonlySet<string>>(new Set());
  const [stopLossIds, setStopLossIds] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let active = true;
    setStopWinIds(new Set());
    setStopLossIds(new Set());
    if (tutorialSessions) {
      setStopWinIds(new Set(operations.filter((operation) => tutorialSessions.some((session) => 'stop_operation_id' in session && session.stop_operation_id === operation.id && 'stop_reason' in session && session.stop_reason === 'stop_win')).map((operation) => operation.id)));
      setStopLossIds(new Set(operations.filter((operation) => tutorialSessions.some((session) => 'stop_operation_id' in session && session.stop_operation_id === operation.id && 'stop_reason' in session && session.stop_reason === 'stop_loss')).map((operation) => operation.id)));
      return () => { active = false; };
    }
    if (preloaded) {
      setStopWinIds(preloaded.stopWinIds);
      setStopLossIds(preloaded.stopLossIds);
      return () => { active = false; };
    }
    const load = async () => {
      const { data, error } = await supabase.rpc('get_iautobet_stop_markers', { p_mode: mode });
      if (!active || error || !Array.isArray(data)) return;
      const markers = data.filter((row): row is { operation_id: string; reason: string } =>
        row !== null && typeof row === 'object' && !Array.isArray(row) && 'operation_id' in row && typeof row.operation_id === 'string' && 'reason' in row && typeof row.reason === 'string');
      setStopWinIds(new Set(markers.filter((row) => row.reason === 'stop_win').map((row) => row.operation_id)));
      setStopLossIds(new Set(markers.filter((row) => row.reason === 'stop_loss').map((row) => row.operation_id)));
    };
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 5_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [mode, operations, tutorialSessions, preloaded]);
  const chosenSessions = useMemo(() => sessions.filter((s) => selectedSessionIds.includes(s.id)), [sessions, selectedSessionIds]);
  const sessionSelection = chosenSessions.length === 0 ? 'all' : chosenSessions.map((s) => s.id).join(',');
  const toggleSession = (id: string) => setSelectedSessionIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  const sessionLabel = chosenSessions.length === 0 ? 'Todas as sessões' : chosenSessions.length === 1
    ? new Date(chosenSessions[0].started_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
    : `${chosenSessions.length} sessões`;
  // Single selected session keeps its own starting balance; multiple sessions start from the earliest one.
  const earliestSession = chosenSessions.length ? [...chosenSessions].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at))[0] : undefined;
  const selectedSession = chosenSessions.length === 1 ? chosenSessions[0] : earliestSession;
  const [limitDraft, setLimitDraft] = useState(operationLimit === 0 ? '' : String(operationLimit));
  useEffect(() => setLimitDraft(operationLimit === 0 ? '' : String(operationLimit)), [operationLimit]);
  const commitLimit = () => {
    const n = Math.max(0, Math.floor(Number(limitDraft) || 0));
    setLimitDraft(n === 0 ? '' : String(n));
    if (n !== operationLimit) onOperationLimitChange(n);
  };
  const filteredOperations = useMemo(() => {
    let withinRange: AutomatoOperation[];
    if (chosenSessions.length === 0) withinRange = operations.filter((operation) => inDateRange(operation, dateRange));
    else {
      const seen = new Set<string>();
      withinRange = chosenSessions.flatMap((s) => operationsForChartSession(operations, s)).filter((op) => (seen.has(op.id) ? false : (seen.add(op.id), true)));
    }
    return [...withinRange].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).slice(0, chosenSessions.length > 0 || operationLimit === 0 ? undefined : operationLimit);
  }, [dateRange, operationLimit, operations, chosenSessions]);
  const sessionBalance = selectedSession?.starting_balance ?? filteredOperations[filteredOperations.length - 1]?.balanceBefore ?? initialBalance;
  const data = useMemo(() => buildBalanceCurve(filteredOperations, sessionBalance, stopWinIds, stopLossIds, selectedSession?.starting_balance != null), [filteredOperations, sessionBalance, stopWinIds, stopLossIds, selectedSession]);
  const [zoom, setZoom] = useState({ start: 0, end: Math.max(0, data.length - 1) });

  useEffect(() => setZoom({ start: 0, end: Math.max(0, data.length - 1) }), [data.length, dateRange, operationLimit, sessionSelection]);

  const high = data.reduce((best, point) => point.balance > best.balance ? point : best, data[0]);
  const low = data.reduce((best, point) => point.balance < best.balance ? point : best, data[0]);
  const start = data[0];
  const last = data[data.length - 1];
  const hasOperations = data.length > 1;
  const growthPct = start.balance > 0 ? Math.round(((last.balance - start.balance) / start.balance) * 100) : 0;
  const zoomIn = () => setZoom((current) => {
    const width = current.end - current.start;
    if (width <= 4) return current;
    const trim = Math.max(1, Math.floor(width * 0.2));
    return { start: current.start + trim, end: current.end - trim };
  });
  const zoomOut = () => setZoom((current) => {
    const width = current.end - current.start;
    const grow = Math.max(1, Math.ceil(width * 0.25));
    return { start: Math.max(0, current.start - grow), end: Math.min(data.length - 1, current.end + grow) };
  });
  const resetZoom = () => setZoom({ start: 0, end: Math.max(0, data.length - 1) });

  return (
    <section className="mt-5 min-w-0 overflow-hidden rounded-lg border border-border/70 bg-card/35 px-3 py-4 shadow-sm sm:rounded-none sm:border-x-0 sm:border-b-0 sm:bg-transparent sm:px-0 sm:pt-5 sm:shadow-none" aria-labelledby="balance-chart-title">
      <div className="flex flex-col gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className={cn('flex h-8 w-8 items-center justify-center rounded-md border', premium ? 'border-accent/25 bg-accent/10' : 'border-secondary/20 bg-secondary/10')}>
              <BarChart3 className={cn('h-4 w-4', premium ? 'text-accent' : 'text-secondary')} />
            </span>
            <div><h2 id="balance-chart-title" className="font-display text-base font-semibold sm:text-lg">{tutorialSessions ? 'Evolução simulada da banca' : 'Evolução da banca'}</h2><p className="text-[11px] text-muted-foreground sm:mt-1 sm:text-xs">Saldo após cada operação concluída</p></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/60 bg-background/35 p-1 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,0.75fr)_minmax(0,1fr)]" aria-label="Filtros do gráfico">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" className="col-span-2 h-9 min-w-0 justify-between px-3 font-normal sm:col-span-1" aria-label="Filtrar gráfico por sessão">
                <span className="truncate">{sessionLabel}</span><ChevronDown className="h-4 w-4 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2" align="start">
              <div className="mb-1 flex items-center justify-between px-1">
                <span className="text-xs font-medium text-muted-foreground">Sessões</span>
                <button type="button" className="text-xs text-primary" onClick={() => setSelectedSessionIds([])}>Todas</button>
              </div>
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {sessions.length === 0 && <p className="px-1 py-2 text-xs text-muted-foreground">Nenhuma sessão registrada</p>}
                {sessions.map((session) => (
                  <label key={session.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-sm hover:bg-muted/50">
                    <Checkbox checked={selectedSessionIds.includes(session.id)} onCheckedChange={() => toggleSession(session.id)} />
                    <span>{new Date(session.started_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}{session.ended_at ? '' : ' · atual'}</span>
                  </label>
                ))}
              </div>
            </PopoverContent>
          </Popover>
          <Select value={dateRange} onValueChange={(value) => setDateRange(value as DateRange)} disabled={sessionSelection !== 'all'}>
            <SelectTrigger className="h-9 min-w-0 border-0 bg-transparent shadow-none sm:min-w-28" aria-label="Filtrar gráfico por data"><SelectValue /></SelectTrigger>
            <SelectContent>{DATE_FILTERS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
          </Select>
          <div className="flex h-9 min-w-0 items-center gap-1 px-2 sm:min-w-32">
            <Input
              type="number" min={0} step={1} inputMode="numeric"
              value={limitDraft}
              disabled={sessionSelection !== 'all'}
              onChange={(e) => setLimitDraft(e.target.value)}
              onBlur={commitLimit}
              onKeyDown={(e) => { if (e.key === 'Enter') commitLimit(); }}
              placeholder="Todas"
              className="h-8 w-20 border-0 bg-transparent px-1 text-right shadow-none"
              aria-label="Quantidade de operações no gráfico"
            />
            <span className="whitespace-nowrap text-xs text-muted-foreground">operações</span>
          </div>
        </div>
      </div>
      <div className={cn('mt-4 grid grid-cols-2 overflow-hidden rounded-lg border sm:grid-cols-4', premium ? 'border-accent/20 bg-card/60' : 'border-border/60 bg-background/30')}>
          <div className="border-b border-r border-border/50 p-3.5 sm:border-b-0"><p className="text-[10px] font-medium uppercase text-muted-foreground">{selectedSession ? 'Saldo inicial da sessão' : initialLabel}</p><p className="mt-1.5 whitespace-nowrap font-mono text-base font-semibold tabular-nums sm:text-lg">{formatBRL(start.balance)}</p></div>
         <div className="border-b border-border/50 p-3.5 sm:border-b-0 sm:border-r"><p className="text-[10px] font-medium uppercase text-muted-foreground">{sessionSelection === 'all' ? 'Saldo atual' : 'Saldo final'}</p><p className={cn('mt-1.5 whitespace-nowrap font-mono text-base font-semibold tabular-nums sm:text-lg', premium && 'text-accent')}>{formatBRL(last.balance)}</p></div>
        <div className="border-r border-border/50 p-3.5"><p className="flex items-center gap-1 text-[10px] font-medium uppercase text-muted-foreground"><ArrowUpRight className={cn('h-3.5 w-3.5', premium ? 'text-cyan-400' : 'text-primary')} />Máxima</p><p className={cn('mt-1.5 whitespace-nowrap font-mono text-base font-semibold tabular-nums sm:text-lg', premium ? 'text-cyan-400' : 'text-primary')}>{formatBRL(high.balance)}</p></div>
        <div className="p-3.5"><p className="flex items-center gap-1 text-[10px] font-medium uppercase text-muted-foreground"><ArrowDownRight className={cn('h-3.5 w-3.5', premium ? 'text-violet-400' : 'text-destructive')} />Mínima</p><p className={cn('mt-1.5 whitespace-nowrap font-mono text-base font-semibold tabular-nums sm:text-lg', premium ? 'text-violet-400' : 'text-destructive')}>{formatBRL(low.balance)}</p></div>
      </div>
      {hasOperations ? (
        <>
        <div className="mt-4 flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium text-muted-foreground">{data.length - 1} {data.length === 2 ? 'operação exibida' : 'operações exibidas'}</p>
          <div className="flex items-center gap-0.5 rounded-lg border border-border/60 bg-background/40 p-1">
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground" onClick={zoomIn} disabled={zoom.end - zoom.start <= 4} aria-label="Aproximar gráfico" title="Aproximar"><ZoomIn className="h-4 w-4" /></Button>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground" onClick={zoomOut} disabled={zoom.start === 0 && zoom.end === data.length - 1} aria-label="Afastar gráfico" title="Afastar"><ZoomOut className="h-4 w-4" /></Button>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground" onClick={resetZoom} disabled={zoom.start === 0 && zoom.end === data.length - 1} aria-label="Restaurar gráfico" title="Restaurar"><RotateCcw className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="relative">
        {premium && hasOperations && (
          <div className={cn(
            'absolute right-2 top-2 z-10 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums shadow-sm',
            growthPct >= 0 ? 'border-accent/30 bg-accent/15 text-accent' : 'border-destructive/30 bg-destructive/15 text-destructive',
          )}>
            {growthPct >= 0 ? '+' : ''}{growthPct}%
          </div>
        )}
        <ChartContainer config={premium ? premiumChartConfig : chartConfig} className="mt-3 h-[292px] w-full min-w-0 aspect-auto sm:h-[360px]">
          <ComposedChart data={data} margin={{ top: 16, right: 6, left: 0, bottom: 2 }}>
            <defs>
              <linearGradient id="balance-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-balance)" stopOpacity={0.2} /><stop offset="100%" stopColor="var(--color-balance)" stopOpacity={0} /></linearGradient>
              <filter id="balance-positive-glow" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="0" dy="0" stdDeviation="1.8" floodColor="hsl(var(--primary))" floodOpacity="0.55" /></filter>
              <filter id="balance-negative-glow" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="0" dy="0" stdDeviation="1.8" floodColor="hsl(var(--destructive))" floodOpacity="0.5" /></filter>
                <filter id="balance-stop-glow" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="hsl(var(--success))" floodOpacity="0.7" /></filter>
                <filter id="balance-stop-loss-glow" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="hsl(var(--warning))" floodOpacity="0.7" /></filter>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="4 5" strokeOpacity={0.45} />
            <XAxis dataKey="index" tickLine={false} axisLine={false} minTickGap={28} tickMargin={9} fontSize={10} tickFormatter={(value) => value === 0 ? 'Início' : `#${value}`} />
            <YAxis width={58} tickLine={false} axisLine={false} domain={['auto', 'auto']} fontSize={10} tickMargin={5} tickFormatter={(value) => `R$ ${Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`} />
              <ChartTooltip cursor={{ strokeDasharray: '3 3' }} content={<ChartTooltipContent labelFormatter={(_, payload) => [payload[0]?.payload?.label, payload[0]?.payload?.time].filter(Boolean).join(' · ')} formatter={(value, _name, item) => <div className="flex min-w-36 items-center justify-between gap-3"><span className="text-muted-foreground">Saldo</span><span className="font-mono font-bold">{formatBRL(Number(value))}</span>{item.payload?.status !== 'start' && <span className={cn('font-mono', Number(item.payload?.profit) >= 0 ? 'text-primary' : 'text-destructive')}>{formatSignedBRL(Number(item.payload?.profit))}</span>}{item.payload?.stopWin && <span className="font-semibold text-success">Stop Win</span>}{item.payload?.stopLoss && <span className="font-semibold text-warning">Stop Loss</span>}</div>} />} />
            <Area type="monotone" dataKey="balance" stroke="var(--color-balance)" strokeWidth={2.25} fill="url(#balance-fill)" dot={(props) => <BalanceChartDot key={`point-${props.index}`} cx={props.cx} cy={props.cy} payload={props.payload} />} activeDot={(props) => <BalanceChartDot cx={props.cx} cy={props.cy} payload={props.payload} active />} />
            <ReferenceDot x={high.index} y={high.balance} r={5} fill={high.status === 'won' ? 'hsl(var(--success))' : 'hsl(var(--primary))'} stroke="hsl(var(--background))" strokeWidth={2} filter={high.status === 'won' ? 'url(#balance-stop-glow)' : 'url(#balance-positive-glow)'} />
            <ReferenceDot x={low.index} y={low.balance} r={5} fill={low.status === 'won' ? 'hsl(var(--success))' : 'hsl(var(--destructive))'} stroke="hsl(var(--background))" strokeWidth={2} filter={low.status === 'won' ? 'url(#balance-stop-glow)' : 'url(#balance-negative-glow)'} />
             {data.filter((point) => point.stopWin).map((point) => <ReferenceDot key={`stop-win-${point.index}`} x={point.index} y={point.balance} r={7} fill="hsl(var(--success))" stroke="hsl(var(--background))" strokeWidth={2} filter="url(#balance-stop-glow)" />)}
              {data.filter((point) => point.stopLoss).map((point) => <ReferenceDot key={`stop-loss-${point.index}`} x={point.index} y={point.balance} r={7} fill="hsl(var(--warning))" stroke="hsl(var(--background))" strokeWidth={2} filter="url(#balance-stop-loss-glow)" />)}
            <Brush dataKey="index" height={24} travellerWidth={8} fill={premium ? 'hsl(var(--accent) / 0.12)' : 'hsl(var(--background))'} stroke={premium ? 'hsl(var(--accent) / 0.6)' : 'hsl(var(--border))'} startIndex={zoom.start} endIndex={zoom.end} onChange={(range) => {
              if (typeof range.startIndex === 'number' && typeof range.endIndex === 'number') setZoom({ start: range.startIndex, end: range.endIndex });
             }} tickFormatter={() => ''} />
          </ComposedChart>
        </ChartContainer>
        </div>
        </>
       ) : <div className="mt-4 flex h-52 items-center justify-center border border-dashed border-border/70"><p className="px-4 text-center text-sm text-muted-foreground">{sessionSelection === 'all' ? 'O gráfico será formado após a primeira operação concluída.' : 'Nenhuma operação concluída disponível nesta sessão.'}</p></div>}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-border/50 pt-3 text-[11px] font-medium text-muted-foreground"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-success shadow-[0_0_7px_hsl(var(--success)/0.65)]" />Win / ganho</span><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-destructive shadow-[0_0_7px_hsl(var(--destructive)/0.6)]" />Perda / fundo</span><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-success" />Stop Win</span><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-warning" />Stop Loss</span></div>
    </section>
  );
}