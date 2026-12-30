import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { BaccaratPatterns } from './BaccaratPatterns';
import { baccaratErrorText, getBaccaratAnalytics, getBaccaratAnalyticsStatus } from '@/lib/baccaratApi';

/** Relatório descritivo do histórico do Baccarat. Sem sinais, entradas ou recomendações. */
const SYMS = ['player', 'banker', 'tie'] as const;
type Sym = typeof SYMS[number];
const LABEL: Record<Sym, string> = { player: 'Jogador', banker: 'Banca', tie: 'Empate' };
const SHORT: Record<Sym, string> = { player: 'J', banker: 'B', tie: 'E' };
const BG: Record<Sym, string> = { player: 'bg-bac-player', banker: 'bg-bac-banker', tie: 'bg-muted-foreground' };
const TXT: Record<Sym, string> = { player: 'text-bac-player', banker: 'text-bac-banker', tie: 'text-muted-foreground' };

const pct = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? `${(v * 100).toFixed(1).replace('.', ',')}%` : '—');
const fmtTime = (s: number) => {
  const d = new Date(s * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

function Card({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return <section className={cn('rounded-[var(--radius-card)] bg-surface p-5 sm:p-6', className)}>
    {title && <h3 className="mb-4 text-sm font-medium text-muted-foreground">{title}</h3>}{children}
  </section>;
}

export function BaccaratAnalytics() {
  return <div className="space-y-4"><AnalyticsReport /><BaccaratPatterns /></div>;
}

function AnalyticsReport() {
  const [report, setReport] = useState<any>(null);
  const [worker, setWorker] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    const [r, w] = await Promise.allSettled([getBaccaratAnalytics(), getBaccaratAnalyticsStatus()]);
    if (r.status === 'fulfilled') {
      // Upstream may wrap the report ({report}|{data}|{latest}|{result}); unwrap to the object that has sample_size.
      let v: any = r.value;
      for (let i = 0; i < 3 && v && typeof v === 'object' && v.sample_size === undefined; i++) {
        const inner = v.report ?? v.data ?? v.latest ?? v.result ?? v.analytics;
        if (!inner || typeof inner !== 'object') break;
        v = inner;
      }
      console.info('[baccarat analytics] keys', Object.keys(r.value ?? {}), '→', Object.keys(v ?? {}));
      setReport(v); setErr(null);
    } else { console.error('[baccarat analytics] erro', r.reason); setErr((r.reason as Error).message); }
    if (w.status === 'fulfilled') setWorker(w.value);
    setLoading(false);
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 60_000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  if (loading) return <div className="space-y-4">
    <Skeleton className="h-24 w-full rounded-2xl" />
    <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
    <Skeleton className="h-56 w-full rounded-2xl" />
  </div>;

  const insufficient = !report || report.status === 'no_data' || report.status === 'insufficient_data';
  const workerLine = <WorkerLine worker={worker} now={now} />;

  if (err && !report) return <div className="space-y-4"><Card><p className="text-sm text-destructive">{baccaratErrorText(err)}</p></Card>{workerLine}</div>;
  if (insufficient) return <div className="space-y-4"><Card><p className="text-sm text-muted-foreground">Amostra insuficiente — aguardando mais rodadas</p></Card>{workerLine}</div>;

  const ageS = typeof report.generated_at === 'number' ? (now / 1000 - report.generated_at) : Infinity;
  const fresh = ageS < 180;
  const counts = report.counts ?? {};
  const props = report.proportions ?? {};
  const total = SYMS.reduce((s, k) => s + (Number(counts[k]) || 0), 0);
  const trans = new Map<string, number | null>();
  for (const t of report.transitions ?? []) trans.set(`${t.from}>${t.to}`, typeof t.proportion === 'number' ? t.proportion : null);
  const streak = report.last_open_streak;
  const q = report.quality ?? {};
  const showQuality = (q.excluded_rows ?? 0) > 0 || q.order_verified === false;

  return <div className="space-y-4">
    {/* 1. Cabeçalho */}
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">Análise do histórico</h2>
          <p className="mt-1 text-sm text-muted-foreground">Frequência observada na amostra. Dados descritivos.</p>
        </div>
        <span className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium', fresh ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning')}>
          <span className={cn('h-2 w-2 rounded-full', fresh ? 'bg-success' : 'bg-warning')} />{fresh ? 'Atualizado' : 'Antigo'}
        </span>
      </div>
      <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div><dt className="text-xs text-muted-foreground">Período analisado</dt><dd className="mt-1 font-semibold tabular-nums">#{report.first_seq} até #{report.cutoff_seq}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Amostra</dt><dd className="mt-1 font-semibold tabular-nums">{report.sample_size} rodadas</dd></div>
        <div><dt className="text-xs text-muted-foreground">Gerado em</dt><dd className="mt-1 font-semibold tabular-nums">{typeof report.generated_at === 'number' ? fmtTime(report.generated_at) : '—'}</dd></div>
      </dl>
    </Card>

    {/* 2. Frequências */}
    <Card title="Frequências observadas">
      <div className="grid gap-3 sm:grid-cols-3">
        {SYMS.map((k) => <div key={k} className="rounded-xl bg-surface-muted/50 p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><span className={cn('h-2.5 w-2.5 rounded-full', BG[k])} />{LABEL[k]}</div>
          <p className={cn('mt-2 font-display text-3xl font-semibold tabular-nums', TXT[k])}>{pct(props[k])}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{counts[k] ?? 0} rodadas</p>
        </div>)}
      </div>
      {total > 0 && <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-surface-muted" role="img" aria-label="Proporção observada">
        {SYMS.map((k) => <div key={k} className={cn('h-full', BG[k])} style={{ width: `${((Number(counts[k]) || 0) / total) * 100}%` }} />)}
      </div>}
    </Card>

    {/* 3. Matriz de transição */}
    <Card title="Matriz de transição">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] text-sm">
          <thead><tr><th className="p-2 text-left text-xs font-normal text-muted-foreground">Anterior → Seguinte</th>
            {SYMS.map((k) => <th key={k} className={cn('p-2 text-center text-xs font-medium', TXT[k])}>{LABEL[k]}</th>)}</tr></thead>
          <tbody>{SYMS.map((from) => <tr key={from} className="border-t border-surface-line">
            <th className={cn('p-2 text-left text-xs font-medium', TXT[from])}>{LABEL[from]}</th>
            {SYMS.map((to) => { const v = trans.get(`${from}>${to}`); return <td key={to} className={cn('p-2 text-center tabular-nums', from === to && 'bg-surface-muted/60 font-semibold')}>{v == null ? '—' : pct(v)}</td>; })}
          </tr>)}</tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Leitura: dado que saiu X, saiu Y em Z% das vezes seguintes</p>
    </Card>

    {/* 4. Sequência atual */}
    {streak && SYMS.includes(streak.symbol) && <Card>
      <div className="flex items-center gap-4">
        <span className={cn('flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-bac-ink', BG[streak.symbol as Sym])}>{SHORT[streak.symbol as Sym]}</span>
        <div><p className="text-xs text-muted-foreground">No histórico</p><p className="font-display text-xl font-semibold">Sequência atual: {streak.length}× {LABEL[streak.symbol as Sym]}</p></div>
      </div>
    </Card>}

    {/* 5. Distribuição de sequências */}
    <Card title="Distribuição de sequências">
      <div className="grid gap-6 sm:grid-cols-3">
        {SYMS.map((k) => {
          const buckets = [0, 0, 0, 0];
          for (const s of report.streak_distribution ?? []) if (s.symbol === k && s.length >= 1) buckets[Math.min(s.length, 4) - 1] += Number(s.count) || 0;
          const max = Math.max(...buckets, 1);
          return <div key={k}>
            <p className={cn('mb-3 text-sm font-medium', TXT[k])}>{LABEL[k]}</p>
            <div className="space-y-2">{buckets.map((c, i) => <div key={i} className="flex items-center gap-2 text-xs">
              <span className="w-6 text-muted-foreground tabular-nums">{i === 3 ? '4+' : i + 1}</span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-surface-muted"><div className={cn('h-full rounded-full', BG[k])} style={{ width: `${(c / max) * 100}%` }} /></div>
              <span className="w-8 text-right tabular-nums">{c}</span>
            </div>)}</div>
          </div>;
        })}
      </div>
    </Card>

    {/* 6. Qualidade */}
    {showQuality && <div className="flex gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-1">
        {(q.excluded_rows ?? 0) > 0 && <p>{q.excluded_rows} rodadas excluídas da análise</p>}
        {q.order_verified === false && <p>Ordenação por ingestão — não verificada pelo provedor</p>}
      </div>
    </div>}

    {/* 7. Worker */}
    {workerLine}
  </div>;
}

function WorkerLine({ worker, now }: { worker: any; now: number }) {
  if (!worker) return <p className="text-xs text-muted-foreground">Worker: sem informação</p>;
  const last = worker.last_run_at ?? worker.last_success_at ?? worker.generated_at;
  const ago = typeof last === 'number' ? Math.max(0, Math.round(now / 1000 - last)) : null;
  const isErr = worker.status === 'error';
  return <div className="text-xs">
    <p className="text-muted-foreground">Worker: {isErr ? 'erro' : 'ativo'}{ago != null && ` · última análise há ${ago}s`}</p>
    {isErr && worker.last_error && <p className="mt-1 text-destructive">{String(worker.last_error)}</p>}
  </div>;
}
