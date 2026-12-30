import { useMemo, useState } from 'react';
import { CalendarRange, ChevronDown, Minus, Plus, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CRASH_GAME_LABELS, type CrashGame } from '@/lib/crashBets';
import { groupCrashOperations, opKey, type CrashOpRow, type StratLite } from '@/lib/crashOps';
import { cn } from '@/lib/utils';

const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${money(Math.abs(v))}`;
const fx = (v: number) => `${Number(v).toFixed(2)}x`;
const gameLabel = (g: string) => CRASH_GAME_LABELS[g as CrashGame] ?? g;
const when = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });

export type HStatus = 'running' | 'won' | 'tie' | 'lost' | 'interrupted' | 'blocked';
export type HEntry = { id: string; slot: number; gale_step: number; stake: number; auto_cash_out: number; crash?: number | null; result?: 'win' | 'loss' | null; profit: number; created_at: string; note?: string };
export type HGroup = { key: string; strategy_id: string | null; name: string; game: string; slot: number; status: HStatus; profit: number; inPlay: number; started_at: string; real: boolean; entries: HEntry[] };
type HStrat = StratLite & { name: string; pattern?: { label: string }[] };

const TABS: { k: 'all' | HStatus; label: string }[] = [
  { k: 'all', label: 'Todas' }, { k: 'running', label: 'Em andamento' }, { k: 'won', label: 'Ganhou' }, { k: 'tie', label: 'Empate' },
  { k: 'lost', label: 'Perdeu' }, { k: 'interrupted', label: 'Interrompida' }, { k: 'blocked', label: 'Bloqueada' },
];
const TONE: Record<HStatus, string> = {
  running: 'bg-crash-mid/15 text-crash-mid', won: 'bg-success/15 text-success', tie: 'bg-muted text-foreground', lost: 'bg-destructive/15 text-destructive',
  interrupted: 'bg-muted text-muted-foreground', blocked: 'bg-warning/15 text-warning',
};

/** Demo: agrupa entradas + gales já liquidadas. */
export function demoGroups(ops: CrashOpRow[], strats: StratLite[]): HGroup[] {
  return groupCrashOperations(ops, strats).map((g) => ({
    key: g.key, strategy_id: g.strategy_id, name: g.strategy_name, game: g.game, slot: g.slot, status: g.status, profit: g.profit, real: false,
    inPlay: +g.entries.reduce((a, e) => a + Number(e.stake), 0).toFixed(2), started_at: g.started_at,
    entries: g.entries.map((e) => ({ id: e.id, slot: e.slot, gale_step: e.gale_step, stake: Number(e.stake), auto_cash_out: Number(e.auto_cash_out), crash: e.crash, result: e.result, profit: Number(e.profit), created_at: e.created_at })),
  }));
}

export type RealRow = { id: string; strategy_id?: string | null; slot?: number; strategy_name: string | null; game: string; gale_step: number; stake: number; auto_cash_out: number; status: string; crash: number | null; result: string | null; profit: number | null; created_at: string };
const OPEN = ['claimed', 'sending', 'sent', 'queued'];
const BLOCKED = ['uncertain', 'review', 'rejected', 'unsent', 'unfunded'];

/** Real: mesma regra de agrupamento (gale 0 abre a operação). */
export function realGroups(ops: RealRow[], labels: Record<string, string>): HGroup[] {
  const asc = [...ops].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.gale_step - b.gale_step);
  const open = new Map<string, HGroup>(); const out: HGroup[] = [];
  for (const o of asc) {
    const k = opKey({ ...o, strategy_id: o.strategy_id ?? null });
    let g = open.get(k);
    if (!g || o.gale_step === 0) {
      g = { key: o.id, strategy_id: o.strategy_id ?? null, name: o.strategy_name ?? '—', game: o.game, slot: o.slot ?? 0, status: 'running', profit: 0, inPlay: 0, started_at: o.created_at, real: true, entries: [] };
      open.set(k, g); out.push(g);
    }
    g.entries.push({ id: o.id, slot: o.slot ?? 0, gale_step: o.gale_step, stake: Number(o.stake), auto_cash_out: Number(o.auto_cash_out), crash: o.crash, result: (o.result as 'win' | 'loss') ?? null, profit: Number(o.profit ?? 0), created_at: o.created_at, note: o.result ? undefined : labels[o.status] ?? o.status });
    g.profit = +(g.profit + Number(o.profit ?? 0)).toFixed(2);
    g.inPlay = +(g.inPlay + Number(o.stake)).toFixed(2);
    const st = o.status;
    g.status = OPEN.includes(st) ? 'running' : BLOCKED.includes(st) ? 'blocked' : o.result === 'win' ? 'won' : o.result === 'loss' ? 'lost' : 'interrupted';
  }
  return out.reverse();
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn('rounded-2xl border border-border bg-card/80 p-4', className)}>{children}</section>;
}
function Stat({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return <div className="rounded-xl border border-border bg-background/40 p-3"><p className="text-[11px] uppercase tracking-wide text-muted-foreground">{k}</p><p className={cn('mt-1 font-mono text-lg font-bold tabular-nums', tone)}>{v}</p></div>;
}
const summarize = (gs: HGroup[]) => {
  const done = gs.filter((g) => g.status === 'won' || g.status === 'lost' || g.status === 'tie' || g.status === 'interrupted');
  const greens = gs.filter((g) => g.status === 'won').length;
  const bad = gs.filter((g) => g.status === 'lost' || g.status === 'tie').length;
  const res = +gs.reduce((a, g) => a + g.profit, 0).toFixed(2);
  return { n: gs.length, greens, bad, res, rate: done.length ? Math.round((100 * greens) / Math.max(1, greens + bad)) : 0 };
};
function SummaryCards({ gs }: { gs: HGroup[] }) {
  const s = summarize(gs);
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
    <Stat k="Operações" v={String(s.n)} /><Stat k="Greens" v={String(s.greens)} tone="text-success" /><Stat k="Perdas e empates" v={String(s.bad)} tone="text-destructive" />
    <Stat k="Resultado" v={signed(s.res)} tone={s.res >= 0 ? 'text-success' : 'text-destructive'} /><Stat k="Taxa de acerto" v={`${s.rate}%`} />
  </div>;
}

function PeriodReport({ groups }: { groups: HGroup[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(today); const [to, setTo] = useState(today);
  const sel = groups.filter((g) => { const d = new Date(g.started_at); const ld = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return ld >= from && ld <= to; });
  return <Dialog>
    <DialogTriggerButton />
    <DialogContent className="sm:max-w-2xl">
      <DialogHeader><DialogTitle>Relatório por período</DialogTitle><DialogDescription>Resumo das operações iniciadas entre as datas escolhidas.</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-3">
        <label className="space-y-1 text-xs text-muted-foreground">De<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="space-y-1 text-xs text-muted-foreground">Até<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <SummaryCards gs={sel} />
      <div className="max-h-64 space-y-1 overflow-y-auto text-xs">
        {[...new Set(sel.map((g) => g.game))].map((gm) => { const s = summarize(sel.filter((g) => g.game === gm)); return <div key={gm} className="flex justify-between rounded-lg border border-border px-3 py-1.5">
          <span className="font-semibold">{gameLabel(gm)}</span><span>{s.n} op · {s.rate}% · <b className={s.res >= 0 ? 'text-success' : 'text-destructive'}>{signed(s.res)}</b></span></div>; })}
      </div>
    </DialogContent>
  </Dialog>;
}
function DialogTriggerButton() {
  return <DialogTrigger asChild><Button size="sm" variant="outline"><CalendarRange className="mr-1 h-4 w-4" />Relatório por período</Button></DialogTrigger>;
}

function Evolution({ groups, start, sessionStart, sessionLabel, strats }: { groups: HGroup[]; start: { all: number; session: number }; sessionStart: string; sessionLabel: string; strats: HStrat[] }) {
  const [sess, setSess] = useState<'all' | 'session'>('all');
  const [scope, setScope] = useState('all');
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  const settled = useMemo(() => groups.flatMap((g) => g.entries.filter((e) => e.result).map((e) => ({ ...e, game: g.game, sid: g.strategy_id })))
    .sort((a, b) => a.created_at.localeCompare(b.created_at)), [groups]);
  const data = useMemo(() => {
    const list = settled.filter((e) => (sess === 'all' || e.created_at >= sessionStart)
      && (scope === 'all' || (scope.startsWith('g:') ? e.game === scope.slice(2) : e.sid === scope.slice(2))));
    let bal = sess === 'all' ? start.all : start.session;
    const pts = [{ t: 'Início', full: 'Início', v: +bal.toFixed(2) }];
    for (const e of list) { bal += e.profit; pts.push({ t: new Date(e.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), full: when(e.created_at), v: +bal.toFixed(2) }); }
    return pts;
  }, [settled, sess, scope, start, sessionStart]);
  const [lo, hi] = zoom ?? [0, data.length - 1];
  const view = data.slice(Math.max(0, lo), Math.min(data.length, hi + 1));
  const vals = data.map((d) => d.v);
  const zoomBy = (f: number) => {
    const span = hi - lo + 1; const ns = Math.max(5, Math.min(data.length, Math.round(span * f))); const mid = Math.round((lo + hi) / 2);
    let a = mid - Math.floor(ns / 2); a = Math.max(0, Math.min(a, data.length - ns)); setZoom(ns >= data.length ? null : [a, a + ns - 1]);
  };
  const games = [...new Set(groups.map((g) => g.game))];
  return <Card className="space-y-3">
    <div><p className="font-display text-lg font-semibold">Evolução da banca</p><p className="text-xs text-muted-foreground">Saldo após cada operação concluída.</p></div>
    <div className="flex flex-wrap items-center gap-2">
      <Select value={sess} onValueChange={(v) => { setSess(v as 'all' | 'session'); setZoom(null); }}><SelectTrigger className="w-[190px]"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">Todas as sessões</SelectItem><SelectItem value="session">{sessionLabel}</SelectItem></SelectContent></Select>
      <Select value={scope} onValueChange={(v) => { setScope(v); setZoom(null); }}><SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">Tudo</SelectItem>
          {games.map((g) => <SelectItem key={g} value={`g:${g}`}>{gameLabel(g)}</SelectItem>)}
          {strats.filter((s) => groups.some((g) => g.strategy_id === s.id)).map((s) => <SelectItem key={s.id} value={`s:${s.id}`}>{s.name}</SelectItem>)}</SelectContent></Select>
      <span className="text-xs text-muted-foreground">{data.length - 1} operações</span>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Stat k="Saldo inicial" v={money(vals[0])} /><Stat k="Saldo atual" v={money(vals[vals.length - 1])} tone={vals[vals.length - 1] >= vals[0] ? 'text-success' : 'text-destructive'} />
      <Stat k="Máxima" v={money(Math.max(...vals))} tone="text-success" /><Stat k="Mínima" v={money(Math.min(...vals))} tone="text-destructive" />
    </div>
    <div className="flex justify-end gap-1">
      <Button size="icon" variant="outline" className="h-7 w-7" aria-label="Aproximar" disabled={data.length < 6} onClick={() => zoomBy(0.5)}><Plus className="h-3.5 w-3.5" /></Button>
      <Button size="icon" variant="outline" className="h-7 w-7" aria-label="Afastar" disabled={!zoom} onClick={() => zoomBy(2)}><Minus className="h-3.5 w-3.5" /></Button>
      <Button size="icon" variant="outline" className="h-7 w-7" aria-label="Restaurar zoom" disabled={!zoom} onClick={() => setZoom(null)}><RotateCcw className="h-3.5 w-3.5" /></Button>
    </div>
    <div className="h-60 w-full">
      <ResponsiveContainer>
        <LineChart data={view} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey="t" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} minTickGap={24} />
          <YAxis width={60} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', fontSize: 12 }}
            labelFormatter={(_, p) => (p?.[0]?.payload as { full?: string } | undefined)?.full ?? ''} formatter={(v: number) => [money(v), 'Banca']} />
          <Line type="monotone" dataKey="v" stroke="hsl(var(--primary))" dot={false} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </Card>;
}

export function CrashHistoryView({ groups, strats, statusText, bank, onResetBank, sessionStart, sessionLabel, startAll }: {
  groups: HGroup[]; strats: HStrat[]; statusText: string;
  bank: { start: number; current: number; since: string }; onResetBank?: () => Promise<void> | void;
  sessionStart: string; sessionLabel: string; startAll: number;
}) {
  const [tab, setTab] = useState<'all' | HStatus>('all');
  const [q, setQ] = useState(''); const [sid, setSid] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(3);
  const [confirm, setConfirm] = useState(false);
  const byId = useMemo(() => new Map(strats.map((s) => [s.id, s])), [strats]);
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const todays = groups.filter((g) => new Date(g.started_at) >= dayStart);
  const list = groups.filter((g) => (tab === 'all' || g.status === tab) && (sid === 'all' || g.strategy_id === sid)
    && (!q.trim() || `${g.name} ${gameLabel(g.game)}`.toLowerCase().includes(q.trim().toLowerCase())));
  const shown = list.slice(0, limit);
  const sinceRes = +(bank.current - bank.start).toFixed(2);
  const pattern = (g: HGroup) => { const p = g.strategy_id ? byId.get(g.strategy_id)?.pattern : undefined; return p?.length ? p.map((r) => r.label).join(' → ') : '—'; };

  return <div className="space-y-4">
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1"><p className="font-display text-lg font-semibold">Resumo de hoje</p><p className="text-xs text-muted-foreground">{statusText}</p></div>
        <PeriodReport groups={groups} />
      </div>
      <SummaryCards gs={todays} />
    </Card>

    <Card className="flex flex-wrap items-center gap-4">
      <div className="rounded-full bg-primary/15 p-2.5"><RotateCcw className="h-5 w-5 text-primary" /></div>
      <div className="min-w-[140px] flex-1"><p className="text-xs text-muted-foreground">Desde o último reinício · {new Date(bank.since).toLocaleDateString('pt-BR')}</p>
        <p className={cn('font-mono text-3xl font-black tabular-nums', sinceRes >= 0 ? 'text-success' : 'text-destructive')}>{signed(sinceRes)}</p></div>
      <div className="grid grid-cols-2 gap-4"><div><p className="text-[11px] text-muted-foreground">Banca inicial</p><p className="font-mono font-bold">{money(bank.start)}</p></div>
        <div><p className="text-[11px] text-muted-foreground">Banca atual</p><p className="font-mono font-bold">{money(bank.current)}</p></div></div>
      {onResetBank && <Button size="sm" variant="outline" onClick={() => setConfirm(true)}><RefreshCw className="mr-1 h-4 w-4" />Reiniciar banca</Button>}
    </Card>

    <Card className="space-y-3">
      <div><p className="font-display text-lg font-semibold">Operações</p><p className="text-xs text-muted-foreground">Veja as operações registradas · mostrando {shown.length} de {list.length}.</p></div>
      <div className="flex flex-wrap gap-1.5">{TABS.map((t) => <button key={t.k} type="button" onClick={() => setTab(t.k)}
        className={cn('rounded-full border px-3 py-1 text-xs font-semibold', tab === t.k ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground')}>
        {t.label} <span className="font-mono opacity-70">{t.k === 'all' ? groups.length : groups.filter((g) => g.status === t.k).length}</span></button>)}</div>
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Buscar estratégia ou mesa" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={sid} onValueChange={setSid}><SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Todas as estratégias</SelectItem>{strats.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>
      </div>
      {list.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Nenhuma operação com esses filtros.</p> :
        <div className="space-y-2">{shown.map((g) => <div key={g.key} className="rounded-xl border border-border bg-background/40 p-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-[11px] text-muted-foreground">{when(g.started_at)}</span>
            {g.real && <span className="rounded bg-warning px-1.5 py-0.5 text-[10px] font-black text-warning-foreground">REAL</span>}
            <span className={cn('ml-auto rounded px-2 py-0.5 text-[11px] font-bold', TONE[g.status])}>{TABS.find((t) => t.k === g.status)?.label}</span>
          </div>
          <p className="mt-1 truncate text-sm font-semibold" title={g.name}>{g.name}</p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
            <div><p className="text-muted-foreground">Jogo</p><p className="font-semibold">{gameLabel(g.game)}</p></div>
            <div><p className="text-muted-foreground">Slot</p><p className="font-mono font-semibold">S{g.slot}</p></div>
            <div className="col-span-2 sm:col-span-1"><p className="text-muted-foreground">Entrada</p><p className="break-words font-semibold">{pattern(g)}</p></div>
            <div><p className="text-muted-foreground">Valor em jogo</p><p className="font-mono font-semibold">{money(g.inPlay)}</p></div>
            <div><p className="text-muted-foreground">Resultado</p><p className={cn('font-mono font-bold', g.profit >= 0 ? 'text-success' : 'text-destructive')}>
              {g.status === 'running' ? 'Em andamento' : signed(g.profit)} <span className="font-normal text-muted-foreground">· {g.entries.length > 1 ? `${g.entries.length - 1} gale(s)` : 'sem gale'}</span></p></div>
          </div>
          <button type="button" className="mt-2 flex items-center text-xs font-semibold text-primary" onClick={() => setOpen(open === g.key ? null : g.key)}>
            Ver detalhes <ChevronDown className={cn('h-4 w-4 transition-transform', open === g.key && 'rotate-180')} /></button>
          {open === g.key && <div className="mt-2 overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[420px] text-xs">
            <thead className="bg-muted/40 text-muted-foreground"><tr><th className="px-2 py-1 text-left">Etapa</th><th className="px-2 py-1 text-left">Slot</th><th className="px-2 py-1 text-left">Alvo</th><th className="px-2 py-1 text-left">Vela real</th><th className="px-2 py-1 text-left">Ficha</th><th className="px-2 py-1 text-right">Resultado</th></tr></thead>
            <tbody className="divide-y divide-border">{g.entries.map((e) => <tr key={e.id}>
              <td className="px-2 py-1">{e.gale_step ? `Gale ${e.gale_step}` : 'Entrada'}</td><td className="px-2 py-1 font-mono">S{e.slot}</td>
              <td className="px-2 py-1 font-mono">{fx(e.auto_cash_out)}</td><td className="px-2 py-1 font-mono">{e.crash != null ? fx(e.crash) : '—'}</td>
              <td className="px-2 py-1 font-mono">{money(e.stake)}</td>
              <td className={cn('px-2 py-1 text-right font-mono font-bold', e.result === 'win' ? 'text-success' : e.result === 'loss' ? 'text-destructive' : 'text-muted-foreground')}>
                {e.result ? `${e.result === 'win' ? 'WIN' : 'LOSS'} ${signed(e.profit)}` : e.note ?? '—'}</td>
            </tr>)}</tbody></table></div>}
        </div>)}</div>}
      {list.length > limit && <Button variant="outline" size="sm" className="w-full" onClick={() => setLimit((l) => l + 6)}>Mostrar próximas 6</Button>}
      {limit > 3 && <Button variant="ghost" size="sm" className="w-full" onClick={() => setLimit(3)}>Mostrar só as mais recentes</Button>}
    </Card>

    <Evolution groups={groups} strats={strats} start={{ all: startAll, session: bank.start }} sessionStart={sessionStart} sessionLabel={sessionLabel} />

    <AlertDialog open={confirm} onOpenChange={setConfirm}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Reiniciar banca Demo?</AlertDialogTitle>
        <AlertDialogDescription>A banca volta para R$ 1.000 e o resultado da sessão zera. Estratégias, configurações e histórico continuam salvos.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => onResetBank?.()}>Reiniciar banca</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
