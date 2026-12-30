import { useEffect, useMemo, useState, type ElementType } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Crown,
  Layers,
  Loader2,
  Medal,
  Percent,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHIP_PRESETS, formatBRL, simulateSet } from '@/lib/roletaProfitSim';
import { cn } from '@/lib/utils';

interface PlayRow {
  user_id: string;
  status: string;
  result: string | null;
  audit_result: string | null;
  bet_area: string | null;
  bet_label: string | null;
  chip_count: number | null;
  attempt: number | null;
  created_at: string;
  name: string | null;
  phone: string | null;
}

interface RankingUser {
  userId: string;
  name: string | null;
  phone: string | null;
  total: number;
  wins: number;
  losses: number;
  assertividade: number;
  profit: number;
  invested: number;
  returned: number;
  roi: number;
}

const ACTIVE_DAYS = 30;

const TYPE_LABELS: Record<string, string> = {
  cor: 'Cor',
  paridade: 'Par ou ímpar',
  metade: 'Baixo ou alto',
  duzia: 'Dúzia',
  coluna: 'Coluna',
  '2duzias': 'Duas dúzias',
  '2colunas': 'Duas colunas',
  vizinhos: 'Vizinhos',
  duzia_coluna_dupla: 'Dúzia/Coluna dupla',
  duzia_coluna_seca: 'Dúzia/Coluna seca',
  meia_mesa: 'Meia mesa',
  ia_neural: 'IA Neural',
  numeros_exatos_vizinhos: 'Números + vizinhos',
  ia_ausencia: 'IA de Ausência',
  frios30: 'Números frios',
  bacbo: 'BacBo (Banker/Player)',
};

function labelForType(type: string | null) {
  if (!type) return 'Outras entradas';
  return TYPE_LABELS[type] ?? type.replace(/_/g, ' ');
}

function maskName(name: string | null) {
  const clean = name?.trim().replace(/\s+/g, ' ');
  if (!clean) return null;
  const parts = clean.split(' ');
  if (parts.length === 1) {
    return clean.length <= 2 ? `${clean.charAt(0)}.` : `${clean.slice(0, 2)}${'*'.repeat(Math.min(4, clean.length - 2))}`;
  }
  return `${parts[0]} ${parts[1].charAt(0).toUpperCase()}.`;
}

function maskPhone(phone: string | null) {
  const digits = phone?.replace(/\D/g, '') ?? '';
  const local = digits.startsWith('55') && digits.length > 11 ? digits.slice(2) : digits;
  if (local.length >= 11) return `(${local.slice(0, 2)}) ${local.slice(2, 3)}****-${local.slice(-4)}`;
  if (local.length >= 8) return `${local.slice(0, 2)}****${local.slice(-2)}`;
  return 'Contato protegido';
}

function identityFor(user: Pick<RankingUser, 'name' | 'phone'>) {
  return maskName(user.name) ?? maskPhone(user.phone);
}

function simResult(row: PlayRow): 'green' | 'red' | null {
  if (row.status === 'abandonada') return row.audit_result === 'green' ? 'green' : null;
  if (row.result === 'green' || row.audit_result === 'green') return 'green';
  if (row.result === 'red') return 'red';
  return null;
}

function toSim(row: PlayRow) {
  return {
    result: simResult(row) as 'green' | 'red',
    attempt: row.attempt,
    betArea: row.bet_area,
    betLabel: row.bet_label,
    chipCount: row.chip_count,
  };
}

function completedRows(rows: PlayRow[]) {
  return rows.filter(row => simResult(row) !== null);
}

export function RoletaAssertividade() {
  const [loading, setLoading] = useState(true);
  const [plays, setPlays] = useState<PlayRow[]>([]);
  const [chipValue, setChipValue] = useState(25);
  const [customValue, setCustomValue] = useState('');
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const all: PlayRow[] = [];
      let from = 0;
      for (;;) {
        const { data, error } = await supabase
          .from('roleta_signal_history')
          .select('user_id, status, result, audit_result, bet_area, bet_label, chip_count, attempt, created_at, name, phone')
          .order('created_at', { ascending: false })
          .range(from, from + 999);
        if (error || !data || data.length === 0) break;
        all.push(...(data as PlayRow[]));
        if (data.length < 1000) break;
        from += 1000;
      }
      if (!cancelled) {
        setPlays(all);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => {
    const cutoff = Date.now() - ACTIVE_DAYS * 24 * 60 * 60 * 1000;
    const activeUsers = new Set(
      plays.filter(row => new Date(row.created_at).getTime() >= cutoff).map(row => row.user_id),
    );
    const rows = completedRows(plays.filter(row => activeUsers.has(row.user_id)));
    const wins = rows.filter(row => simResult(row) === 'green').length;
    const losses = rows.filter(row => simResult(row) === 'red').length;
    const winRate = rows.length > 0 ? (wins / rows.length) * 100 : 0;

    const byDay = new Map<string, { dia: string; wins: number; perdas: number }>();
    for (let i = ACTIVE_DAYS - 1; i >= 0; i--) {
      const date = new Date(Date.now() - i * 86400000);
      byDay.set(date.toISOString().slice(0, 10), {
        dia: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        wins: 0,
        perdas: 0,
      });
    }
    rows.forEach(row => {
      const day = byDay.get(row.created_at.slice(0, 10));
      if (!day) return;
      if (simResult(row) === 'green') day.wins += 1;
      else day.perdas += 1;
    });

    const byType = new Map<string, { type: string; total: number; wins: number; losses: number }>();
    rows.forEach(row => {
      const key = row.bet_area ?? 'desconhecido';
      const entry = byType.get(key) ?? { type: key, total: 0, wins: 0, losses: 0 };
      entry.total += 1;
      if (simResult(row) === 'green') entry.wins += 1;
      else entry.losses += 1;
      byType.set(key, entry);
    });
    const typeSeries = [...byType.values()]
      .map(type => ({
        ...type,
        label: labelForType(type.type),
        share: rows.length > 0 ? (type.total / rows.length) * 100 : 0,
        assertividade: type.total > 0 ? (type.wins / type.total) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const byUser = new Map<string, { userId: string; name: string | null; phone: string | null; rows: PlayRow[] }>();
    rows.forEach(row => {
      const entry = byUser.get(row.user_id) ?? {
        userId: row.user_id,
        name: row.name,
        phone: row.phone,
        rows: [],
      };
      if (!entry.name && row.name) entry.name = row.name;
      if (!entry.phone && row.phone) entry.phone = row.phone;
      entry.rows.push(row);
      byUser.set(row.user_id, entry);
    });

    const ranking = [...byUser.values()]
      .map(user => {
        const userWins = user.rows.filter(row => simResult(row) === 'green').length;
        const userLosses = user.rows.length - userWins;
        const simulation = simulateSet(user.rows.map(toSim), chipValue);
        return {
          userId: user.userId,
          name: user.name,
          phone: user.phone,
          total: user.rows.length,
          wins: userWins,
          losses: userLosses,
          assertividade: user.rows.length > 0 ? (userWins / user.rows.length) * 100 : 0,
          profit: simulation.profit,
          invested: simulation.invested,
          returned: simulation.returned,
          roi: simulation.roi,
        } satisfies RankingUser;
      })
      .filter(user => user.total >= 5)
      .sort((a, b) => {
        if (b.assertividade !== a.assertividade) return b.assertividade - a.assertividade;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.total - a.total;
      })
      .slice(0, 5);

    return {
      activeCount: activeUsers.size,
      rows,
      wins,
      losses,
      winRate,
      series: [...byDay.values()],
      typeSeries,
      ranking,
    };
  }, [plays, chipValue]);

  const simulation = useMemo(
    () => simulateSet(stats.rows.map(toSim), chipValue),
    [stats.rows, chipValue],
  );

  const selectedUser = useMemo(() => {
    const rankIndex = stats.ranking.findIndex(user => user.userId === selectedUserId);
    if (rankIndex < 0) return null;
    const user = stats.ranking[rankIndex];
    const rows = stats.rows
      .filter(row => row.user_id === user.userId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const cutoff = Date.now() - ACTIVE_DAYS * 86400000;
    const recentRows = rows.filter(row => new Date(row.created_at).getTime() >= cutoff);
    const byDay = new Map<string, PlayRow[]>();
    recentRows.forEach(row => {
      const key = row.created_at.slice(0, 10);
      const list = byDay.get(key) ?? [];
      list.push(row);
      byDay.set(key, list);
    });
    const cumulative: PlayRow[] = [];
    const evolution = [...byDay.entries()].map(([key, dayRows]) => {
      cumulative.push(...dayRows);
      const wins = cumulative.filter(row => simResult(row) === 'green').length;
      const sim = simulateSet(cumulative.map(toSim), chipValue);
      return {
        dia: new Date(`${key}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        assertividade: cumulative.length > 0 ? Number(((wins / cumulative.length) * 100).toFixed(1)) : 0,
        lucro: Number(sim.profit.toFixed(2)),
      };
    });
    const types = stats.typeSeries
      .map(type => {
        const typeRows = rows.filter(row => (row.bet_area ?? 'desconhecido') === type.type);
        const wins = typeRows.filter(row => simResult(row) === 'green').length;
        return {
          ...type,
          total: typeRows.length,
          wins,
          assertividade: typeRows.length > 0 ? (wins / typeRows.length) * 100 : 0,
        };
      })
      .filter(type => type.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 4);
    return { user, rank: rankIndex + 1, evolution, types };
  }, [selectedUserId, stats.ranking, stats.rows, stats.typeSeries, chipValue]);

  const typeDetail = useMemo(() => {
    if (!selectedType) return null;
    const type = stats.typeSeries.find(item => item.type === selectedType);
    if (!type) return null;
    const rows = stats.rows.filter(row => (row.bet_area ?? 'desconhecido') === selectedType);
    return { ...type, sim: simulateSet(rows.map(toSim), chipValue) };
  }, [selectedType, stats.typeSeries, stats.rows, chipValue]);

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  const topTypes = stats.typeSeries.slice(0, 8);

  return (
    <div className="ranking-commercial space-y-6 overflow-x-hidden">
      <section className="ranking-hero overflow-hidden rounded-lg border border-accent/25 bg-card">
        <div className="border-b border-accent/15 px-4 py-5 sm:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                <ShieldCheck className="h-4 w-4" /> Resultados reais registrados pelo sistema
              </div>
              <h2 className="ranking-title text-2xl font-semibold text-foreground sm:text-3xl">Ranking de performance</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Jogadores ativos com melhor assertividade nos últimos {ACTIVE_DAYS} dias.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-md border border-border bg-background/60 px-4 py-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent/10 text-accent"><CheckCircle2 /></div>
              <div>
                <p className="ranking-title text-xl font-semibold tabular-nums text-foreground">{stats.wins}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">WINS confirmados</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)]">
          <div className="min-w-0 border-b border-border p-4 sm:p-6 lg:border-b-0 lg:border-r">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="ranking-title text-sm font-semibold text-foreground">Top 5 por assertividade</p>
                <p className="mt-1 text-xs text-muted-foreground">Mínimo de 5 operações concluídas</p>
              </div>
              <Trophy className="h-5 w-5 text-warning" />
            </div>

            {stats.ranking.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há jogadores com operações suficientes.</p>
            ) : (
              <div className="space-y-2">
                {stats.ranking.map((user, index) => (
                  <Button
                    key={user.userId}
                    variant="ghost"
                    onClick={() => setSelectedUserId(user.userId)}
                    className={cn(
                      'ranking-row h-auto w-full justify-start whitespace-normal border px-3 py-3 text-left hover:bg-accent/5 sm:px-4',
                      index === 0 ? 'border-warning/35 bg-warning/5' : 'border-border bg-background/35',
                    )}
                  >
                    <RankBadge rank={index + 1} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-foreground">{identityFor(user)}</p>
                        {index === 0 && <Crown className="h-3.5 w-3.5 text-warning" />}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {user.phone ? maskPhone(user.phone) : 'Identidade verificada'} · {user.total} operações
                      </p>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, user.assertividade)}%` }} />
                      </div>
                    </div>
                    <div className="ml-1 shrink-0 text-right">
                      <p className="ranking-title text-xl font-semibold tabular-nums text-accent">{user.assertividade.toFixed(1)}%</p>
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{user.wins} WINS</p>
                      <p className={cn('mt-1 text-[11px] font-semibold tabular-nums', user.profit >= 0 ? 'text-accent' : 'text-destructive')}>
                        {user.profit >= 0 ? '+' : ''}{formatBRL(user.profit)}
                      </p>
                    </div>
                    <ChevronRight className="ml-1 h-4 w-4 shrink-0 text-muted-foreground" />
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div className="min-w-0 p-4 sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <Layers className="h-4 w-4 text-accent" />
              <div>
                <p className="ranking-title text-sm font-semibold text-foreground">Apostas mais usadas</p>
                <p className="text-xs text-muted-foreground">Preferências dos jogadores ativos</p>
              </div>
            </div>
            <div className="space-y-4">
              {topTypes.map((type, index) => (
                <Button
                  key={type.type}
                  type="button"
                  variant="ghost"
                  onClick={() => setSelectedType(type.type)}
                  className="group block h-auto w-full whitespace-normal p-0 text-left hover:bg-transparent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="mb-1.5 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-foreground"><span className="mr-2 text-muted-foreground">0{index + 1}</span>{type.label}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">{type.total} operações · {type.wins} WINS</p>
                    </div>
                    <p className="ranking-title shrink-0 text-sm font-semibold tabular-nums text-accent">{type.assertividade.toFixed(1)}%</p>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-accent transition-all group-hover:bg-accent/80" style={{ width: `${type.share}%` }} />
                  </div>
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border bg-background/35 px-4 py-3 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>{stats.activeCount} jogadores ativos analisados · dados atualizados automaticamente</span>
          <span>Simulação com {formatBRL(chipValue)} por ficha · resultados variam</span>
        </div>
      </section>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="ranking-title flex items-center gap-2 text-base"><Wallet className="h-4 w-4 text-accent" /> Simulação de ganhos</CardTitle>
          <CardDescription>Ajuste o valor da ficha para atualizar os ganhos do ranking e dos detalhes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {CHIP_PRESETS.map(value => (
              <Button
                key={value}
                size="sm"
                variant={chipValue === value && !customValue ? 'default' : 'outline'}
                onClick={() => { setChipValue(value); setCustomValue(''); }}
                className={chipValue === value && !customValue ? 'bg-accent text-accent-foreground hover:bg-accent/90' : ''}
              >
                R$ {value}
              </Button>
            ))}
            <input
              inputMode="numeric"
              value={customValue}
              onChange={event => {
                const raw = event.target.value.replace(/\D/g, '').slice(0, 5);
                setCustomValue(raw);
                if (raw) setChipValue(Number(raw));
              }}
              placeholder="Outro valor"
              aria-label="Outro valor por ficha"
              className="h-9 w-28 rounded-md border border-input bg-background px-3 text-xs outline-none focus:border-accent"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric label="Apostado" value={formatBRL(simulation.invested)} />
            <Metric label="Retorno" value={formatBRL(simulation.returned)} />
            <Metric label="Lucro simulado" value={`${simulation.profit >= 0 ? '+' : ''}${formatBRL(simulation.profit)}`} positive={simulation.profit >= 0} />
            <Metric label="ROI simulado" value={`${simulation.roi.toFixed(1)}%`} positive={simulation.roi >= 0} />
          </div>
          <p className="text-[11px] text-muted-foreground">Exemplo ilustrativo com base nas operações registradas. Não representa promessa de ganho.</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Operações concluídas" value={String(stats.rows.length)} icon={Target} />
        <Metric label="WINS confirmados" value={String(stats.wins)} icon={CheckCircle2} positive />
        <Metric label="Assertividade geral" value={`${stats.winRate.toFixed(1)}%`} icon={Percent} positive />
        <Metric label="Jogadores ativos" value={String(stats.activeCount)} icon={Sparkles} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="ranking-title flex items-center gap-2 text-base"><BarChart3 className="h-4 w-4 text-accent" /> Evolução dos WINS</CardTitle>
          <CardDescription>Operações concluídas por dia nos últimos {ACTIVE_DAYS} dias.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.series} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="winsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.42} />
                    <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="dia" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" interval={4} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="wins" name="WINS" stroke="hsl(var(--accent))" fill="url(#winsGradient)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!selectedUser} onOpenChange={open => !open && setSelectedUserId(null)}>
        <DialogContent className="ranking-commercial max-h-[92dvh] w-[calc(100%-1.25rem)] max-w-2xl overflow-y-auto overflow-x-hidden border-accent/25 bg-background p-0">
          {selectedUser && (
            <>
              <DialogHeader className="border-b border-border bg-card px-5 py-5 text-left sm:px-6">
                <div className="flex items-center gap-3 pr-8">
                  <RankBadge rank={selectedUser.rank} large />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-accent"><ShieldCheck className="h-3.5 w-3.5" /> Perfil verificado</div>
                    <DialogTitle className="ranking-title mt-1 truncate text-xl">{identityFor(selectedUser.user)}</DialogTitle>
                    <p className="mt-1 text-xs text-muted-foreground">{selectedUser.user.phone ? maskPhone(selectedUser.user.phone) : 'Dados pessoais protegidos'}</p>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5 p-4 sm:p-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Metric label="Assertividade" value={`${selectedUser.user.assertividade.toFixed(1)}%`} positive />
                  <Metric label="WINS" value={String(selectedUser.user.wins)} positive />
                  <Metric label="Operações" value={String(selectedUser.user.total)} />
                  <Metric label="ROI simulado" value={`${selectedUser.user.roi.toFixed(1)}%`} positive={selectedUser.user.roi >= 0} />
                </div>

                <div className="rounded-lg border border-accent/25 bg-accent/5 p-4 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Ganho simulado</p>
                    <p className={cn('ranking-title mt-1 text-3xl font-semibold tabular-nums', selectedUser.user.profit >= 0 ? 'text-accent' : 'text-destructive')}>
                      {selectedUser.user.profit >= 0 ? '+' : ''}{formatBRL(selectedUser.user.profit)}
                    </p>
                  </div>
                  <div className="mt-3 text-left text-xs text-muted-foreground sm:mt-0 sm:text-right">
                    <p>{formatBRL(chipValue)} por ficha</p>
                    <p className="mt-1">Retorno de {formatBRL(selectedUser.user.returned)}</p>
                  </div>
                </div>

                <section>
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="ranking-title text-sm font-semibold">Evolução em 30 dias</h3>
                      <p className="text-xs text-muted-foreground">Assertividade e ganho acumulado</p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-accent" />
                  </div>
                  <div className="h-56 w-full rounded-lg border border-border bg-card/50 p-2">
                    {selectedUser.evolution.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={selectedUser.evolution} margin={{ top: 8, right: 2, left: -18, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                          <XAxis dataKey="dia" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                          <YAxis yAxisId="rate" domain={[0, 100]} tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                          <YAxis yAxisId="profit" orientation="right" tick={false} axisLine={false} />
                          <Tooltip contentStyle={tooltipStyle} formatter={(value: number, name: string) => name === 'Lucro' ? formatBRL(value) : `${value}%`} />
                          <Area yAxisId="rate" type="monotone" dataKey="assertividade" name="Assertividade" stroke="hsl(var(--accent))" fill="hsl(var(--accent) / 0.12)" strokeWidth={2} />
                          <Line yAxisId="profit" type="monotone" dataKey="lucro" name="Lucro" stroke="hsl(var(--warning))" strokeWidth={2} dot={false} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    ) : <div className="flex h-full items-center justify-center text-xs text-muted-foreground">Sem operações no período.</div>}
                  </div>
                </section>

                <section>
                  <h3 className="ranking-title mb-3 text-sm font-semibold">Apostas mais usadas</h3>
                  <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                    {selectedUser.types.map(type => (
                      <div key={type.type} className="flex items-center justify-between gap-3 bg-card/40 px-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-foreground">{type.label}</p>
                          <p className="mt-0.5 text-[10px] text-muted-foreground">{type.total} operações · {type.wins} WINS</p>
                        </div>
                        <p className="ranking-title shrink-0 text-base font-semibold text-accent">{type.assertividade.toFixed(1)}%</p>
                      </div>
                    ))}
                  </div>
                </section>

                <p className="text-[10px] leading-relaxed text-muted-foreground">Simulação ilustrativa baseada no histórico registrado. Resultados passados não garantem resultados futuros.</p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!typeDetail} onOpenChange={open => !open && setSelectedType(null)}>
        <DialogContent className="ranking-commercial w-[calc(100%-1.25rem)] max-w-md overflow-x-hidden border-accent/25 bg-background p-5 sm:p-6">
          <DialogHeader className="text-left">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-accent"><Layers className="h-3.5 w-3.5" /> Modalidade</div>
            <DialogTitle className="ranking-title text-xl">{typeDetail?.label}</DialogTitle>
          </DialogHeader>
          {typeDetail && (
            <div className="space-y-4">
              <div className="rounded-lg border border-accent/25 bg-accent/5 p-4 text-center">
                <p className="ranking-title text-4xl font-semibold text-accent">{typeDetail.assertividade.toFixed(1)}%</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Assertividade real</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Metric label="Operações" value={String(typeDetail.total)} />
                <Metric label="WINS" value={String(typeDetail.wins)} positive />
                <Metric label="Lucro simulado" value={`${typeDetail.sim.profit >= 0 ? '+' : ''}${formatBRL(typeDetail.sim.profit)}`} positive={typeDetail.sim.profit >= 0} />
                <Metric label="ROI simulado" value={`${typeDetail.sim.roi.toFixed(1)}%`} positive={typeDetail.sim.roi >= 0} />
              </div>
              <p className="text-[10px] text-muted-foreground">Com {formatBRL(chipValue)} por ficha. Exemplo ilustrativo, sem garantia de ganho.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const tooltipStyle = {
  backgroundColor: 'hsl(var(--popover))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 6,
  color: 'hsl(var(--popover-foreground))',
  fontSize: 11,
} as const;

function RankBadge({ rank, large = false }: { rank: number; large?: boolean }) {
  const Icon = rank === 1 ? Crown : rank <= 3 ? Medal : Trophy;
  return (
    <div className={cn(
      'ranking-title flex shrink-0 items-center justify-center rounded-md border font-semibold',
      large ? 'h-12 w-12 text-base' : 'h-9 w-9 text-sm',
      rank === 1 ? 'border-warning/40 bg-warning/10 text-warning' : rank <= 3 ? 'border-accent/25 bg-accent/5 text-accent' : 'border-border bg-muted/40 text-muted-foreground',
    )}>
      {large ? <Icon className="h-5 w-5" /> : rank}
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
  positive,
}: {
  label: string;
  value: string;
  icon?: ElementType;
  positive?: boolean;
}) {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card/55 px-3 py-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {Icon && <Icon className={cn('h-3.5 w-3.5', positive && 'text-accent')} />}{label}
      </div>
      <p className={cn('ranking-title mt-1 truncate text-lg font-semibold tabular-nums text-foreground sm:text-xl', positive === true && 'text-accent', positive === false && 'text-destructive')}>{value}</p>
    </div>
  );
}
