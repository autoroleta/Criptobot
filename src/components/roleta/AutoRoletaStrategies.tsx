import { EntryConditionBadge } from '@/components/roleta/EntryConditionBadge';
import { useMemo, useState } from 'react';
import { Bot, BrainCircuit, CheckCircle2, Clock, Clock3, Plus, TrendingUp, FolderOpen, MoreHorizontal, PauseCircle, PlayCircle, Search, Sparkles, Target, Trash2, ArrowRight } from 'lucide-react';
import type { AutoStrategy } from '@/hooks/useAutoStrategies';
import type { AutoStrategyGenerator } from '@/hooks/useAutoStrategyGenerators';
import type { AutomatoOperation } from '@/lib/automatoOperations';
import { deriveStrategyState, type UiState } from '@/lib/autoRoletaUiState';
import { countStrategyStates, filterStrategyLibrary, type StrategyOriginFilter, type StrategyStateFilter } from '@/lib/autoRoletaStrategyLibrary';
import { betTargetLabel } from '@/lib/automatoBetTargets';
import { formatBRL, friendlyTableName } from '@/lib/automatoFormat';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { RoletaTable } from '@/hooks/useRoletaTables';
import { EntryKindPicker, type EntryKind } from '@/components/roleta/EntryKindPicker';
import { isFreshVerification } from '@/lib/rouletteCatalog';

const PAGE_SIZE = 24;

// Recent operations describe usage and accuracy, not the full session's financial result.
export type StrategyStats = { count: number; settled: number; wins: number; lastAt: string | null };

const emptyStats = (): StrategyStats => ({ count: 0, settled: 0, wins: 0, lastAt: null });

const SETTLED = new Set(['won', 'lost', 'drawn']);

export function buildStrategyStats(operations: AutomatoOperation[]) {
  const map = new Map<string, StrategyStats>();
  operations.forEach((operation) => {
    if (!operation.strategyId) return;
    const current = map.get(operation.strategyId) ?? emptyStats();
    current.count += 1;
    if (SETTLED.has(operation.status)) {
      current.settled += 1;
      if (operation.status === 'won') current.wins += 1;
    }
    if (!current.lastAt || operation.startedAt > current.lastAt) current.lastAt = operation.startedAt;
    map.set(operation.strategyId, current);
  });
  return map;
}

type QuickFilter = 'all' | 'ready' | 'paused' | 'active' | 'ai' | 'mine' | 'ranking';
type SortKey = 'recent' | 'best' | 'used';

function badgeTone(state: UiState) {
  if (state.tone === 'success') return 'bg-success/10 text-success';
  if (state.tone === 'warning') return 'bg-warning/10 text-warning';
  if (state.tone === 'danger') return 'bg-destructive/10 text-destructive';
  if (state.tone === 'info') return 'bg-primary/10 text-primary';
  return 'bg-surface-muted text-muted-foreground';
}

const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatBRL(Math.abs(value))}`;
const valueTone = (value: number) => value > 0 ? 'text-success' : value < 0 ? 'text-destructive' : 'text-foreground';
const shortDate = (iso: string | null) => {
  if (!iso) return '—';
  const date = new Date(iso);
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return date.toDateString() === new Date().toDateString() ? `Hoje, ${time}` : `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${time}`;
};

function SummaryCard({ label, value, icon: Icon, tone }: { label: string; value: string; icon: typeof CheckCircle2; tone?: string }) {
  return <div className="flex min-w-0 items-center gap-3 rounded-[var(--radius-card)] bg-surface px-4 py-4 sm:px-5">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-muted-foreground"><Icon className="h-4 w-4" /></span>
    <div className="min-w-0"><p className={cn('truncate font-display text-2xl font-semibold tabular-nums tracking-tight', tone)} title={value}>{value}</p><p className="truncate text-xs text-muted-foreground">{label}</p></div>
  </div>;
}

export function AutoRoletaStrategyLibrary({ strategies, botEnabled, automaticStrategiesEnabled, automaticStrategiesBusy, openOperation, selectedIds, deleting, onSelect, onSelectAll, onClearSelection, onDeleteSelected, onToggleAutomaticStrategies, entryKinds, onEntryKindsChange, onToggleReady, onEdit, onDelete, onCreate, onUseInReal, realTables = [], operations = [], generatorActive = false, onOpenGenerator, onManage, demoControls, licensed, onOpenPlans }: {
  demoControls?: React.ReactNode;
  onManage?: (strategy: AutoStrategy) => void;
  strategies: AutoStrategy[];
  botEnabled: boolean;
  automaticStrategiesEnabled: boolean;
  automaticStrategiesBusy: boolean;
  openOperation?: AutomatoOperation | null;
  selectedIds: Set<string>;
  deleting: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onSelectAll: (ids: string[]) => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onToggleAutomaticStrategies: (enabled: boolean) => void;
  onToggleReady: (id: string, ready: boolean) => void;
  onEdit: (strategy: AutoStrategy) => void;
  onDelete: (strategy: AutoStrategy) => void;
  onCreate: () => void;
  onUseInReal?: (strategy: AutoStrategy) => void;
  realTables?: RoletaTable[];
  operations?: AutomatoOperation[];
  generatorActive?: boolean;
  onOpenGenerator?: () => void;
  entryKinds?: EntryKind[];
  onEntryKindsChange?: (next: EntryKind[]) => void;
  /** Licença ativa do usuário (true/false/undefined=carregando). Sem licença, o seletor
   *  de tipos vira um upsell com CTA para os planos (gancho de conversão). */
  licensed?: boolean;
  onOpenPlans?: () => void;
}) {
  const [search, setSearch] = useState('');
  const [table, setTable] = useState('all');
  const [quick, setQuick] = useState<QuickFilter>('all');
  const [sort, setSort] = useState<SortKey>('recent');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  // With "usar estratégias automáticas" off, AI strategies are treated as paused everywhere (filters, counts, badge).
  const items = useMemo(() => strategies.map((strategy) => ({ strategy, state: deriveStrategyState(strategy.origin === 'automatic' && !automaticStrategiesEnabled ? { ...strategy, ready: false } : strategy, botEnabled, openOperation) })), [automaticStrategiesEnabled, botEnabled, openOperation, strategies]);
  const counts = useMemo(() => countStrategyStates(items), [items]);
  const stats = useMemo(() => buildStrategyStats(operations), [operations]);
  const tables = useMemo(() => [...new Set(strategies.flatMap((strategy) => strategy.tableNames))].sort((a, b) => friendlyTableName(a).localeCompare(friendlyTableName(b), 'pt-BR')), [strategies]);
  const filtered = useMemo(() => {
    const origin: StrategyOriginFilter = quick === 'ai' ? 'automatic' : quick === 'mine' ? 'manual' : quick === 'ranking' ? 'ranking_import' : 'all';
    const state: StrategyStateFilter = quick === 'ready' || quick === 'paused' || quick === 'active' ? quick : 'all';
    const list = filterStrategyLibrary(items, { search, table, origin, state });
    const statOf = (id: string) => stats.get(id);
    return [...list].sort((a, b) => {
      if (sort === 'best') return b.strategy.sessionProfit - a.strategy.sessionProfit;
      if (sort === 'used') return (statOf(b.strategy.id)?.count ?? 0) - (statOf(a.strategy.id)?.count ?? 0);
      return b.strategy.updatedAt.localeCompare(a.strategy.updatedAt);
    });
  }, [items, quick, search, sort, stats, table]);
  const visible = filtered.slice(0, visibleCount);
  const ranked = useMemo(() => strategies.map((strategy) => ({ strategy, stat: stats.get(strategy.id) ?? emptyStats() })).filter((item) => item.stat.settled > 0 || item.strategy.sessionProfit !== 0), [stats, strategies]);
  const best = useMemo(() => [...ranked].sort((a, b) => b.strategy.sessionProfit - a.strategy.sessionProfit)[0] ?? null, [ranked]);
  const mostUsed = useMemo(() => { const top = [...ranked].filter((item) => item.stat.settled > 0).sort((a, b) => b.stat.count - a.stat.count)[0]; return top && top.strategy.id !== best?.strategy.id ? top : null; }, [best, ranked]);
  const resetFilters = () => { setSearch(''); setTable('all'); setQuick('all'); setVisibleCount(PAGE_SIZE); };
  const chips: { id: QuickFilter; label: string }[] = [{ id: 'all', label: 'Todas' }, { id: 'ready', label: 'Ativas' }, { id: 'active', label: 'Em análise' }, { id: 'paused', label: 'Pausadas' }, { id: 'ai', label: 'Criadas pela IA' }, { id: 'mine', label: 'Criadas por mim' }, { id: 'ranking', label: 'Importadas do Ranking' }];
  const stateOf = (id: string) => items.find((item) => item.strategy.id === id)?.state;

  const highlight = (title: string, item: { strategy: AutoStrategy; stat: StrategyStats }) => {
    const state = stateOf(item.strategy.id);
    const editable = item.strategy.origin !== 'automatic' && !item.strategy.sourceDemoStrategyId;
    return <article className="flex min-w-0 flex-col rounded-[var(--radius-card)] bg-surface p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-muted-foreground">{title}</p>{state && <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-medium', badgeTone(state))}>{state.label}</span>}</div>
      <h3 className="mt-3 truncate font-display text-xl font-semibold tracking-tight">{item.strategy.name}</h3>
      <dl className="mt-5 grid grid-cols-3 gap-4">
        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Resultado da sessão</dt><dd className={cn('mt-1 truncate text-lg font-semibold tabular-nums', valueTone(item.strategy.sessionProfit))}>{signed(item.strategy.sessionProfit)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Operações recentes</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{item.stat.settled}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Acerto recente</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{item.stat.settled ? `${(item.stat.wins / item.stat.settled * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—'}</dd></div>
      </dl>
      {editable && <Button variant="secondary" className="mt-5 w-full sm:w-fit" onClick={() => onEdit(item.strategy)}>Ver estratégia<ArrowRight /></Button>}
    </article>;
  };

  return <section className="min-w-0 space-y-8">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Estratégias</h2><p className="mt-1 text-sm text-muted-foreground">Crie, acompanhe e gerencie suas estratégias.</p></div>
      <div className="flex flex-col gap-2 sm:flex-row">
        {onOpenGenerator && <Button variant="secondary" className="w-full sm:w-auto" onClick={onOpenGenerator}><Sparkles />Gerar com IA</Button>}
        <Button className="w-full sm:w-auto" onClick={onCreate}><Plus />Nova estratégia</Button>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <SummaryCard label="Total de estratégias" value={String(strategies.length)} icon={BrainCircuit} />
      <SummaryCard label="Em análise" value={String(counts.active)} icon={PlayCircle} tone={counts.active ? 'text-primary' : undefined} />
      <SummaryCard label="Geradas pela IA" value={String(counts.generated)} icon={Sparkles} />
      <SummaryCard label="Melhor resultado da sessão" value={best ? signed(best.strategy.sessionProfit) : '—'} icon={TrendingUp} tone={best ? valueTone(best.strategy.sessionProfit) : undefined} />
    </div>

    <div>
      <h2 className="mb-2 font-display text-xl font-semibold tracking-tight">Destaques</h2>
      <p className="mb-4 text-xs text-muted-foreground">Os valores em reais e a classificação usam o resultado da sessão de cada estratégia. A quantidade de operações e o acerto consideram apenas o histórico recente carregado.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {best ? highlight('Melhor desempenho', best) : <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] bg-surface px-6 py-10 text-center"><TrendingUp className="h-5 w-5 text-muted-foreground" /><p className="mt-3 text-sm font-medium">Sem resultados recentes ainda</p><p className="mt-1 max-w-xs text-xs text-muted-foreground">Os destaques aparecem após as primeiras operações concluídas.</p></div>}
        {mostUsed ? highlight('Mais utilizada', mostUsed) : demoControls ? null : <article className="flex min-w-0 flex-col rounded-[var(--radius-card)] bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><BrainCircuit className="h-4 w-4 text-primary" /><p className="text-sm font-medium text-muted-foreground">Gerador de estratégias</p></div><span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-medium', generatorActive ? 'bg-primary/10 text-primary' : 'bg-surface-muted text-muted-foreground')}>{generatorActive ? 'Criando modelos' : 'Pausado'}</span></div>
          {automaticStrategiesEnabled && <p className="mt-3 text-sm text-muted-foreground">Crie modelos automaticamente com base nos dados disponíveis.</p>}
          <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl bg-surface-muted/50 px-4 py-3"><p className="min-w-0 text-sm">Usar estratégias automáticas</p><Switch checked={automaticStrategiesEnabled} disabled={automaticStrategiesBusy} onCheckedChange={onToggleAutomaticStrategies} aria-label="Usar estratégias automáticas" /></div>
          {onOpenGenerator && automaticStrategiesEnabled && <Button variant="secondary" className="mt-4 w-full sm:w-fit" onClick={onOpenGenerator}>Abrir gerador<ArrowRight /></Button>}
        </article>}
      </div>
      {demoControls}
      {!demoControls && mostUsed && <div className="mt-3 flex items-center justify-between gap-4 rounded-[var(--radius-card)] bg-surface px-5 py-4"><div className="min-w-0"><p className="text-sm font-medium">Usar estratégias automáticas</p><p className="mt-0.5 text-xs text-muted-foreground">Gerador {generatorActive ? 'criando modelos' : 'pausado'} · estratégias manuais não são alteradas.</p></div><Switch checked={automaticStrategiesEnabled} disabled={automaticStrategiesBusy} onCheckedChange={onToggleAutomaticStrategies} aria-label="Usar estratégias automáticas" /></div>}
    </div>

    {entryKinds && onEntryKindsChange && (licensed === false
      ? <div className="rounded-[var(--radius-card)] border border-primary/30 bg-gradient-to-br from-primary/10 to-transparent px-5 py-5">
          <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /><span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">Exclusivo para assinantes</span></div>
          <p className="mt-3 text-base font-bold leading-snug">Estratégias automáticas é um recurso de assinante</p>
          <p className="mt-1.5 text-sm text-muted-foreground">Com o acesso ativo, a I.A. do OperAI escolhe e opera os tipos de entrada por você, no automático, e você acompanha tudo ao vivo — do jeito que os assinantes usam todo dia.</p>
          <Button onClick={onOpenPlans} disabled={!onOpenPlans} className="mt-4 h-11 w-full rounded-xl text-sm font-bold">Liberar agora <ArrowRight className="ml-1 h-4 w-4" /></Button>
          <p className="mt-2 text-center text-xs text-muted-foreground">Ative seu plano e comece a operar no automático hoje mesmo.</p>
        </div>
      : <div className="rounded-[var(--radius-card)] bg-surface px-5 py-4"><p className="text-sm font-medium">Tipos de estratégia</p><p className="mt-0.5 mb-3 text-xs text-muted-foreground">{entryKinds.length ? 'Só as estratégias automáticas destes tipos entram; as demais são pausadas.' : 'Nenhum tipo marcado: todas as estratégias automáticas podem entrar.'}</p><EntryKindPicker value={entryKinds} onChange={onEntryKindsChange} /></div>)}

    <div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 className="font-display text-xl font-semibold tracking-tight">Suas estratégias</h2>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 sm:w-64"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar estratégia" value={search} onChange={(event) => { setSearch(event.target.value); setVisibleCount(PAGE_SIZE); }} placeholder="Buscar estratégia" className="rounded-xl border-transparent bg-surface pl-9" /></div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select value={table} onValueChange={(value) => { setTable(value); setVisibleCount(PAGE_SIZE); }}><SelectTrigger aria-label="Filtrar por mesa" className="rounded-xl border-transparent bg-surface sm:w-44"><SelectValue placeholder="Todas as mesas" /></SelectTrigger><SelectContent><SelectItem value="all">Todas as mesas</SelectItem>{tables.map((name) => <SelectItem key={name} value={name}>{friendlyTableName(name)}</SelectItem>)}</SelectContent></Select>
            <Select value={sort} onValueChange={(value) => setSort(value as SortKey)}><SelectTrigger aria-label="Ordenar" className="rounded-xl border-transparent bg-surface sm:w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="recent">Mais recentes</SelectItem><SelectItem value="best">Melhor resultado</SelectItem><SelectItem value="used">Mais utilizadas</SelectItem></SelectContent></Select>
          </div>
        </div>
      </div>
      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {chips.map((chip) => <button key={chip.id} type="button" onClick={() => { setQuick(chip.id); setVisibleCount(PAGE_SIZE); }} className={cn('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors', quick === chip.id ? 'bg-primary/15 text-primary' : 'bg-surface text-muted-foreground hover:text-foreground')}>{chip.label}</button>)}
      </div>

      {strategies.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Checkbox checked={selectedIds.size > 0 && selectedIds.size === filtered.length} onCheckedChange={(value) => value === true ? onSelectAll(filtered.map(({ strategy }) => strategy.id)) : onClearSelection()} aria-label="Selecionar estratégias filtradas" />
        <span>{selectedIds.size > 0 ? `${selectedIds.size} selecionada${selectedIds.size === 1 ? '' : 's'}` : `${filtered.length} resultado${filtered.length === 1 ? '' : 's'}`}</span>
        {selectedIds.size > 0 && <><Button variant="ghost" size="sm" onClick={onClearSelection}>Desmarcar</Button><Button className="ml-auto" variant="destructive" size="sm" disabled={deleting} onClick={onDeleteSelected}><Trash2 />Excluir selecionadas</Button></>}
      </div>}

      {strategies.length === 0 ? <div className="flex flex-col items-center rounded-[var(--radius-card)] bg-surface px-6 py-14 text-center"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted"><BrainCircuit className="h-5 w-5 text-primary" /></span><h3 className="mt-4 font-display text-lg font-semibold">Você ainda não criou nenhuma estratégia.</h3><p className="mt-1 max-w-md text-sm text-muted-foreground">Crie sua primeira estratégia ou use o gerador automático.</p><div className="mt-6 flex w-full flex-col justify-center gap-2 sm:w-auto sm:flex-row"><Button onClick={onCreate}><Plus />Criar estratégia</Button>{onOpenGenerator && <Button variant="secondary" onClick={onOpenGenerator}><Sparkles />Gerar com IA</Button>}</div></div>
        : filtered.length === 0 ? <div className="flex flex-col items-center rounded-[var(--radius-card)] bg-surface px-6 py-12 text-center"><Search className="h-5 w-5 text-muted-foreground" /><h3 className="mt-3 font-semibold">Nenhuma estratégia encontrada</h3><p className="mt-1 text-sm text-muted-foreground">Tente outro nome, mesa ou filtro.</p><Button variant="secondary" className="mt-4" onClick={resetFilters}>Limpar filtros</Button></div>
        : <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{visible.map(({ strategy, state }) => {
          const automatic = strategy.origin === 'automatic';
          const editable = !automatic && !strategy.sourceDemoStrategyId;
          const selected = selectedIds.has(strategy.id);
          const stat = stats.get(strategy.id);
          const realEligible = strategy.tableNames.length > 0 && strategy.tableNames.every((name) => realTables.some((table) => (table.external_id === name || table.roleta === name) && table.catalog_supported && table.status !== 'offline' && table.gateway_roulette && isFreshVerification(table.feed_confirmed_at) && table.real_handshake_confirmed_at && Date.parse(table.real_handshake_confirmed_at) >= Date.now() - 7 * 86400_000));
          return <article key={strategy.id} className={cn('flex min-w-0 flex-col rounded-[var(--radius-card)] bg-surface p-5 transition-colors', selected && 'ring-1 ring-primary/50')}>
            <div className="flex min-w-0 items-start gap-3">
              <Checkbox className="mt-1" checked={selected} onCheckedChange={(value) => onSelect(strategy.id, value === true)} aria-label={`Selecionar ${strategy.name}`} />
              <div className="min-w-0 flex-1">
                <h4 className="truncate font-display text-base font-semibold tracking-tight" title={strategy.name}>{strategy.name}</h4>
                <EntryConditionBadge strategyId={strategy.id} />
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{betTargetLabel(strategy.betTargetType)} · {strategy.tableNames.length === 1 ? friendlyTableName(strategy.tableNames[0]) : `${strategy.tableNames.length} mesas`}</p>
              </div>
              <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium', badgeTone(state))}>{state.label}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 pl-7">
              {automatic && <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-muted-foreground"><Sparkles className="h-3 w-3 text-primary" />Gerada pela IA</span>}
              {strategy.readingItems.length === 0 && !automatic && <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary"><Clock className="h-3 w-3" />Lista de horários</span>}
              {strategy.sourceDemoStrategyId && <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-muted-foreground">Vinculada ao Demo</span>}
              {strategy.importedFromRanking && <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary"><TrendingUp className="h-3 w-3" />Importada do Ranking</span>}
              {strategy.kindBlocked && <span className="rounded-full border border-destructive/50 px-2 py-0.5 text-[11px] font-semibold text-destructive" title="O tipo desta estratégia não está entre os permitidos no motor Real da mesa (ou a mesa não tem motor Real). Ela não vai apostar." data-testid="kind-blocked">Tipo não permitido no Real</span>}
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
              <div className="min-w-0"><dt className="text-xs text-muted-foreground">Resultado da sessão</dt><dd className={cn('mt-1 truncate text-lg font-semibold tabular-nums', valueTone(strategy.sessionProfit))}>{signed(strategy.sessionProfit)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Operações recentes</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{stat?.settled ?? 0}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Acerto recente</dt><dd className="mt-1 text-sm font-medium tabular-nums">{stat?.settled ? `${(stat.wins / stat.settled * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—'}</dd></div>
              <div className="min-w-0"><dt className="text-xs text-muted-foreground">Última utilização</dt><dd className="mt-1 truncate text-sm font-medium">{shortDate(stat?.lastAt ?? null)}</dd></div>
            </dl>
            {strategy.mode === 'real' && !realEligible && <p className="mt-4 text-xs text-warning">Mesa aguardando integração Real. Nenhuma aposta será enviada.</p>}
            <div className="mt-auto flex items-center justify-between gap-2 pt-5">
              <div className="flex flex-wrap items-center gap-2">{editable ? <Button variant="secondary" size="sm" onClick={() => onEdit(strategy)}>Ver estratégia</Button> : <span className="text-xs text-muted-foreground">{strategy.ready ? 'Disponível para análise' : 'Análise pausada'}</span>}{onManage && <Button variant="outline" size="sm" onClick={() => onManage(strategy)}>{strategy.readingItems.length === 0 && !automatic ? 'Horários e gestão' : 'Gestão'}</Button>}</div>
              <div className="flex items-center gap-1">
                <Switch checked={strategy.ready} onCheckedChange={(value) => onToggleReady(strategy.id, value)} aria-label={`${strategy.ready ? 'Pausar análise de' : 'Retomar análise de'} ${strategy.name}`} />
                <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Ações de ${strategy.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">{editable && <DropdownMenuItem onClick={() => onEdit(strategy)}><FolderOpen className="mr-2 h-4 w-4" />Editar</DropdownMenuItem>}{strategy.mode === 'demo' && onUseInReal && <DropdownMenuItem onClick={() => onUseInReal(strategy)}><ArrowRight className="mr-2 h-4 w-4" />{automatic ? 'Atualizar cópia Real' : 'Usar no Real'}</DropdownMenuItem>}<DropdownMenuItem onClick={() => onToggleReady(strategy.id, !strategy.ready)}>{strategy.ready ? <PauseCircle className="mr-2 h-4 w-4" /> : <PlayCircle className="mr-2 h-4 w-4" />}{strategy.ready ? 'Pausar análise' : 'Retomar análise'}</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDelete(strategy)}><Trash2 className="mr-2 h-4 w-4" />Excluir</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
              </div>
            </div>
          </article>;
        })}</div>}
      {visibleCount < filtered.length && <div className="mt-4 flex justify-center"><Button variant="secondary" onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}>Mostrar mais {Math.min(PAGE_SIZE, filtered.length - visibleCount)}</Button></div>}
    </div>
  </section>;
}

export function AutoRoletaGeneratorPanel({ generators, generatedCount, selectedTables, busy, loading, highlighted, onChooseTables, onStart, onPause, collapsed = false }: {
  collapsed?: boolean;
  generators: AutoStrategyGenerator[];
  generatedCount: number;
  selectedTables: string[];
  busy: boolean;
  loading: boolean;
  highlighted: boolean;
  onChooseTables: () => void;
  onStart: () => void;
  onPause: () => void;
}) {
  const enabled = generators.filter((generator) => generator.enabled);
  const latestAnalysis = generators.map((generator) => generator.lastAnalyzedAt).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  if (collapsed) return <section className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] bg-surface px-5 py-4"><div className="flex min-w-0 items-center gap-2"><BrainCircuit className="h-4 w-4 shrink-0 text-muted-foreground" /><p className="truncate text-sm font-medium text-muted-foreground">Gerador de estratégias</p></div><span className="shrink-0 rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">Estratégias automáticas desativadas</span></section>;
  return <section className={cn('rounded-[var(--radius-card)] bg-surface p-5 transition-shadow sm:p-7', highlighted && 'ring-2 ring-primary ring-offset-2 ring-offset-background')}>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><BrainCircuit className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-semibold">Gerador de estratégias</h2></div><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Crie modelos automaticamente com base nos dados disponíveis.</p></div><span className={cn('w-fit rounded-full px-2.5 py-0.5 text-[11px] font-medium', enabled.length ? 'bg-primary/10 text-primary' : 'bg-surface-muted text-muted-foreground')}>{enabled.length ? 'Criando modelos' : 'Criação pausada'}</span></div>
    <div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="rounded-2xl bg-surface-muted/50 p-4"><p className="text-xs text-muted-foreground">Mesas persistidas</p><p className="mt-1 font-mono text-xl font-semibold">{enabled.length}</p></div><div className="rounded-2xl bg-surface-muted/50 p-4"><p className="text-xs text-muted-foreground">Modelos criados</p><p className="mt-1 font-mono text-xl font-semibold">{generatedCount}</p></div><div className="rounded-2xl bg-surface-muted/50 p-4"><p className="text-xs text-muted-foreground">Última análise</p><p className="mt-1 text-sm font-semibold">{latestAnalysis ? new Date(latestAnalysis).toLocaleString('pt-BR') : 'Ainda não realizada'}</p></div></div>
    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-semibold">Mesas do gerador</p>{selectedTables.length ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{selectedTables.map(friendlyTableName).join(' · ')}</p> : <p className="mt-1 text-xs text-warning">Escolha ao menos uma mesa para iniciar.</p>}</div><Button variant="secondary" className="shrink-0" onClick={onChooseTables}>Escolher mesas</Button></div>
    {generators.length > 0 && <div className="mt-5 grid gap-2 md:grid-cols-2">{generators.map((generator) => { const progress = Math.min(100, generator.analysisInterval ? generator.resultsSinceAnalysis / generator.analysisInterval * 100 : 0); return <div key={generator.id} className="rounded-2xl bg-surface-muted/50 p-4"><div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold">{friendlyTableName(generator.tableName)}</p><span className={cn('text-[11px] font-semibold', generator.enabled ? 'text-primary' : 'text-muted-foreground')}>{generator.enabled ? 'Ativa' : 'Pausada'}</span></div><p className="mt-1 text-xs text-muted-foreground">{generator.statusMessage}</p><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} /></div><div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground"><span>{generator.resultsSinceAnalysis}/{generator.analysisInterval} resultados</span><span className="flex items-center gap-1"><Clock3 className="h-3 w-3" />{generator.lastAnalyzedAt ? new Date(generator.lastAnalyzedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Pendente'}</span></div></div>; })}</div>}
    <div className="mt-5 flex flex-col gap-2 sm:flex-row"><Button disabled={busy || loading || selectedTables.length === 0} onClick={onStart}><Sparkles />{enabled.length ? 'Atualizar criação' : 'Ligar criação'}</Button><Button variant="secondary" disabled={busy || enabled.length === 0} onClick={onPause}><PauseCircle />Pausar criação</Button></div>
    <div className="mt-5 flex items-start gap-2 text-xs text-muted-foreground"><Bot className="mt-0.5 h-4 w-4 shrink-0" /><p>O gerador e o Bot são independentes: criar modelos não inicia operações.</p></div>
  </section>;
}