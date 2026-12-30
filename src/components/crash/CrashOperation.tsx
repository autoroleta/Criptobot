import { CrashManagementBadge } from '@/components/crash/CrashManagementBadge';
import { crashAccuracy } from '@/lib/crashAccuracy';
import { useEffect, useRef, useState } from 'react';
import { Crown, Rocket, TrendingUp, Trophy, Zap, type LucideIcon } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CRASH_GAMES, CRASH_GAME_LABELS, type CrashGame, type CrashRange, type CrashSlot } from '@/lib/crashBets';
import { crashTier, type CrashTier, type LiveGame } from '@/lib/crashLive';
import type { LiveStatus } from '@/hooks/useCrashLive';
import { cn } from '@/lib/utils';

export type OpStrat = { id: string; name: string; game: CrashGame; pattern: CrashRange[]; slots: CrashSlot[]; stake: number; gales: number; gale_multiplier: number; active: boolean; pending: Record<string, { step: number }>; stats_entries?: number; stats_wins?: number; stats_profit?: number; autopilot_on?: boolean };
export type OpRow = { id: string; strategy_id: string | null; game: string; slot: number; result: 'win' | 'loss'; profit: number; created_at: string; stake?: number; auto_cash_out?: number; crash?: number };

export const GAME_ICONS: Record<CrashGame, LucideIcon> = { lucky_jet: Zap, rocket_queen: Crown, rocket_x: Rocket, crash: TrendingUp };

const TIER_TEXT: Record<CrashTier, string> = { low: 'text-foreground', mid: 'text-crash-mid', high: 'text-crash-high', top: 'text-crash-top' };
const TIER_GLOW: Record<CrashTier, string> = { low: 'crash-glow-low', mid: 'crash-glow-mid', high: 'crash-glow-high', top: 'crash-glow-top' };
const TIER_CHIP: Record<CrashTier, string> = {
  low: 'bg-crash-low/15 text-crash-low border-crash-low/30',
  mid: 'bg-crash-mid/15 text-crash-mid border-crash-mid/40',
  high: 'bg-crash-high/15 text-crash-high border-crash-high/40',
  top: 'bg-crash-top/20 text-crash-top border-crash-top/60 shadow-[0_0_12px_hsl(var(--crash-top)/0.45)]',
};

const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fx = (v: number) => `${Number(v).toFixed(2)}x`;

export function CrashGameSelect({ game, onChange }: { game: CrashGame; onChange: (g: CrashGame) => void }) {
  return <Select value={game} onValueChange={(v) => onChange(v as CrashGame)}>
    <SelectTrigger aria-label="Jogo" className="h-11 w-[190px] rounded-xl border-crash-mid/40 bg-crash-stage/80 font-semibold shadow-[0_0_18px_hsl(var(--crash-mid)/0.25)]">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {CRASH_GAMES.map((g) => { const I = GAME_ICONS[g]; return <SelectItem key={g} value={g}>
        <span className="flex items-center gap-2"><I className="h-4 w-4 text-crash-mid" />{CRASH_GAME_LABELS[g]}</span>
      </SelectItem>; })}
    </SelectContent>
  </Select>;
}

function HistoryStrip({ live, fallback }: { live?: LiveGame; fallback: number[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const hist = live?.history.length ? live.history : fallback;
  const flying = live?.phase === 'flying';
  useEffect(() => { ref.current?.scrollTo({ left: 0, behavior: 'smooth' }); }, [hist[0], flying]);
  return <div ref={ref} className="flex w-full min-w-0 touch-pan-x gap-1.5 overflow-x-auto overscroll-x-contain whitespace-nowrap pb-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none]" aria-label="Histórico de velas">
    {flying && <span className={cn('shrink-0 rounded-full border-2 px-3 py-1 font-mono text-xs font-black tabular-nums transition-colors', TIER_CHIP[crashTier(live!.current)], TIER_GLOW[crashTier(live!.current)])} aria-live="polite">
      <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current align-middle" />{fx(live!.current)}</span>}
    {hist.length === 0 && !flying && <span className="text-xs text-muted-foreground">Aguardando velas…</span>}
    {hist.map((v, i) => <span key={`${i}-${v}`} className={cn('shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-bold', TIER_CHIP[crashTier(v)])}>{fx(v)}</span>)}
  </div>;
}

type CardStatus = { label: string; tone: string; pulse: boolean };

function statusOf(s: OpStrat, ops: OpRow[], flying: boolean, now: number): CardStatus {
  const armed = Object.keys(s.pending ?? {}).length > 0;
  if (armed) return flying ? { label: 'Apostando', tone: 'border-crash-high text-crash-high', pulse: true } : { label: 'Entrada armada', tone: 'border-crash-mid text-crash-mid', pulse: true };
  const last = ops.find((o) => o.strategy_id === s.id);
  if (last && now - new Date(last.created_at).getTime() < 10_000)
    return last.result === 'win' ? { label: 'WIN', tone: 'border-success text-success', pulse: false } : { label: 'LOSS', tone: 'border-destructive text-destructive', pulse: false };
  return { label: 'Aguardando padrão', tone: 'border-border text-muted-foreground', pulse: false };
}

function StrategyCard({ s, ops, flying, velas }: { s: OpStrat; ops: OpRow[]; flying: boolean; velas: number[] }) {
  const st = statusOf(s, ops, flying, Date.now());
  const steps = Object.values(s.pending ?? {}).map((p) => p.step);
  const step = steps.length ? Math.max(...steps) : 0;
  const entry = Number(s.stake) * Number(s.gale_multiplier) ** step;
  const mine = ops.filter((o) => o.strategy_id === s.id);
  const result = mine.reduce((a, o) => a + Number(o.profit), 0);
  const last = mine[0];
  return <article className={cn('relative min-w-0 overflow-hidden rounded-2xl border bg-card/80 p-4 transition-colors', st.pulse ? st.tone.split(' ')[0] : 'border-border')}>
    {st.pulse && <span className={cn('pointer-events-none absolute inset-0 animate-pulse rounded-2xl border-2', st.tone.split(' ')[0])} />}
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate font-semibold">{s.name}</p>
        <p className="mt-0.5 flex flex-wrap gap-1 text-[10px]">
          <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">{CRASH_GAME_LABELS[s.game]}</span>
          {s.autopilot_on && <span className="rounded bg-primary/15 px-1.5 py-0.5 font-semibold text-primary">Automática</span>}
        </p>
      </div>
      <span className={cn('shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold', st.tone)}>{st.label}</span>
    </div>
    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
      <Info k="Entrada" v={money(entry)} />
      <Info k="Saída" v={s.slots.map((sl) => `S${sl.slot} ${fx(sl.autoCashOut)}`).join(' · ')} />
      <Info k="Gale" v={s.gales ? `${step} de ${s.gales}` : 'Sem gale'} />
      <AccInfo s={s} velas={velas} />
      <Info k="Última entrada" v={last ? `${money(Number(last.stake ?? 0))} · ${fx(Number(last.auto_cash_out ?? 0))} · vela ${fx(Number(last.crash ?? 0))} → ${last.result === 'win' ? 'WIN' : 'LOSS'}` : '—'} tone={last ? (last.result === 'win' ? 'text-success' : 'text-destructive') : undefined} />
      <Info k="Resultado da sessão" v={money(result)} tone={result > 0 ? 'text-success' : result < 0 ? 'text-destructive' : undefined} />
    </dl>
  </article>;
}

function AccInfo({ s, velas }: { s: OpStrat; velas: number[] }) {
  const a = crashAccuracy(s, velas);
  return <div className="col-span-2"><dt className="text-muted-foreground">Assertividade (50 velas)</dt><dd className="grid grid-cols-2 gap-3 font-mono font-semibold">
    <span className={cn(a.dry.pct != null && a.dry.pct >= 60 && 'text-success')}><span className="block font-sans text-[10px] font-normal text-muted-foreground">Sem gale</span>{a.dry.text}</span>
    <span className={cn(a.gale.pct != null && a.gale.pct >= 60 && 'text-success')}><span className="block font-sans text-[10px] font-normal text-muted-foreground">{a.gales ? `Com até ${a.gales} gale${a.gales > 1 ? 's' : ''}` : 'Com gale (sem gale configurado)'}</span>{a.gale.text}</span>
  </dd></div>;
}

function Info({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return <div><dt className="text-muted-foreground">{k}</dt><dd className={cn('font-mono font-semibold', tone)}>{v}</dd></div>;
}

export type Wallet = { start_balance: number; started_at: string; demo_enabled?: boolean } | null;
type Limits = { stop_win: number | null; stop_loss: number | null } | null;

export type RealBank = { balance: number | null; refresh?: React.ReactNode };
function BankBlock({ wallet, sessionOps, limits, onEdit, onReset, real }: { wallet: Wallet; sessionOps: OpRow[]; limits: Limits; onEdit?: () => void; onReset?: () => Promise<void> | void; real?: RealBank }) {
  const [confirm, setConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const pl = sessionOps.reduce((a, o) => a + Number(o.profit), 0);
  const start = real ? Number(real.balance ?? 0) - pl : Number(wallet?.start_balance ?? 1000);
  const bank = start + pl;
  const pct = start > 0 ? (pl / start) * 100 : 0;
  return <section className="rounded-2xl border border-border bg-card/80 p-4">
    <div className="flex flex-wrap items-start gap-3">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">{real ? 'Saldo 1win' : 'Banca atual'} {real
          ? <span className="rounded bg-success px-1.5 py-0.5 text-[10px] font-black text-success-foreground">REAL</span>
          : <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">DEMO</span>}{real?.refresh}</p>
        <p className="break-words font-display text-3xl font-black tabular-nums sm:text-4xl">{real && real.balance == null ? '—' : money(bank)}</p>
        <p className={cn('font-mono text-sm font-semibold', pl > 0 ? 'text-success' : pl < 0 ? 'text-destructive' : 'text-muted-foreground')}>{pl >= 0 ? '+' : ''}{money(pl)} ({pct >= 0 ? '+' : ''}{pct.toFixed(1)}%)</p>
      </div>
      {!real && <div className="flex w-full gap-1.5 sm:w-auto sm:flex-col">
        <button type="button" onClick={onEdit} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">Editar saldo</button>
        {onReset && <button type="button" disabled={resetting} onClick={() => setConfirm(true)} className="rounded-lg border border-destructive/50 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-60">Reiniciar banca</button>}
      </div>}
    </div>
    {confirm && <div className="mt-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-xs">
      <p className="font-semibold">Reiniciar a banca Demo?</p>
      <p className="mt-1 text-muted-foreground">O saldo volta para {money(1000)} e o resultado da sessão é zerado. Entradas e gales em andamento são cancelados. O histórico continua salvo.</p>
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={resetting} onClick={async () => { setResetting(true); try { await onReset?.(); } finally { setResetting(false); setConfirm(false); } }} className="rounded-lg bg-destructive px-3 py-1.5 font-semibold text-destructive-foreground disabled:opacity-60">{resetting ? 'Reiniciando…' : 'Reiniciar'}</button>
        <button type="button" onClick={() => setConfirm(false)} className="rounded-lg border border-border px-3 py-1.5 font-semibold hover:bg-muted">Cancelar</button>
      </div>
    </div>}
    <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
      <Info k={real ? 'Saldo ao ligar' : 'Banca ao ligar'} v={money(start)} />
      <Info k="Meta" v={limits?.stop_win != null ? money(start + Number(limits.stop_win)) : '—'} tone="text-success" />
      <Info k="Piso" v={limits?.stop_loss != null ? money(start - Number(limits.stop_loss)) : '—'} tone="text-destructive" />
    </dl>
  </section>;
}

function SessionBlock({ start, sessionOps }: { start: number; sessionOps: OpRow[] }) {
  const asc = [...sessionOps].sort((a, b) => a.created_at.localeCompare(b.created_at));
  let acc = start;
  const pts = [start, ...asc.map((o) => (acc += Number(o.profit)))];
  const total = acc - start;
  const wins = asc.filter((o) => o.result === 'win').length;
  const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
  const path = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, pts.length - 1)) * 100},${40 - ((v - min) / span) * 36 - 2}`).join(' ');
  return <section className="rounded-2xl border border-border bg-card/80 p-4">
    <p className="text-xs text-muted-foreground">Resultado da sessão</p>
    <p className={cn('font-display text-3xl font-black tabular-nums', total > 0 ? 'text-success' : total < 0 ? 'text-destructive' : '')}>{total >= 0 ? '+' : ''}{money(total)}</p>
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="mt-2 h-24 w-full" aria-label="Evolução da banca">
      <line x1="0" x2="100" y1={40 - ((start - min) / span) * 36 - 2} y2={40 - ((start - min) / span) * 36 - 2} className="stroke-border" strokeDasharray="2 2" strokeWidth="0.4" />
      <path d={path} fill="none" strokeWidth="1.2" vectorEffect="non-scaling-stroke" className={total >= 0 ? 'stroke-success' : 'stroke-destructive'} />
    </svg>
    <dl className="mt-2 grid grid-cols-4 gap-2 border-t border-border pt-2 text-center text-xs">
      <Info k="Operações" v={String(asc.length)} /><Info k="Greens" v={String(wins)} tone="text-success" />
      <Info k="Losses" v={String(asc.length - wins)} tone="text-destructive" /><Info k="Acerto" v={asc.length ? `${Math.round((100 * wins) / asc.length)}%` : '—'} />
    </dl>
  </section>;
}

export type FeedRow = OpRow & { strategy_name?: string | null; gale_step?: number; statusLabel?: string };
type FeedOp = { key: string; name: string; game: string; started: string; steps: FeedRow[]; invested: number; profit: number; state: 'win' | 'loss' | 'open' | 'blocked'; prior: FeedOp[] };

/** Junta entrada + gales na mesma operação, em ordem cronológica, mais recente primeiro. */
export function groupFeed(rows: FeedRow[]): FeedOp[] {
  const asc = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at) || Number(a.gale_step ?? 0) - Number(b.gale_step ?? 0));
  const open = new Map<string, FeedOp>(); const out: FeedOp[] = [];
  for (const r of asc) {
    const k = `${r.strategy_id ?? `del:${r.strategy_name ?? ''}`}:${r.game}:${r.slot ?? 0}`;
    let g = open.get(k);
    if (!g || !r.gale_step) { g = { key: r.id, name: r.strategy_name ?? 'Estratégia', game: r.game, started: r.created_at, steps: [], invested: 0, profit: 0, state: 'open', prior: [] }; open.set(k, g); out.push(g); }
    g.steps.push(r);
    g.invested = +(g.invested + Number(r.stake ?? 0)).toFixed(2);
    g.profit = +(g.profit + Number(r.result ? r.profit : 0)).toFixed(2);
    g.state = r.result === 'win' ? 'win' : r.result === 'loss' ? 'loss' : r.statusLabel && /recus|não env|sem saldo|confirma|bloque/i.test(r.statusLabel) ? 'blocked' : 'open';
  }
  // Ciclos: uma operação perdida seguida de outra com entrada maior faz parte da mesma sequência.
  const merged: FeedOp[] = [];
  for (const g of out) {
    const prev = merged[merged.length - 1];
    const prevEntry = prev ? Number(prev.steps[0].stake ?? 0) : 0;
    if (prev && prev.state === 'loss' && Number(g.steps[0].stake ?? 0) > prevEntry + 0.001) {
      merged[merged.length - 1] = { ...g, started: prev.started, prior: [...prev.prior, { ...prev, prior: [] }],
        invested: +(prev.invested + g.invested).toFixed(2), profit: +(prev.profit + g.profit).toFixed(2) };
    } else merged.push(g);
  }
  return merged.reverse();
}

const STATE_UI: Record<FeedOp['state'], { label: string; tone: string }> = {
  win: { label: 'GREEN', tone: 'bg-success/15 text-success border-success/40' },
  loss: { label: 'LOSS', tone: 'bg-destructive/15 text-destructive border-destructive/40' },
  open: { label: 'Em andamento', tone: 'bg-crash-mid/15 text-crash-mid border-crash-mid/40' },
  blocked: { label: 'Não realizada', tone: 'bg-muted text-muted-foreground border-border' },
};

function OpsFeed({ ops, real }: { ops: FeedRow[]; real?: boolean }) {
  const [limit, setLimit] = useState(5);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [gf, setGf] = useState<'all' | CrashGame>('all');
  const groups = groupFeed((gf === 'all' ? ops : ops.filter((o) => o.game === gf))
    .filter((o) => o.result || !(o.statusLabel && /recus|não env|sem saldo|confirma|bloque/i.test(o.statusLabel))));
  const shown = groups.slice(0, limit);
  return <section className="overflow-hidden rounded-2xl border border-border bg-card/80">
    <div className="flex items-center justify-between border-b border-border px-4 py-2">
      <h2 className="text-sm font-semibold">Últimas operações</h2>
      <div className="flex items-center gap-2">
        <span className="hidden text-[11px] text-muted-foreground sm:inline">{groups.length} no total</span>
        <Select value={gf} onValueChange={(v) => { setGf(v as 'all' | CrashGame); setLimit(5); }}>
          <SelectTrigger aria-label="Filtrar por jogo" className="h-8 w-[150px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Todos os jogos</SelectItem>
            {CRASH_GAMES.map((g) => <SelectItem key={g} value={g}>{CRASH_GAME_LABELS[g]}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>
    {groups.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Nenhuma operação ainda. Assim que surgir uma oportunidade, ela aparece aqui.</p> :
      <ul className="divide-y divide-border">{shown.map((g) => {
        const ui = STATE_UI[g.state]; const gales = g.steps.length - 1; const cycles = g.prior.length;
        const won = g.steps.find((s) => s.result === 'win');
        return <li key={g.key} className="px-4 py-3">
          <div className="flex items-center gap-2">
            {real && <span className="rounded bg-success px-1.5 py-0.5 text-[10px] font-black text-success-foreground">REAL</span>}
            <span className="text-xs font-semibold">{CRASH_GAME_LABELS[g.game as CrashGame] ?? g.game}</span>
            <span className="text-[11px] text-muted-foreground">{new Date(g.started).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            <span className={cn('ml-auto rounded-full border px-2.5 py-0.5 text-[11px] font-black', ui.tone)}>{ui.label}</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground" title={g.name}>{g.name}</p>
          <div className="mt-2 flex items-end justify-between gap-3">
            <div className="text-xs">
              <p className="text-muted-foreground">Valor apostado</p>
              <p className="font-mono font-semibold">{money(g.invested)}</p>
            </div>
            <div className="text-xs">
              <p className="text-muted-foreground">Tentativas</p>
              <p className="font-semibold">{cycles ? `${cycles + 1}º ciclo` : gales ? `Entrada + ${gales} gale${gales > 1 ? 's' : ''}` : 'Sem gale'}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">{g.state === 'win' ? 'Lucro' : g.state === 'loss' ? 'Prejuízo' : 'Resultado'}</p>
              <p className={cn('font-mono text-lg font-black tabular-nums', g.state === 'win' ? 'text-success' : g.state === 'loss' ? 'text-destructive' : 'text-muted-foreground')}>
                {g.state === 'win' || g.state === 'loss' ? `${g.profit >= 0 ? '+' : '-'}${money(Math.abs(g.profit))}` : g.state === 'open' ? 'Aguardando' : '—'}</p>
            </div>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {g.state === 'win' && won ? `Saiu em ${fx(Number(won.auto_cash_out ?? 0))} — a vela foi até ${fx(Number(won.crash ?? 0))}.`
              : g.state === 'loss' ? `A vela não chegou em ${fx(Number(g.steps[g.steps.length - 1].auto_cash_out ?? 0))} em nenhuma tentativa.`
              : g.state === 'blocked' ? `${g.steps[g.steps.length - 1].statusLabel ?? 'Não foi enviada'} — nenhum valor saiu da conta.`
              : 'Aposta feita, aguardando a vela.'}
            {cycles > 0 && ` Resultado final da sequência de ${cycles + 1} ciclos.`}
          </p>
          <button type="button" className="mt-1 text-[11px] font-semibold text-primary" onClick={() => setOpenKey(openKey === g.key ? null : g.key)}>
            {openKey === g.key ? 'Ocultar detalhes' : 'Ver detalhes'}</button>
          {openKey === g.key && <ol className="mt-1.5 space-y-1 rounded-lg border border-border bg-background/40 p-2 text-[11px]">
            {[...g.prior, { ...g, prior: [] }].map((c, ci) => c.steps.map((s) => <li key={s.id} className="flex flex-wrap justify-between gap-2">
              <span>{cycles ? `Ciclo ${ci + 1} · ` : ''}{s.gale_step ? `Gale ${s.gale_step}` : 'Entrada'} · {new Date(s.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
              <span className="font-mono">{money(Number(s.stake ?? 0))} · alvo {fx(Number(s.auto_cash_out ?? 0))} · vela {s.crash != null ? fx(Number(s.crash)) : '—'}</span>
              <span className={cn('font-mono font-bold', s.result === 'win' ? 'text-success' : s.result === 'loss' ? 'text-destructive' : 'text-muted-foreground')}>
                {s.result ? `${Number(s.profit) >= 0 ? '+' : '-'}${money(Math.abs(Number(s.profit)))}` : s.statusLabel ?? 'Aguardando'}</span>
            </li>))}
          </ol>}
        </li>; })}</ul>}
    {groups.length > limit && <button type="button" onClick={() => setLimit((l) => l + 5)} className="w-full border-t border-border py-2 text-xs font-semibold text-primary">Ver mais</button>}
  </section>;
}

function StopWinBanner({ profit, real }: { profit: number; real?: boolean }) {
  return <section role="status" className="relative overflow-hidden rounded-2xl border-2 border-success bg-success/10 p-5 text-center shadow-[0_0_32px_hsl(var(--success)/0.35)]">
    <span className="pointer-events-none absolute inset-0 animate-pulse bg-success/5" />
    <Trophy className="mx-auto h-10 w-10 text-success drop-shadow-[0_0_12px_hsl(var(--success)/0.7)]" />
    <p className="mt-2 font-display text-2xl font-black uppercase tracking-wide text-success sm:text-3xl">Meta batida! Stop Win atingido</p>
    <p className="mt-1 font-display text-4xl font-black tabular-nums text-success sm:text-5xl">+{money(profit)}</p>
    <p className="mt-2 text-sm text-muted-foreground">Lucro garantido nesta sessão{real ? ' na sua conta 1win' : ''}. O sistema parou sozinho para proteger o seu ganho. Inicie uma nova sessão quando quiser.</p>
  </section>;
}

export function CrashOperation({ stopWin, game, live, fallbackHistory, strats, ops, sessionOps, wallet, limits, onEditWallet, onResetBank, toolbar, real }: {
  game: CrashGame; live?: LiveGame; fallbackHistory: number[]; strats: OpStrat[]; ops: FeedRow[]; sessionOps: OpRow[];
  wallet: Wallet; limits: Limits; onEditWallet?: () => void; onResetBank?: () => Promise<void> | void; toolbar?: React.ReactNode; real?: RealBank; stopWin?: number | null;
}) {
  const active = strats.filter((s) => s.active && s.game === game);
  const flying = live?.phase === 'flying';
  const start = Number(wallet?.start_balance ?? 1000);
  return <div className="space-y-4">
    {stopWin != null && <StopWinBanner profit={stopWin} real={!!real} />}
    <CrashManagementBadge mode={real ? 'real' : 'demo'} />
    <HistoryStrip live={live} fallback={fallbackHistory} />
    <div className="grid gap-4 md:grid-cols-2">
      <BankBlock wallet={wallet} sessionOps={sessionOps} limits={limits} onEdit={onEditWallet} onReset={onResetBank} real={real} />
      <SessionBlock start={real ? Number(real.balance ?? 0) - sessionOps.reduce((a, o) => a + Number(o.profit), 0) : start} sessionOps={sessionOps} />
    </div>
    {toolbar}
    <section>
      <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Estratégias ativas · {CRASH_GAME_LABELS[game]}</h2>
      {active.length === 0
        ? <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Nenhuma estratégia ativa. Vá em <b>Estratégias</b> e ligue uma, ou ligue as estratégias automáticas.</p>
        : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{active.map((s) => <StrategyCard key={s.id} s={s} velas={[...fallbackHistory].reverse().slice(-50)} ops={ops.filter((o) => sessionOps.some((x) => x.id === o.id))} flying={flying} />)}</div>}
    </section>
    <OpsFeed ops={ops} real={!!real} />
  </div>;
}
