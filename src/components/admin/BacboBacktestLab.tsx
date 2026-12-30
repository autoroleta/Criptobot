import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import type { BacboResultado, BacboOutcome } from '@/hooks/useBacboResults';
import { Download, FlaskConical, Info, Table2, Layers3, Clock, ShieldCheck, Dices } from 'lucide-react';

type Sym = 'B' | 'P' | 'T';

const SYM: Record<BacboOutcome, Sym> = { Banker: 'B', Player: 'P', Tie: 'T' };
const SYM_LABEL: Record<Sym, string> = { B: 'Banker', P: 'Player', T: 'Tie' };
const SYM_TONE: Record<Sym, string> = { B: 'text-violet-400', P: 'text-blue-400', T: 'text-green-400' };

const pct = (v: number, total: number) => (total > 0 ? (v / total) * 100 : 0);
const fmt = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '0.0');

/** Intervalo de confiança de 95% (Wilson score). */
function wilson(successes: number, n: number): [number, number] {
  if (n <= 0) return [0, 0];
  const z = 1.96;
  const p = successes / n;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const s = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - s) / d) * 100, Math.min(1, (c + s) / d) * 100];
}

function entropy(counts: number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  let h = 0;
  for (const c of counts) {
    if (c <= 0) continue;
    const p = c / total;
    h -= p * Math.log2(p);
  }
  return h;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function sampleBadge(n: number) {
  if (n < 30) return { label: 'Amostra baixa', tone: 'bg-violet-500/15 text-violet-400 border-violet-500/30' };
  if (n < 100) return { label: 'Amostra moderada', tone: 'bg-amber-500/15 text-amber-400 border-amber-500/30' };
  if (n < 500) return { label: 'Amostra boa', tone: 'bg-blue-500/15 text-blue-400 border-blue-500/30' };
  return { label: 'Amostra robusta', tone: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' };
}

function csvCell(v: unknown): string {
  const s = v == null ? '' : String(v);
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function Card({ title, icon, children, className }: { title?: string; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-border bg-muted/10 p-4 space-y-3', className)}>
      {title && (
        <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          {icon} {title}
        </p>
      )}
      {children}
    </div>
  );
}

interface NGram {
  pattern: string;
  size: number;
  occurrences: number;
  possible: number;
  next: Record<Sym, number>;
  nextTotal: number;
  entropy: number;
  indices: number[];
}

export function BacboBacktestLab({ results }: { results: BacboResultado[] }) {
  const [size, setSize] = useState<number>(3);
  const [minOcc, setMinOcc] = useState<number>(10);
  const [includeTie, setIncludeTie] = useState<boolean>(true);
  const [selected, setSelected] = useState<string | null>(null);

  // Ordem cronológica (o hook entrega mais recente primeiro).
  const chrono = useMemo(() => [...results].slice().reverse(), [results]);

  // Sequência de símbolos usada nas análises de padrão (respeita o filtro de Tie).
  const seq = useMemo<Sym[]>(
    () => chrono.map(r => SYM[r.resultado]).filter(s => (includeTie ? true : s !== 'T')),
    [chrono, includeTie],
  );

  const summary = useMemo(() => {
    const all = chrono.map(r => SYM[r.resultado]);
    const total = all.length;
    const banker = all.filter(s => s === 'B').length;
    const player = all.filter(s => s === 'P').length;
    const tie = all.filter(s => s === 'T').length;

    // Streaks de B/P ignorando Tie (o Tie não quebra a sequência).
    const noTie = all.filter(s => s !== 'T');
    const runsB: number[] = [];
    const runsP: number[] = [];
    let cur: Sym | null = null;
    let len = 0;
    for (const s of noTie) {
      if (s === cur) len++;
      else {
        if (cur === 'B') runsB.push(len);
        if (cur === 'P') runsP.push(len);
        cur = s;
        len = 1;
      }
    }
    if (cur === 'B') runsB.push(len);
    if (cur === 'P') runsP.push(len);

    let alternations = 0;
    let repetitions = 0;
    for (let i = 1; i < noTie.length; i++) {
      if (noTie[i] === noTie[i - 1]) repetitions++;
      else alternations++;
    }

    let tieIsolated = 0;
    let tieInRun = 0;
    for (let i = 0; i < all.length; i++) {
      if (all[i] !== 'T') continue;
      const neighbourTie = all[i - 1] === 'T' || all[i + 1] === 'T';
      if (neighbourTie) tieInRun++;
      else tieIsolated++;
    }

    const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

    return {
      total, banker, player, tie,
      first: chrono[0]?.created_at ?? null,
      last: chrono[chrono.length - 1]?.created_at ?? null,
      maxB: runsB.length ? Math.max(...runsB) : 0,
      maxP: runsP.length ? Math.max(...runsP) : 0,
      avgB: avg(runsB), medB: median(runsB),
      avgP: avg(runsP), medP: median(runsP),
      alternations, repetitions, tieIsolated, tieInRun,
      runsB, runsP, all, noTie,
    };
  }, [chrono]);

  const transitions = useMemo(() => {
    const base: Sym[] = includeTie ? ['B', 'P', 'T'] : ['B', 'P'];
    const m: Record<string, Record<Sym, number>> = {};
    for (const s of base) m[s] = { B: 0, P: 0, T: 0 };
    for (let i = 1; i < seq.length; i++) m[seq[i - 1]][seq[i]]++;
    return { base, m };
  }, [seq, includeTie]);

  const ngrams = useMemo<NGram[]>(() => {
    const map = new Map<string, NGram>();
    const possible = Math.max(0, seq.length - size);
    for (let i = 0; i + size < seq.length; i++) {
      const key = seq.slice(i, i + size).join('');
      let g = map.get(key);
      if (!g) {
        g = { pattern: key, size, occurrences: 0, possible, next: { B: 0, P: 0, T: 0 }, nextTotal: 0, entropy: 0, indices: [] };
        map.set(key, g);
      }
      g.occurrences++;
      g.next[seq[i + size]]++;
      g.nextTotal++;
      g.indices.push(i);
    }
    const list = [...map.values()];
    for (const g of list) g.entropy = entropy([g.next.B, g.next.P, g.next.T]);
    return list
      .filter(g => g.occurrences >= minOcc)
      .sort((a, b) => b.occurrences - a.occurrences);
  }, [seq, size, minOcc]);

  const selectedGram = useMemo(() => ngrams.find(g => g.pattern === selected) ?? null, [ngrams, selected]);

  /** Estabilidade cronológica em 4 quartis da amostra. */
  const quartiles = useMemo(() => {
    if (!selectedGram) return null;
    const bounds = [0, 1, 2, 3].map(q => Math.floor((seq.length * q) / 4));
    bounds.push(seq.length);
    const blocks = [0, 1, 2, 3].map(q => {
      const start = bounds[q];
      const end = bounds[q + 1];
      const idxs = selectedGram.indices.filter(i => i >= start && i < end);
      const next: Record<Sym, number> = { B: 0, P: 0, T: 0 };
      for (const i of idxs) next[seq[i + size]]++;
      const n = idxs.length;
      return { q: q + 1, n, next, bShare: pct(next.B, n), pShare: pct(next.P, n) };
    });
    const valid = blocks.filter(b => b.n >= 5);
    let verdict: 'estavel' | 'variavel' | 'insuficiente' = 'insuficiente';
    if (valid.length >= 3) {
      const shares = valid.map(b => b.bShare);
      const spread = Math.max(...shares) - Math.min(...shares);
      verdict = spread <= 15 ? 'estavel' : 'variavel';
    }
    return { blocks, verdict };
  }, [selectedGram, seq, size]);

  const windows = useMemo(() => {
    const all = summary.all;
    const sizes = [50, 100, 200, 500, 1000];
    const totalDist = {
      B: pct(summary.banker, summary.total),
      P: pct(summary.player, summary.total),
      T: pct(summary.tie, summary.total),
    };
    const rows = sizes
      .filter(s => s <= all.length)
      .map(s => {
        const slice = all.slice(-s);
        const b = slice.filter(x => x === 'B').length;
        const p = slice.filter(x => x === 'P').length;
        const t = slice.filter(x => x === 'T').length;
        return {
          label: `Últimas ${s}`,
          n: slice.length,
          B: pct(b, slice.length), P: pct(p, slice.length), T: pct(t, slice.length),
          dB: pct(b, slice.length) - totalDist.B,
          dP: pct(p, slice.length) - totalDist.P,
          dT: pct(t, slice.length) - totalDist.T,
        };
      });
    rows.push({ label: 'Total', n: all.length, ...totalDist, dB: 0, dP: 0, dT: 0 });
    return rows;
  }, [summary]);

  const streaks = useMemo(() => {
    const buckets = ['1x', '2x', '3x', '4x', '5x', '6x', '7+'];
    const bucketOf = (n: number) => (n >= 7 ? '7+' : `${n}x`);
    const count = (runs: number[]) => {
      const out: Record<string, number> = Object.fromEntries(buckets.map(b => [b, 0]));
      runs.forEach(r => { out[bucketOf(r)]++; });
      return out;
    };
    // O que aconteceu logo após o término de cada sequência (histórico).
    const after: Record<string, { B: number; P: number; total: number }> = Object.fromEntries(
      buckets.map(b => [b, { B: 0, P: 0, total: 0 }]),
    );
    const noTie = summary.noTie;
    let cur: Sym | null = null;
    let len = 0;
    for (let i = 0; i < noTie.length; i++) {
      const s = noTie[i];
      if (s === cur) len++;
      else {
        if (cur) {
          const b = bucketOf(len);
          after[b][s === 'B' ? 'B' : 'P']++;
          after[b].total++;
        }
        cur = s;
        len = 1;
      }
    }
    return { buckets, banker: count(summary.runsB), player: count(summary.runsP), after };
  }, [summary]);

  const scores = useMemo(() => {
    const withScore = chrono.filter(r => r.banker_total != null && r.player_total != null);
    if (!withScore.length) return null;
    const totals = (side: 'banker_total' | 'player_total') => {
      const dist: Record<number, number> = {};
      for (let t = 2; t <= 12; t++) dist[t] = 0;
      withScore.forEach(r => { const v = r[side] as number; if (v >= 2 && v <= 12) dist[v]++; });
      return dist;
    };
    const diffs: Record<number, number> = {};
    let doubles = 0;
    withScore.forEach(r => {
      const d = Math.abs((r.banker_total as number) - (r.player_total as number));
      diffs[d] = (diffs[d] ?? 0) + 1;
      const bd = r.banker_dice, pd = r.player_dice;
      if ((bd && bd.length === 2 && bd[0] === bd[1]) || (pd && pd.length === 2 && pd[0] === pd[1])) doubles++;
    });
    return { n: withScore.length, banker: totals('banker_total'), player: totals('player_total'), diffs, doubles };
  }, [chrono]);

  const badge = sampleBadge(summary.total);

  const exportCsv = () => {
    const lines: string[][] = [];
    lines.push(['secao', 'chave', 'metrica', 'valor']);
    lines.push(['resumo', 'total', 'amostras', String(summary.total)]);
    (['B', 'P', 'T'] as Sym[]).forEach(s => {
      const v = s === 'B' ? summary.banker : s === 'P' ? summary.player : summary.tie;
      lines.push(['resumo', SYM_LABEL[s], 'ocorrencias', String(v)]);
      lines.push(['resumo', SYM_LABEL[s], 'percentual', fmt(pct(v, summary.total), 2)]);
    });
    lines.push(['resumo', 'Banker', 'maior_sequencia', String(summary.maxB)]);
    lines.push(['resumo', 'Player', 'maior_sequencia', String(summary.maxP)]);
    lines.push(['resumo', 'Banker', 'media_sequencia', fmt(summary.avgB, 2)]);
    lines.push(['resumo', 'Player', 'media_sequencia', fmt(summary.avgP, 2)]);
    lines.push(['resumo', 'geral', 'alternancias', String(summary.alternations)]);
    lines.push(['resumo', 'geral', 'repeticoes', String(summary.repetitions)]);

    transitions.base.forEach(from => {
      (['B', 'P', 'T'] as Sym[]).forEach(to => {
        const c = transitions.m[from][to];
        const tot = transitions.m[from].B + transitions.m[from].P + transitions.m[from].T;
        lines.push(['transicao_historica', `${SYM_LABEL[from]}->${SYM_LABEL[to]}`, 'ocorrencias', String(c)]);
        lines.push(['transicao_historica', `${SYM_LABEL[from]}->${SYM_LABEL[to]}`, 'percentual', fmt(pct(c, tot), 2)]);
      });
    });

    lines.push([]);
    lines.push(['padrao', 'ocorrencias', 'perc_amostra', 'seguinte_B', 'seguinte_P', 'seguinte_T', 'entropia_bits']);
    ngrams.forEach(g => {
      lines.push([
        g.pattern, String(g.occurrences), fmt(pct(g.occurrences, g.possible), 2),
        String(g.next.B), String(g.next.P), String(g.next.T), fmt(g.entropy, 3),
      ]);
    });

    lines.push([]);
    lines.push(['janela', 'amostras', 'perc_B', 'perc_P', 'perc_T', 'desvio_B_pp', 'desvio_P_pp', 'desvio_T_pp']);
    windows.forEach(w => {
      lines.push([w.label, String(w.n), fmt(w.B, 2), fmt(w.P, 2), fmt(w.T, 2), fmt(w.dB, 2), fmt(w.dP, 2), fmt(w.dT, 2)]);
    });

    const csv = lines.map(row => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bacbo-backtest-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dt = (v: string | null) => (v ? new Date(v).toLocaleString('pt-BR') : '--');

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-muted/10 p-4 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-primary" /> BacBo Backtest Lab
          </h3>
          <p className="text-xs text-muted-foreground">Análise histórica de padrões e estabilidade estatística</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn('text-[10px] px-2 py-1 rounded-full border font-medium', badge.tone)}>{badge.label} · {summary.total}</span>
          <button
            onClick={exportCsv}
            className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-muted/40 transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300 flex items-center gap-2">
        <Info className="w-3.5 h-3.5 shrink-0" />
        Pesquisa histórica — não prevê a próxima rodada.
      </div>

      {summary.total === 0 ? (
        <Card><p className="text-sm text-muted-foreground">Sem dados históricos suficientes para análise.</p></Card>
      ) : (
        <>
          {/* 1 — Resumo */}
          <Card title="Resumo estatístico do período" icon={<Table2 className="w-3.5 h-3.5" />}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              {(['B', 'P', 'T'] as Sym[]).map(s => {
                const v = s === 'B' ? summary.banker : s === 'P' ? summary.player : summary.tie;
                const [lo, hi] = wilson(v, summary.total);
                return (
                  <div key={s} className="rounded-lg border border-border p-3 space-y-0.5">
                    <p className={cn('text-[10px] uppercase tracking-wider', SYM_TONE[s])}>{SYM_LABEL[s]}</p>
                    <p className="font-mono font-bold text-lg">{v} · {fmt(pct(v, summary.total))}%</p>
                    <p className="text-[10px] text-muted-foreground font-mono">IC95%: {fmt(lo)}–{fmt(hi)}%</p>
                  </div>
                );
              })}
              <div className="rounded-lg border border-border p-3 space-y-0.5">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Período</p>
                <p className="font-mono text-[11px]">{dt(summary.first)}</p>
                <p className="font-mono text-[11px]">{dt(summary.last)}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              {[
                ['Maior seq. Banker', `${summary.maxB}x`],
                ['Maior seq. Player', `${summary.maxP}x`],
                ['Média seq. Banker', `${fmt(summary.avgB, 2)}`],
                ['Mediana seq. Banker', `${fmt(summary.medB, 1)}`],
                ['Média seq. Player', `${fmt(summary.avgP, 2)}`],
                ['Mediana seq. Player', `${fmt(summary.medP, 1)}`],
                ['Alternâncias BP/PB', `${summary.alternations}`],
                ['Repetições BB/PP', `${summary.repetitions}`],
                ['Tie isolado', `${summary.tieIsolated}`],
                ['Tie em sequência', `${summary.tieInRun}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-border p-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</p>
                  <p className="font-mono font-bold">{v}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* 2 — Matriz de transição */}
          <Card title="Transição histórica" icon={<Layers3 className="w-3.5 h-3.5" />}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-muted-foreground text-left">
                    <th className="py-1.5 pr-3 font-medium">Após</th>
                    {(['B', 'P', 'T'] as Sym[]).map(s => <th key={s} className="py-1.5 pr-3 font-medium">{SYM_LABEL[s]}</th>)}
                    <th className="py-1.5 font-medium">Amostra</th>
                  </tr>
                </thead>
                <tbody>
                  {transitions.base.map(from => {
                    const row = transitions.m[from];
                    const tot = row.B + row.P + row.T;
                    return (
                      <tr key={from} className="border-t border-border/60">
                        <td className={cn('py-1.5 pr-3 font-medium', SYM_TONE[from])}>{SYM_LABEL[from]}</td>
                        {(['B', 'P', 'T'] as Sym[]).map(to => (
                          <td key={to} className="py-1.5 pr-3 font-mono">{row[to]} · {fmt(pct(row[to], tot))}%</td>
                        ))}
                        <td className="py-1.5 font-mono text-muted-foreground">{tot}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-[10px] text-muted-foreground">Distribuição observada no histórico; não descreve eventos futuros.</p>
          </Card>

          {/* 3 — Explorador de padrões */}
          <Card title="Explorador de padrões (n-grams)" icon={<Table2 className="w-3.5 h-3.5" />}>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">Tamanho:</span>
                {[2, 3, 4, 5, 6].map(s => (
                  <button key={s} onClick={() => { setSize(s); setSelected(null); }}
                    className={cn('px-2 py-1 rounded border border-border font-mono', size === s ? 'bg-primary/20 text-primary border-primary/40' : 'hover:bg-muted/40')}>
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">Mín. ocorrências:</span>
                {[5, 10, 20, 30, 50].map(m => (
                  <button key={m} onClick={() => setMinOcc(m)}
                    className={cn('px-2 py-1 rounded border border-border font-mono', minOcc === m ? 'bg-primary/20 text-primary border-primary/40' : 'hover:bg-muted/40')}>
                    {m}
                  </button>
                ))}
              </div>
              <button onClick={() => { setIncludeTie(v => !v); setSelected(null); }}
                className={cn('px-2 py-1 rounded border border-border', includeTie ? 'bg-green-500/15 text-green-400 border-green-500/30' : 'hover:bg-muted/40')}>
                {includeTie ? 'Com Tie' : 'Sem Tie'}
              </button>
            </div>

            {ngrams.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum padrão atinge o mínimo de ocorrências nesta amostra.</p>
            ) : (
              <div className="overflow-x-auto max-h-[380px]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-card">
                    <tr className="text-muted-foreground text-left">
                      <th className="py-1.5 pr-3 font-medium">Padrão</th>
                      <th className="py-1.5 pr-3 font-medium">Ocorr.</th>
                      <th className="py-1.5 pr-3 font-medium">% amostra</th>
                      <th className="py-1.5 pr-3 font-medium">Evento seguinte (histórico)</th>
                      <th className="py-1.5 pr-3 font-medium">Entropia</th>
                      <th className="py-1.5 font-medium">n</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ngrams.map(g => (
                      <tr key={g.pattern}
                        onClick={() => setSelected(g.pattern === selected ? null : g.pattern)}
                        className={cn('border-t border-border/60 cursor-pointer hover:bg-muted/20', selected === g.pattern && 'bg-primary/10')}>
                        <td className="py-1.5 pr-3 font-mono font-bold tracking-widest">{g.pattern}</td>
                        <td className="py-1.5 pr-3 font-mono">{g.occurrences}</td>
                        <td className="py-1.5 pr-3 font-mono">{fmt(pct(g.occurrences, g.possible))}%</td>
                        <td className="py-1.5 pr-3 font-mono">
                          <span className="text-violet-400">B {fmt(pct(g.next.B, g.nextTotal))}%</span>{' · '}
                          <span className="text-blue-400">P {fmt(pct(g.next.P, g.nextTotal))}%</span>{' · '}
                          <span className="text-green-400">T {fmt(pct(g.next.T, g.nextTotal))}%</span>
                        </td>
                        <td className="py-1.5 pr-3 font-mono">{fmt(g.entropy, 2)} bits</td>
                        <td className="py-1.5 font-mono text-muted-foreground">
                          {g.nextTotal}
                          {g.nextTotal < 30 && <span className="ml-1 text-amber-400">⚠</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-[10px] text-muted-foreground">
              Ordenado por número de ocorrências. ⚠ indica amostra pequena (n &lt; 30). Nenhuma linha representa recomendação.
            </p>
          </Card>

          {/* 7 — Estabilidade */}
          <Card title="Validação anti-overfitting (quartis cronológicos)" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
            <p className="text-[11px] text-muted-foreground">
              A amostra é dividida em 4 blocos cronológicos iguais. Um padrão é considerado
              <span className="text-emerald-400"> estável</span> quando aparece com pelo menos 5 ocorrências em 3+ quartis
              e a variação da fatia de Banker seguinte entre esses quartis fica dentro de 15 pontos percentuais;
              caso contrário é <span className="text-amber-400">variável</span>. Isso não é recomendação de aposta.
            </p>
            {!selectedGram || !quartiles ? (
              <p className="text-xs text-muted-foreground">Selecione um padrão na tabela acima para avaliar sua estabilidade.</p>
            ) : (
              <>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-bold tracking-widest">{selectedGram.pattern}</span>
                  <span className={cn('px-2 py-0.5 rounded-full border text-[10px]',
                    quartiles.verdict === 'estavel' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : quartiles.verdict === 'variavel' ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                        : 'bg-muted text-muted-foreground border-border')}>
                    {quartiles.verdict === 'estavel' ? 'Estável' : quartiles.verdict === 'variavel' ? 'Variável' : 'Amostra insuficiente'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-muted-foreground text-left">
                        <th className="py-1.5 pr-3 font-medium">Quartil</th>
                        <th className="py-1.5 pr-3 font-medium">Ocorr.</th>
                        <th className="py-1.5 pr-3 font-medium">Banker seguinte</th>
                        <th className="py-1.5 pr-3 font-medium">Player seguinte</th>
                        <th className="py-1.5 font-medium">Tie seguinte</th>
                      </tr>
                    </thead>
                    <tbody>
                      {quartiles.blocks.map(b => (
                        <tr key={b.q} className="border-t border-border/60">
                          <td className="py-1.5 pr-3 font-mono">Q{b.q}</td>
                          <td className="py-1.5 pr-3 font-mono">{b.n}</td>
                          <td className="py-1.5 pr-3 font-mono text-violet-400">{b.next.B} · {fmt(pct(b.next.B, b.n))}%</td>
                          <td className="py-1.5 pr-3 font-mono text-blue-400">{b.next.P} · {fmt(pct(b.next.P, b.n))}%</td>
                          <td className="py-1.5 font-mono text-green-400">{b.next.T} · {fmt(pct(b.next.T, b.n))}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>

          {/* 4 — Sequências */}
          <Card title="Análise de sequências" icon={<Layers3 className="w-3.5 h-3.5" />}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-muted-foreground text-left">
                    <th className="py-1.5 pr-3 font-medium">Tamanho</th>
                    <th className="py-1.5 pr-3 font-medium">Seq. Banker</th>
                    <th className="py-1.5 pr-3 font-medium">Seq. Player</th>
                    <th className="py-1.5 font-medium">Após o término (histórico)</th>
                  </tr>
                </thead>
                <tbody>
                  {streaks.buckets.map(b => {
                    const a = streaks.after[b];
                    return (
                      <tr key={b} className="border-t border-border/60">
                        <td className="py-1.5 pr-3 font-mono">{b}</td>
                        <td className="py-1.5 pr-3 font-mono text-violet-400">{streaks.banker[b]}</td>
                        <td className="py-1.5 pr-3 font-mono text-blue-400">{streaks.player[b]}</td>
                        <td className="py-1.5 font-mono text-muted-foreground">
                          {a.total > 0 ? `B ${fmt(pct(a.B, a.total))}% · P ${fmt(pct(a.P, a.total))}% (n=${a.total})` : '--'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-[10px] text-muted-foreground">Sequências calculadas em ordem cronológica, ignorando Tie como quebra.</p>
          </Card>

          {/* 5 — Janelas temporais */}
          <Card title="Janelas temporais" icon={<Clock className="w-3.5 h-3.5" />}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-muted-foreground text-left">
                    <th className="py-1.5 pr-3 font-medium">Janela</th>
                    <th className="py-1.5 pr-3 font-medium">n</th>
                    <th className="py-1.5 pr-3 font-medium">Banker</th>
                    <th className="py-1.5 pr-3 font-medium">Player</th>
                    <th className="py-1.5 font-medium">Tie</th>
                  </tr>
                </thead>
                <tbody>
                  {windows.map(w => (
                    <tr key={w.label} className="border-t border-border/60">
                      <td className="py-1.5 pr-3">{w.label}</td>
                      <td className="py-1.5 pr-3 font-mono text-muted-foreground">{w.n}</td>
                      <td className="py-1.5 pr-3 font-mono text-violet-400">{fmt(w.B)}% <span className="text-muted-foreground">({w.dB >= 0 ? '+' : ''}{fmt(w.dB)} pp)</span></td>
                      <td className="py-1.5 pr-3 font-mono text-blue-400">{fmt(w.P)}% <span className="text-muted-foreground">({w.dP >= 0 ? '+' : ''}{fmt(w.dP)} pp)</span></td>
                      <td className="py-1.5 font-mono text-green-400">{fmt(w.T)}% <span className="text-muted-foreground">({w.dT >= 0 ? '+' : ''}{fmt(w.dT)} pp)</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[10px] text-muted-foreground">Variação estatística observada em relação ao histórico total.</p>
          </Card>

          {/* Placares */}
          <Card title="Placares históricos" icon={<Dices className="w-3.5 h-3.5" />}>
            {!scores ? (
              <p className="text-[11px] text-muted-foreground">Placares numéricos ainda não disponíveis na captura.</p>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-[10px] text-muted-foreground">Amostra com placar: {scores.n} rodadas · doubles: {scores.doubles} ({fmt(pct(scores.doubles, scores.n))}%)</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-muted-foreground text-left">
                        <th className="py-1.5 pr-3 font-medium">Total</th>
                        <th className="py-1.5 pr-3 font-medium">Banker</th>
                        <th className="py-1.5 font-medium">Player</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: 11 }, (_, i) => i + 2).map(t => (
                        <tr key={t} className="border-t border-border/60">
                          <td className="py-1 pr-3 font-mono">{t}</td>
                          <td className="py-1 pr-3 font-mono text-violet-400">{scores.banker[t]} · {fmt(pct(scores.banker[t], scores.n))}%</td>
                          <td className="py-1 font-mono text-blue-400">{scores.player[t]} · {fmt(pct(scores.player[t], scores.n))}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(scores.diffs).sort((a, b) => Number(a[0]) - Number(b[0])).map(([d, c]) => (
                    <span key={d} className="px-2 py-1 rounded border border-border font-mono text-[10px]">
                      dif {d}: {c} · {fmt(pct(c, scores.n))}%
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
