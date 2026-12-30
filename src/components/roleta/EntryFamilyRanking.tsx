import { Fragment, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { BarChart3, ChevronDown, ChevronRight, Loader2, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatBRL, formatSignedBRL } from '@/lib/automatoFormat';
import type { AutoMode } from '@/hooks/useAutoStrategies';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type DateFilter = 'today' | '7d' | '30d' | 'all';

const DATE_FILTERS: { value: DateFilter; label: string }[] = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'all', label: 'Tudo' },
];

function startAtFor(filter: DateFilter): string | null {
  if (filter === 'all') return null;
  const now = new Date();
  if (filter === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return start.toISOString();
  }
  const days = filter === '7d' ? 7 : 30;
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}

type FamilyRankingRow = {
  family: string;
  total_operations: number;
  wins: number;
  losses: number;
  draws: number;
  win_rate_pct: number | null;
  total_profit: number;
  avg_profit_per_operation: number | null;
  last_activity: string | null;
};

type FamilyStrategyRow = {
  strategy_id: string;
  strategy_name: string;
  active: boolean;
  lifecycle: string | null;
  total_operations: number;
  wins: number;
  losses: number;
  draws: number;
  win_rate_pct: number | null;
  total_profit: number;
  avg_profit_per_operation: number | null;
  last_activity: string | null;
};

const FAMILY_LABELS: Record<string, string> = {
  duzias: 'Dúzias',
  colunas: 'Colunas',
  cor: 'Cor (vermelho/preto)',
  par_impar: 'Par / Ímpar',
  alto_baixo: 'Alto / Baixo',
  numeros_exatos: 'Números exatos (pleno)',
  split: 'Split (dividida)',
  corner: 'Corner (esquina)',
  rua: 'Rua (três números)',
  linha_dupla: 'Linha dupla (seis números)',
  trio: 'Trio',
  primeira_quadra: 'Primeira quadra',
  mista: 'Combinações mistas',
  sem_entrada: 'Sem entrada classificada',
  outro: 'Outras entradas',
};

function familyLabel(family: string) {
  return FAMILY_LABELS[family] ?? family;
}

function StrategyBreakdownTable({ rows }: { rows: FamilyStrategyRow[] }) {
  if (rows.length === 0) {
    return <p className="px-2 py-4 text-center text-xs text-muted-foreground">Nenhuma estratégia encontrada para esse tipo de entrada.</p>;
  }
  return (
    <table className="w-full min-w-[560px] border-collapse text-xs">
      <thead>
        <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground">
          <th className="pb-2 pr-3 font-medium">Estratégia</th>
          <th className="pb-2 pr-3 font-medium text-right">Operações</th>
          <th className="pb-2 pr-3 font-medium text-right">Acerto</th>
          <th className="pb-2 font-medium text-right">Resultado</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const positive = row.total_profit > 0;
          const negative = row.total_profit < 0;
          return (
            <tr key={row.strategy_id} className="border-t border-border/20">
              <td className="py-2 pr-3">
                <div className="flex items-center gap-1.5">
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', row.active ? 'bg-success' : 'bg-muted-foreground/40')} aria-hidden="true" />
                  <span className="truncate">{row.strategy_name}</span>
                </div>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{row.total_operations}</td>
              <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{row.win_rate_pct != null ? `${row.win_rate_pct}%` : '—'}</td>
              <td className={cn('py-2 text-right font-medium tabular-nums', positive && 'text-success', negative && 'text-destructive')}>{formatSignedBRL(row.total_profit)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function EntryFamilyRanking({ userId, mode }: { userId: string | null; mode: AutoMode }) {
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [rows, setRows] = useState<FamilyRankingRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [strategyCache, setStrategyCache] = useState<Record<string, FamilyStrategyRow[]>>({});
  const [strategyLoading, setStrategyLoading] = useState<string | null>(null);
  const [strategyError, setStrategyError] = useState<string | null>(null);

  const startAt = useMemo(() => startAtFor(dateFilter), [dateFilter]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setExpanded(null);
    setStrategyCache({});
    void supabase.rpc('get_iautobet_entry_family_ranking', { p_mode: mode, p_start_at: startAt }).then(({ data, error: rpcError }) => {
      if (cancelled) return;
      if (rpcError) {
        setError('Não foi possível carregar o ranking agora.');
      } else {
        setRows((data as FamilyRankingRow[] | null) ?? []);
      }
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [userId, mode, startAt]);

  const withOperations = (rows ?? []).filter((row) => row.total_operations > 0 && row.family !== 'sem_entrada');

  const toggleFamily = (family: string) => {
    if (expanded === family) {
      setExpanded(null);
      return;
    }
    setExpanded(family);
    if (strategyCache[family] || !userId) return;
    setStrategyError(null);
    setStrategyLoading(family);
    void supabase.rpc('get_iautobet_entry_family_strategies', { p_mode: mode, p_family: family, p_start_at: startAt }).then(({ data, error: rpcError }) => {
      setStrategyLoading((current) => (current === family ? null : current));
      if (rpcError) {
        setStrategyError('Não foi possível carregar as estratégias desse tipo de entrada.');
        return;
      }
      setStrategyCache((prev) => ({ ...prev, [family]: (data as FamilyStrategyRow[] | null) ?? [] }));
    });
  };

  return (
    <section className="min-w-0">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">Ranking de tipos de entrada</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Classificação automática das suas operações {mode === 'demo' ? 'Demo' : 'Real'} por tipo de aposta (dúzias, colunas, cor, par/ímpar e outras), ordenada pelo resultado financeiro acumulado. Clique em um tipo para ver as estratégias que geraram aquele resultado.
          </p>
        </div>
        <Select value={dateFilter} onValueChange={(value) => setDateFilter(value as DateFilter)}>
          <SelectTrigger className="h-9 w-full sm:w-36" aria-label="Filtrar ranking por período"><SelectValue /></SelectTrigger>
          <SelectContent>{DATE_FILTERS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="rounded-[var(--radius-card)] bg-surface p-4 sm:p-6">
        {loading && (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Calculando ranking…
          </div>
        )}
        {!loading && error && <p className="py-6 text-center text-sm text-destructive">{error}</p>}
        {!loading && !error && withOperations.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Ainda não há operações suficientes.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              O ranking é montado conforme suas estratégias {mode === 'demo' ? 'Demo' : 'Real'} vão registrando operações concluídas.
            </p>
          </div>
        )}
        {!loading && !error && withOperations.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 pr-3 font-medium">Tipo de entrada</th>
                  <th className="pb-2 pr-3 font-medium text-right">Operações</th>
                  <th className="pb-2 pr-3 font-medium text-right">Acerto</th>
                  <th className="pb-2 pr-3 font-medium text-right">Resultado financeiro</th>
                  <th className="pb-2 font-medium text-right">Média / operação</th>
                </tr>
              </thead>
              <tbody>
                {withOperations.map((row, index) => {
                  const positive = row.total_profit > 0;
                  const negative = row.total_profit < 0;
                  const isOpen = expanded === row.family;
                  return (
                    <Fragment key={row.family}>
                      <tr
                        onClick={() => toggleFamily(row.family)}
                        className={cn('cursor-pointer border-b border-border/30 transition-colors hover:bg-surface-muted/50 last:border-0', index === 0 && 'bg-primary/5', isOpen && 'bg-surface-muted/60')}
                        aria-expanded={isOpen}
                      >
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            {isOpen ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                            {index === 0 && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">Melhor</span>}
                            <span className="font-medium">{familyLabel(row.family)}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-right tabular-nums text-muted-foreground">{row.total_operations}</td>
                        <td className="py-3 pr-3 text-right tabular-nums text-muted-foreground">{row.win_rate_pct != null ? `${row.win_rate_pct}%` : '—'}</td>
                        <td className={cn('py-3 pr-3 text-right font-semibold tabular-nums', positive && 'text-success', negative && 'text-destructive')}>
                          <span className="inline-flex items-center gap-1 justify-end">
                            {positive && <TrendingUp className="h-3.5 w-3.5" />}
                            {negative && <TrendingDown className="h-3.5 w-3.5" />}
                            {formatSignedBRL(row.total_profit)}
                          </span>
                        </td>
                        <td className="py-3 text-right tabular-nums text-muted-foreground">{row.avg_profit_per_operation != null ? formatBRL(row.avg_profit_per_operation) : '—'}</td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-border/30 last:border-0">
                          <td colSpan={5} className="bg-surface-muted/30 px-3 py-3">
                            {strategyLoading === row.family && (
                              <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Carregando estratégias…
                              </div>
                            )}
                            {strategyLoading !== row.family && strategyError && !strategyCache[row.family] && (
                              <p className="py-4 text-center text-xs text-destructive">{strategyError}</p>
                            )}
                            {strategyLoading !== row.family && strategyCache[row.family] && (
                              <div className="overflow-x-auto">
                                <StrategyBreakdownTable rows={strategyCache[row.family]} />
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
