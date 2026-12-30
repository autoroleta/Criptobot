import { useEffect, useMemo, useState } from 'react';
import { Pencil, Power, Trash2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { BACCARAT_SIDES, BACCARAT_TABLE, type BaccaratSide } from '@/lib/baccarat';
import { brlToCents, fmtCents } from '@/lib/baccaratApi';
import { isGreen, isLoss, legsTotal, sessionStats, type BacExecution, type BacOperation } from '@/lib/baccaratStats';

export const card = 'rounded-2xl border border-border bg-card/80 p-4';
const SIDE_LABEL: Record<string, string> = { player: 'Jogador', banker: 'Banca', tie: 'Empate' };
const SIDE_SHORT: Record<string, string> = { player: 'J', banker: 'B', tie: 'E' };
const SIDE_CLASS: Record<string, string> = { player: 'bg-primary text-primary-foreground', banker: 'bg-destructive text-destructive-foreground', tie: 'bg-success text-success-foreground' };
const time = (s: number | null | undefined) => (s ? new Date(s * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
const reais = (c: unknown) => (typeof c === 'number' ? String(c / 100) : '');

export type BacState = {
  user?: { balance: number; session_start: number; session_start_at?: number; enabled: number | boolean; mode: string; reason: string | null; config: Record<string, any>; cycle_level?: number };
  strategies?: any[]; operations?: BacOperation[]; executions?: BacExecution[]; activity?: any[];
  feed?: { live: number; stale: boolean; phase: string; round_id: string }; plan?: any; payouts_verified?: boolean;
};
type Run = (action: string, data: Record<string, unknown>, ok: string) => Promise<boolean>;

const BEAD_LETTER: Record<string, string> = { player: 'P', banker: 'B', tie: 'T' };
const BEAD_COLOR: Record<string, string> = { player: 'bg-bac-player', banker: 'bg-bac-banker', tie: 'bg-bac-tie' };

/** Bead road no modelo oficial da mesa (P/B/T em círculos), em uma linha: mais antigo à esquerda. */
export function Bead({ rounds, size = 'md' }: { rounds: any[]; size?: 'md' | 'sm' }) {
  const line = [...rounds].reverse();
  const cell = size === 'md' ? 'h-8 w-8' : 'h-6 w-6';
  return <div className="overflow-x-auto rounded-xl bg-bac-ink p-1" aria-label="Últimas rodadas">
    <div className="flex w-max">
      {line.map((r, i) => <div key={r.round_id ?? i} title={`Rodada ${r.round_id}`} className={cn('flex items-center justify-center border border-bac-grid', cell)}>
        <span className={cn('flex h-[85%] w-[85%] items-center justify-center rounded-full font-bold text-bac-ink', size === 'md' ? 'text-sm' : 'text-[10px]', BEAD_COLOR[r.winner] ?? 'bg-muted')}>{BEAD_LETTER[r.winner] ?? '?'}</span>
      </div>)}
      {!rounds.length && <span className="px-2 py-1 text-xs text-muted-foreground">Aguardando resultados da mesa…</span>}
    </div>
  </div>;
}

export function ManagementBadge({ state, real = false }: { state: BacState; real?: boolean }) {
  const plan = state.plan;
  const name = plan?.type === 'masaniello' ? 'Masaniello' : plan?.type === 'gerenci' ? 'Gerenci.App' : plan?.type === 'manual' ? 'Progressão manual' : 'Gestão padrão';
  const c = state.user?.config ?? {};
  return <div className={cn(card, 'flex flex-wrap items-center gap-x-6 gap-y-1')}>
    <div><p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Gerenciamento em uso · {real ? 'Real' : 'Demo'}</p><p className="font-display text-base font-semibold">{name}</p></div>
    <p className="text-xs text-muted-foreground">Ficha {fmtCents(c.stake_cents)} · {c.gale_count ?? 0} gale(s) · {c.cycle_count ?? 0} ciclo(s){c.tie_protection ? ' · proteção no empate' : ''}</p>
  </div>;
}

const panel = 'rounded-2xl border border-border bg-card/80 p-5';
function M({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return <div className="min-w-0"><p className="text-xs text-muted-foreground">{k}</p><p className={cn('truncate font-mono text-sm font-semibold', tone)}>{v}</p></div>;
}
const pctOf = (d: number, base: number) => (base ? ` (${d >= 0 ? '+' : ''}${((d / base) * 100).toFixed(1)}%)` : '');

/** Curva da sessão só com operações reais encerradas; linha tracejada = saldo ao ligar. */
function SessionCurve({ ops, since }: { ops: BacOperation[]; since: number }) {
  const done = ops.filter((o) => o.status === 'settled' && o.created >= since).sort((a, b) => a.created - b.created);
  if (done.length < 2) return <div className="flex h-24 items-center justify-center text-xs text-muted-foreground">O gráfico aparece após 2 operações.</div>;
  let acc = 0; const pts = [0, ...done.map((o) => (acc += o.pnl ?? 0))];
  const min = Math.min(...pts, 0), max = Math.max(...pts, 0), r = max - min || 1, w = 100, h = 40;
  const y = (v: number) => h - ((v - min) / r) * (h - 4) - 2;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1)) * w},${y(p)}`).join(' ');
  return <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn('h-24 w-full', acc >= 0 ? 'text-success' : 'text-destructive')} aria-hidden="true">
    <line x1="0" x2={w} y1={y(0)} y2={y(0)} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.5" />
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
  </svg>;
}

export function OperationView({ state, rounds, run, busy, onGo, onEditBank, real = false }: { state: BacState; rounds: any[]; run: Run; busy: boolean; onGo: (s: any) => void; onEditBank: () => void; real?: boolean }) {
  const u = state.user; const on = !real && !!u?.enabled;
  const ops = real ? [] : state.operations ?? []; const execs = real ? [] : state.executions ?? [];
  const since = u?.session_start_at ?? 0;
  const stats = sessionStats(ops);
  const open = ops.find((o) => o.status === 'open');
  const openExec = execs.find((e) => e.status === 'open');
  const inReview = ops.find((o) => o.status === 'review') ?? execs.find((e) => e.status === 'review');
  const walletLocked = !!open || !!openExec || !!inReview;
  const lockText = open || openExec ? 'Aguarde o resultado da entrada em andamento.' : 'Há uma entrada em revisão (sem resultado). Aguarde ela ser arquivada.';
  const strategies = state.strategies ?? [];
  const active = strategies.filter((s) => s.active);
  const reserved = execs.filter((e) => e.status === 'open').reduce((a, e) => a + legsTotal(e.legs), 0);
  const start = u?.session_start ?? 0;
  const delta = u ? u.balance - start : 0;
  const c = u?.config ?? {};
  const meta = c.stop_win_cents ? start + c.stop_win_cents : null;
  const piso = c.stop_loss_cents ? start - c.stop_loss_cents : null;
  const next = real ? 'Real indisponível no Baccarat' : !on ? (u?.reason ? `Parado: ${u.reason}` : open ? 'Aguardando resultado da entrada aberta' : 'Sistema desligado') : openExec ? `Aguardando resultado · ${SIDE_LABEL[open?.side ?? ''] ?? ''} ${fmtCents(legsTotal(openExec.legs))}` : active.length ? 'Aguardar padrão confirmar' : 'Ativar uma estratégia';
  const pnlTone = stats.pnlCents >= 0 ? 'text-success' : 'text-destructive';
  return <div className="space-y-4">
    <ManagementBadge state={state} real={real} />
    <Bead rounds={rounds} />
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs text-muted-foreground">{real ? 'Saldo 1win' : 'Banca Demo'}<span className={cn('rounded px-1.5 py-0.5 text-[10px] font-semibold', real ? 'bg-success text-success-foreground' : 'bg-primary/15 text-primary')}>{real ? 'REAL' : 'DEMO'}</span></p>
            <p className="mt-1 font-display text-4xl font-bold tabular-nums">{real ? '—' : fmtCents(u?.balance)}</p>
            {!real && <p className={cn('font-mono text-xs', delta >= 0 ? 'text-success' : 'text-destructive')}>{delta >= 0 ? '+' : '−'}{fmtCents(Math.abs(delta))}{pctOf(delta, start)}</p>}
          </div>
          {!real && <div className="flex flex-col gap-2">
            <Button size="sm" variant="outline" disabled={on || busy || walletLocked} title={walletLocked ? lockText : undefined} onClick={onEditBank}>Editar saldo</Button>
            <Button size="sm" variant="outline" disabled={on || busy || walletLocked} title={walletLocked ? lockText : undefined} onClick={() => run('wallet', { balance_cents: 100000 }, 'Banca reiniciada em R$ 1.000,00')}>Reiniciar banca</Button>
            {walletLocked && <p className="max-w-[11rem] text-[10px] leading-tight text-muted-foreground">{lockText}</p>}
          </div>}
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <M k="Saldo ao ligar" v={real ? '—' : fmtCents(start)} />
          <M k="Meta" v={!real && meta != null ? fmtCents(meta) : '—'} tone="text-success" />
          <M k="Piso" v={!real && piso != null ? fmtCents(piso) : '—'} tone="text-destructive" />
        </div>
        {reserved > 0 && <p className="mt-3 text-xs text-muted-foreground">Em jogo agora: {fmtCents(reserved)} (reservado até o resultado, não é perda)</p>}
      </section>
      <section className={panel}>
        <p className="text-xs text-muted-foreground">Resultado da sessão</p>
        <p className={cn('font-display text-3xl font-bold tabular-nums', pnlTone)}>{stats.pnlCents >= 0 ? '+' : '−'}{fmtCents(Math.abs(stats.pnlCents))}</p>
        <div className="mt-2 border-b border-border pb-2"><SessionCurve ops={ops} since={since} /></div>
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          <M k="Operações" v={String(stats.operations)} />
          <M k="Greens" v={String(stats.greens)} tone="text-success" />
          <M k="Losses" v={String(stats.losses)} tone="text-destructive" />
          <M k="Acerto" v={stats.accuracy == null ? '—' : `${Math.round(stats.accuracy * 100)}%`} />
        </div>
      </section>
      <section className={panel}>
        <h2 className="mb-4 font-semibold">Operação atual</h2>
        <div className="grid grid-cols-2 gap-4">
          <M k="Modo" v={on ? 'Demo ligado' : 'Desligado'} tone={on ? 'text-success' : undefined} />
          <M k="Estratégia atual" v={open ? strategies.find((s) => s.id === open.strategy_id)?.name ?? '—' : '—'} />
          <M k="Mesa" v={BACCARAT_TABLE.name} />
          <M k="Próxima ação" v={next} />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {real ? <Button disabled><Lock className="mr-2 h-4 w-4" />Ligar sistema Real (indisponível)</Button>
            : <Button disabled={busy} variant={on ? 'destructive' : 'default'} onClick={() => run('enabled', on ? { enabled: false } : { enabled: true, mode: 'demo' }, on ? 'Sistema desligado' : 'Sistema ligado')}><Power className="mr-2 h-4 w-4" />{on ? 'Desligar sistema' : 'Ligar sistema Demo'}</Button>}
          <Button variant="outline" onClick={() => onGo('hist')}>Ver operações →</Button>
        </div>
        {real && <p className="mt-3 text-[11px] text-muted-foreground">As apostas reais do Baccarat na 1win ainda não estão disponíveis. Nenhum saldo real é usado.</p>}
      </section>
      <section className={panel}>
        <h2 className="mb-4 font-semibold">Estratégias</h2>
        <div className="grid grid-cols-3 gap-4">
          <M k="Disponíveis" v={String(strategies.length)} />
          <M k="Em análise agora" v={String(real ? 0 : active.length)} />
          <M k="Automáticas" v="Desligadas" tone="text-muted-foreground" />
        </div>
        <Button className="mt-5" variant="outline" onClick={() => onGo('strat')}>Ver estratégias →</Button>
      </section>
    </div>
    {!real && active.length > 0 && <div>
      <p className="mb-2 text-sm font-semibold text-muted-foreground">Estratégias ativas · {BACCARAT_TABLE.name}</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{active.map((s) => <StrategyCard key={s.id} s={s} busy={!!open && open.strategy_id === s.id} />)}</div>
    </div>}
  </div>;
}

function StrategyCard({ s, busy, actions }: { s: any; busy?: boolean; actions?: React.ReactNode }) {
  const d = s.definition ?? {};
  return <div className={card}>
    <div className="flex items-start justify-between gap-2">
      <p className="truncate font-semibold">{s.name}</p>
      <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{!s.active ? 'Desligada' : busy ? 'Em operação' : 'Aguardando padrão'}</span>
    </div>
    <div className="mt-2 flex flex-wrap items-center gap-1">{(d.pattern ?? []).map((p: string, i: number) => <span key={i} className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold', SIDE_CLASS[p])}>{SIDE_SHORT[p]}</span>)}
      <span className="mx-1 text-muted-foreground">→</span><span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', SIDE_CLASS[d.side])}>{SIDE_LABEL[d.side]}</span></div>
    <p className="mt-2 text-[11px] text-muted-foreground">{d.config ? 'Gestão própria' : 'Gestão global'}{d.entry_condition?.enabled ? ' · com condição de entrada' : ''}{d.schedules?.length ? ` · horários ${d.schedules.join(', ')}` : ''}</p>
    {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
  </div>;
}

export function StrategiesView({ state, run, busy }: { state: BacState; run: Run; busy: boolean }) {
  const [editing, setEditing] = useState<any | null>(null);
  const [name, setName] = useState('');
  const [pattern, setPattern] = useState<BaccaratSide[]>([]);
  const [side, setSide] = useState<BaccaratSide>('player');
  const [schedules, setSchedules] = useState('');
  const on = !!state.user?.enabled;
  const openIds = new Set((state.operations ?? []).filter((o) => o.status === 'open').map((o) => o.strategy_id));
  const reset = () => { setEditing(null); setName(''); setPattern([]); setSide('player'); setSchedules(''); };
  const edit = (s: any) => { const d = s.definition ?? {}; setEditing(s); setName(s.name); setPattern(d.pattern ?? []); setSide(d.side ?? 'player'); setSchedules((d.schedules ?? []).join(', ')); };
  const save = async () => {
    const times = schedules.split(',').map((t) => t.trim()).filter(Boolean).map((t) => (t.length === 5 ? `${t}:00` : t));
    if (times.some((t) => !/^\d{2}:\d{2}:\d{2}$/.test(t))) return void toast.error('Use horários no formato 14:30.');
    const auto = `${pattern.map((p) => SIDE_SHORT[p]).join('-')} → ${SIDE_LABEL[side]}`;
    const base = editing?.definition ?? { entry_condition: { enabled: false } };
    const ok = await run('strategy', { strategy: { ...base, ...(editing ? { id: editing.id } : {}), name: name.trim() || auto, active: editing ? !!editing.active : true, pattern, side, ...(times.length ? { schedules: times } : { schedules: [] }) } }, editing ? 'Estratégia atualizada' : 'Estratégia criada');
    if (ok) reset();
  };
  const toggle = (s: any) => run('strategy', { strategy: { ...(s.definition ?? {}), id: s.id, name: s.name, active: !s.active } }, s.active ? 'Estratégia desligada' : 'Estratégia ligada');
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
    <section className={cn(card, 'space-y-3')}>
      <h2 className="font-semibold">{editing ? 'Editar estratégia' : 'Nova estratégia'}</h2>
      <label className="block text-xs text-muted-foreground">Nome (opcional)<Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Duas Bancas → Jogador" /></label>
      <div><p className="mb-1 text-xs text-muted-foreground">Padrão (clique para somar resultados, até 30)</p>
        <div className="flex gap-2">{BACCARAT_SIDES.map((s) => <Button key={s.id} size="sm" variant="outline" disabled={pattern.length >= 30} onClick={() => setPattern([...pattern, s.id])}>{s.label}</Button>)}</div>
        <div className="mt-2 flex min-h-8 flex-wrap gap-1">{pattern.map((p, i) => <button key={i} aria-label="Remover passo" onClick={() => setPattern(pattern.filter((_, j) => j !== i))} className={cn('flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold', SIDE_CLASS[p])}>{SIDE_SHORT[p]}</button>)}{!pattern.length && <span className="text-xs text-muted-foreground">Nenhum resultado escolhido.</span>}</div>
        {pattern.length > 0 && <p className="text-[11px] text-muted-foreground">Toque num círculo para removê-lo.</p>}</div>
      <div><p className="mb-1 text-xs text-muted-foreground">Quando o padrão sair, entrar em</p>
        <div className="flex gap-2">{BACCARAT_SIDES.map((s) => <Button key={s.id} size="sm" variant={side === s.id ? 'default' : 'outline'} onClick={() => setSide(s.id)}>{s.label}</Button>)}</div></div>
      <label className="block text-xs text-muted-foreground">Horários diários (opcional, Brasília)<Input value={schedules} onChange={(e) => setSchedules(e.target.value)} placeholder="14:30, 20:00" /></label>
      <p className="text-[11px] text-muted-foreground">No horário, a estratégia entra na primeira rodada aberta em até 90 segundos. Não é garantia de entrar no segundo exato.</p>
      <div className="flex gap-2"><Button disabled={busy || !pattern.length} onClick={save}>{editing ? 'Salvar alterações' : 'Criar estratégia'}</Button>{editing && <Button variant="ghost" onClick={reset}>Cancelar</Button>}</div>
    </section>
    <div className="grid content-start gap-3 md:grid-cols-2">
      {(state.strategies ?? []).map((s) => <StrategyCard key={s.id} s={s} busy={openIds.has(s.id)} actions={<>
        <div className="flex items-center gap-2 text-xs"><Switch checked={!!s.active} disabled={busy} onCheckedChange={() => toggle(s)} aria-label="Ligar estratégia" />{s.active ? 'Ligada' : 'Desligada'}</div>
        <Button size="sm" variant="ghost" onClick={() => edit(s)}><Pencil className="mr-1 h-3 w-3" />Editar</Button>
        <Button size="sm" variant="ghost" disabled={busy || on || openIds.has(s.id)} title={on ? 'Desligue o sistema para excluir' : undefined} onClick={() => run('delete_strategy', { id: s.id }, 'Estratégia excluída')}><Trash2 className="mr-1 h-3 w-3" />Excluir</Button>
      </>} />)}
      {!(state.strategies ?? []).length && <p className={cn(card, 'text-sm text-muted-foreground')}>Nenhuma estratégia ainda. Crie a primeira ao lado.</p>}
      {on && <p className="text-[11px] text-muted-foreground md:col-span-2">Para excluir uma estratégia, desligue o sistema e aguarde a entrada aberta terminar.</p>}
    </div>
  </div>;
}

export function HistoryView({ state }: { state: BacState }) {
  const ops = state.operations ?? []; const execs = state.executions ?? [];
  const strategies = new Map((state.strategies ?? []).map((s) => [s.id, s.name]));
  return <section className={card}>
    <h2 className="mb-3 font-semibold">Histórico Demo</h2>
    <div className="space-y-3">
      {ops.map((o) => {
        const steps = execs.filter((e) => e.operation_id === o.id).sort((a, b) => a.created - b.created);
        return <div key={o.id} className="rounded-xl border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold">{strategies.get(o.strategy_id ?? '') ?? 'Estratégia excluída'} · {SIDE_LABEL[o.side] ?? o.side}</span>
            <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', o.status === 'open' ? 'bg-muted text-muted-foreground' : isGreen(o.result) ? 'bg-success/15 text-success' : isLoss(o.result) ? 'bg-destructive/15 text-destructive' : 'bg-muted text-muted-foreground')}>
              {o.status === 'open' ? 'Em andamento' : isGreen(o.result) ? 'GREEN' : isLoss(o.result) ? 'LOSS' : o.status === 'review' ? 'Sem resultado (revisão)' : (o.result ?? o.status)} {o.status !== 'open' && o.pnl != null ? `· ${o.pnl >= 0 ? '+' : ''}${fmtCents(o.pnl)}` : ''}</span>
          </div>
          <p className="text-[11px] text-muted-foreground">{time(o.created)}{o.cycle ? ` · ciclo ${o.cycle}` : ''}</p>
          <ul className="mt-2 space-y-1 text-xs">{steps.map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-2 font-mono">
            <span>{e.stage === 0 ? 'Entrada' : `Gale ${e.stage}`} · rodada {e.round_id} · {Object.entries(e.legs ?? {}).map(([k, v]) => `${SIDE_LABEL[k] ?? k} ${fmtCents(v)}`).join(' + ')}</span>
            <span>{e.status === 'open' ? 'Aguardando resultado' : `Saiu ${SIDE_LABEL[e.winner ?? ''] ?? '—'} · ${(e.pnl ?? 0) >= 0 ? '+' : ''}${fmtCents(e.pnl ?? 0)}`}</span>
          </li>)}</ul>
        </div>;
      })}
      {!ops.length && <p className="text-sm text-muted-foreground">Nenhuma operação ainda.</p>}
    </div>
  </section>;
}

const num = (v: string) => (v.trim() === '' ? 0 : Number(v.replace(',', '.')));

export function GestaoView({ state, run, busy }: { state: BacState; run: Run; busy: boolean }) {
  const cfg = state.user?.config ?? {};
  const on = !!state.user?.enabled;
  const [f, setF] = useState<Record<string, any> | null>(null);
  const [preview, setPreview] = useState<any>(null);
  useEffect(() => { if (!f && state.user) setF({
    stake: reais(cfg.stake_cents), gale_count: String(cfg.gale_count ?? 0), gale_multiplier: String(cfg.gale_multiplier ?? 2), cycle_count: String(cfg.cycle_count ?? 0), cycle_multiplier: String(cfg.cycle_multiplier ?? 2), cycle_scope: cfg.cycle_scope ?? 'strategy',
    tie_protection: !!cfg.tie_protection, tie_stake: cfg.tie_stake_cents == null ? '' : reais(cfg.tie_stake_cents), tie_gale_multiplier: String(cfg.tie_gale_multiplier ?? 2),
    stop_unit: cfg.stop_unit ?? 'value', stop_win: reais(cfg.stop_win_cents), stop_loss: reais(cfg.stop_loss_cents), stop_win_percent: String(cfg.stop_win_percent ?? 0), stop_loss_percent: String(cfg.stop_loss_percent ?? 0),
    max_per_round: reais(cfg.max_per_round_cents), management_mode: cfg.management_mode ?? 'fixed_multiplier', recovery_target: reais(cfg.recovery_target_cents),
    direct_enabled: !!cfg.direct_enabled, direct_rounds: String(cfg.direct_rounds ?? 1), direct_stop_wins: String(cfg.direct_stop_wins ?? 0), direct_stop_losses: String(cfg.direct_stop_losses ?? 0),
  }); }, [state.user, f, cfg]);
  const config = useMemo(() => f && ({
    stake_cents: brlToCents(num(f.stake)), gale_count: num(f.gale_count), gale_multiplier: num(f.gale_multiplier), cycle_count: num(f.cycle_count), cycle_multiplier: num(f.cycle_multiplier), cycle_scope: f.cycle_scope,
    tie_protection: f.tie_protection, tie_stake_cents: f.tie_stake === '' ? null : brlToCents(num(f.tie_stake)), tie_gale_multiplier: num(f.tie_gale_multiplier),
    stop_unit: f.stop_unit, stop_win_cents: brlToCents(num(f.stop_win)), stop_loss_cents: brlToCents(num(f.stop_loss)), stop_win_percent: num(f.stop_win_percent), stop_loss_percent: num(f.stop_loss_percent),
    max_per_round_cents: brlToCents(num(f.max_per_round)), management_mode: f.management_mode, recovery_target_cents: brlToCents(num(f.recovery_target)),
    direct_enabled: f.direct_enabled, direct_rounds: num(f.direct_rounds), direct_stop_wins: num(f.direct_stop_wins), direct_stop_losses: num(f.direct_stop_losses), demo_odds: cfg.demo_odds,
  }), [f, cfg.demo_odds]);
  if (!f || !config) return <p className="text-sm text-muted-foreground">Carregando gestão…</p>;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: typeof e === 'boolean' ? e : e.target.value });
  const field = (k: string, label: string, hint?: string) => <label className="block text-xs text-muted-foreground">{label}<Input inputMode="decimal" disabled={on} value={f[k]} onChange={set(k)} />{hint && <span className="text-[10px]">{hint}</span>}</label>;
  const toggle = (k: string, label: string) => <label className="flex items-center gap-2 text-sm"><Switch disabled={on} checked={!!f[k]} onCheckedChange={set(k)} />{label}</label>;
  const choice = (k: string, opts: [string, string][]) => <div className="flex flex-wrap gap-2">{opts.map(([v, l]) => <Button key={v} size="sm" disabled={on} variant={f[k] === v ? 'default' : 'outline'} onClick={() => setF({ ...f, [k]: v })}>{l}</Button>)}</div>;
  const doPreview = async (side: BaccaratSide) => {
    const { sendBaccaratCommand, newCommand } = await import('@/lib/baccaratApi');
    try { setPreview({ side, ...(await sendBaccaratCommand(newCommand('preview', { side, config }))) }); } catch { setPreview(null); }
  };
  return <div className="grid gap-4 lg:grid-cols-2">
    {on && <p className={cn(card, 'text-sm text-muted-foreground lg:col-span-2')}>Desligue o sistema para alterar a Gestão.</p>}
    <section className={cn(card, 'space-y-3')}>
      <h2 className="font-semibold">Quanto apostar</h2>
      <div className="grid grid-cols-2 gap-3">{field('stake', 'Ficha base (R$)')}{field('max_per_round', 'Máximo por rodada (R$)', '0 = sem limite')}</div>
      <h3 className="pt-2 text-sm font-semibold">Gales</h3>
      <div className="grid grid-cols-2 gap-3">{field('gale_count', 'Quantidade (0–8)')}{field('gale_multiplier', 'Multiplicador do gale')}</div>
      <h3 className="pt-2 text-sm font-semibold">Ciclos</h3>
      <div className="grid grid-cols-2 gap-3">{field('cycle_count', 'Quantidade (0–5)')}{field('cycle_multiplier', 'Multiplicador do ciclo')}</div>
      {choice('cycle_scope', [['strategy', 'Por estratégia'], ['global', 'Global']])}
      <h3 className="pt-2 text-sm font-semibold">Recuperação</h3>
      {choice('management_mode', [['fixed_multiplier', 'Multiplicador fixo'], ['real_loss_recovery', 'Recuperar prejuízo real']])}
      {f.management_mode === 'real_loss_recovery' && field('recovery_target', 'Lucro alvo por recuperação (R$)')}
    </section>
    <section className={cn(card, 'space-y-3')}>
      <h2 className="font-semibold">Proteção no empate</h2>
      {toggle('tie_protection', 'Apostar também no Empate')}
      {f.tie_protection && <div className="grid grid-cols-2 gap-3">{field('tie_stake', 'Ficha do Empate (R$)', 'Vazio = 10% da ficha')}{field('tie_gale_multiplier', 'Multiplicador no gale')}</div>}
      <p className="text-[11px] text-muted-foreground">Sem proteção, um Empate devolve a aposta em Jogador/Banca e o gale não avança.</p>
      <h2 className="pt-2 font-semibold">Stop Win e Stop Loss</h2>
      {choice('stop_unit', [['value', 'Em reais'], ['percent', 'Em %']])}
      <div className="grid grid-cols-2 gap-3">{f.stop_unit === 'value' ? <>{field('stop_win', 'Stop Win (R$)', '0 = desligado')}{field('stop_loss', 'Stop Loss (R$)', '0 = desligado')}</> : <>{field('stop_win_percent', 'Stop Win (%)')}{field('stop_loss_percent', 'Stop Loss (%)')}</>}</div>
      <h2 className="pt-2 font-semibold">Aposta Direta</h2>
      {toggle('direct_enabled', 'Continuar apostando após o padrão')}
      {f.direct_enabled && <div className="grid grid-cols-3 gap-3">{field('direct_rounds', 'Rodadas')}{field('direct_stop_wins', 'Parar após greens')}{field('direct_stop_losses', 'Parar após losses')}</div>}
    </section>
    <section className={cn(card, 'space-y-3 lg:col-span-2')}>
      <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto font-semibold">Pior caso</h2>{BACCARAT_SIDES.map((s) => <Button key={s.id} size="sm" variant="outline" onClick={() => doPreview(s.id)}>Simular {s.label}</Button>)}</div>
      {preview ? <div className="text-xs"><p>Se todas as tentativas em {SIDE_LABEL[preview.side]} perderem: <b className="text-destructive">{fmtCents(preview.worst_case_cents)}</b></p>
        <ul className="mt-1 font-mono">{(preview.stages ?? []).map((s: any, i: number) => <li key={i}>{s.stage === 0 ? 'Entrada' : `Gale ${s.stage}`}{s.cycle ? ` · ciclo ${s.cycle}` : ''}: {fmtCents(s.total_cents)}</li>)}</ul></div>
        : <p className="text-xs text-muted-foreground">Simule para ver quanto a banca precisa cobrir.</p>}
      <p className="text-[11px] text-muted-foreground">Pagamentos usados na simulação: Jogador {cfg.demo_odds?.player ?? 2}x, Banca {cfg.demo_odds?.banker ?? 1.95}x, Empate {cfg.demo_odds?.tie ?? 9}x (valores de mercado, ainda não confirmados com a mesa).</p>
      <Button disabled={busy || on} onClick={() => run('config', { mode: 'demo', config }, 'Gestão salva')}>Salvar gestão</Button>
    </section>
  </div>;
}

export function PlansView({ state, run, busy }: { state: BacState; run: Run; busy: boolean }) {
  const on = !!state.user?.enabled;
  const cur = state.plan;
  const [type, setType] = useState<'none' | 'masaniello' | 'gerenci' | 'manual'>(cur?.type ?? 'none');
  const [f, setF] = useState<Record<string, any>>({ total: '20', target: '12', payout: '1.95', min: '0.10', max: '100', stop_win: '0', stop_loss: '0', profile: 'moderado', custom_cap_percent: '10', ai: false, progressive: false, safe: true, protection_first: false, protection_second: false, rounding: 'nearest', steps: '1, 2, 3' });
  const set = (k: string) => (e: any) => setF({ ...f, [k]: typeof e === 'boolean' ? e : e.target.value });
  const field = (k: string, label: string) => <label className="block text-xs text-muted-foreground">{label}<Input disabled={on} inputMode="decimal" value={f[k]} onChange={set(k)} /></label>;
  const toggle = (k: string, label: string) => <label className="flex items-center gap-2 text-sm"><Switch disabled={on} checked={!!f[k]} onCheckedChange={set(k)} />{label}</label>;
  const save = () => {
    if (type === 'none') return run('plan', { plan: null }, 'Plano removido');
    const common = { total: num(f.total), target: num(f.target), payout: num(f.payout), min_cents: brlToCents(num(f.min)), max_cents: brlToCents(num(f.max)) };
    if (type === 'masaniello') return run('plan', { type, plan: common }, 'Masaniello salvo');
    if (type === 'manual') return run('plan', { type, plan: { steps: f.steps.split(',').map((x: string) => brlToCents(num(x))).filter((x: number) => x > 0) } }, 'Progressão manual salva');
    // Meta/Stop Loss em R$ 0 encerram o plano já na primeira checagem (meta "batida" sem entrar).
    if (!(num(f.stop_win) > 0) || !(num(f.stop_loss) > 0)) return void toast.error('Informe a Meta e o Stop Loss do Gerenci.App (maiores que R$ 0). Com R$ 0 o plano termina antes da primeira entrada.');
    return run('plan', { type, plan: { ...common, stop_win_cents: brlToCents(num(f.stop_win)), stop_loss_cents: brlToCents(num(f.stop_loss)), profile: f.profile, custom_cap_percent: num(f.custom_cap_percent), ai: f.ai, progressive: f.progressive, safe: f.safe, protection_first: f.protection_first, protection_second: f.protection_second, rounding: f.rounding } }, 'Gerenci.App salvo');
  };
  return <div className="space-y-4">
    <section className={cn(card, 'space-y-2')}>
      <h2 className="font-semibold">Plano em uso: {cur?.type === 'masaniello' ? 'Masaniello' : cur?.type === 'gerenci' ? 'Gerenci.App' : cur?.type === 'manual' ? 'Progressão manual' : 'nenhum (Gestão padrão)'}</h2>
      <p className="text-xs text-muted-foreground">O plano define o valor de cada entrada no Demo. Alterar o plano desliga o sistema.</p>
      <div className="flex flex-wrap gap-2">{([['none', 'Nenhum'], ['masaniello', 'Masaniello'], ['gerenci', 'Gerenci.App'], ['manual', 'Progressão manual']] as const).map(([v, l]) => <Button key={v} size="sm" disabled={on} variant={type === v ? 'default' : 'outline'} onClick={() => setType(v)}>{l}</Button>)}</div>
    </section>
    {on && <p className={cn(card, 'text-sm text-muted-foreground')}>Desligue o sistema para alterar o plano.</p>}
    {type !== 'none' && type !== 'manual' && <section className={cn(card, 'grid gap-3 sm:grid-cols-3')}>
      {field('total', 'Total de entradas')}{field('target', 'Acertos esperados')}{field('payout', 'Pagamento (x)')}{field('min', 'Entrada mínima (R$)')}{field('max', 'Entrada máxima (R$)')}
      {type === 'gerenci' && <>{field('stop_win', 'Meta (R$)')}{field('stop_loss', 'Stop Loss (R$)')}{field('custom_cap_percent', 'Teto personalizado (%)')}
        <div className="sm:col-span-3 flex flex-wrap gap-2">{['conservador', 'moderado', 'agressivo', 'personalizado'].map((p) => <Button key={p} size="sm" disabled={on} variant={f.profile === p ? 'default' : 'outline'} onClick={() => setF({ ...f, profile: p })} className="capitalize">{p}</Button>)}</div>
        <div className="sm:col-span-3 flex flex-wrap gap-2">{[['up', 'Arredondar para cima'], ['down', 'Para baixo'], ['nearest', 'Mais próximo']].map(([v, l]) => <Button key={v} size="sm" disabled={on} variant={f.rounding === v ? 'default' : 'outline'} onClick={() => setF({ ...f, rounding: v })}>{l}</Button>)}</div>
        <div className="sm:col-span-3 grid gap-2 sm:grid-cols-3">{toggle('safe', 'Modo seguro')}{toggle('progressive', 'Aumento progressivo')}{toggle('ai', 'Ajuste por IA')}{toggle('protection_first', '1ª proteção')}{toggle('protection_second', '2ª proteção')}</div></>}
    </section>}
    {type === 'manual' && <section className={card}>{field('steps', 'Valor de cada entrada, em ordem (R$, separados por vírgula)')}</section>}
    <Button disabled={busy || on} onClick={save}>Salvar plano</Button>
  </div>;
}

export function EntryConditionView({ state, run, busy }: { state: BacState; run: Run; busy: boolean }) {
  const strategies = state.strategies ?? [];
  const [id, setId] = useState<string>('');
  const s = strategies.find((x) => x.id === id) ?? strategies[0];
  const [ec, setEc] = useState<Record<string, any>>({});
  useEffect(() => { setEc({ enabled: false, after_green: false, after_red: false, after_x_greens_enabled: false, after_x_greens: 2, after_x_losses_enabled: false, after_x_losses: 2, accuracy_filter_enabled: false, accuracy_action: 'activate', accuracy_operator: 'above', accuracy_threshold: 50, ...(s?.definition?.entry_condition ?? {}) }); }, [s?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return <p className={cn(card, 'text-sm text-muted-foreground')}>Crie uma estratégia primeiro para definir quando ela pode entrar.</p>;
  const sw = (k: string, label: string) => <label className="flex items-center gap-2 text-sm"><Switch checked={!!ec[k]} onCheckedChange={(v) => setEc({ ...ec, [k]: v })} />{label}</label>;
  const n = (k: string) => <Input className="w-20" inputMode="numeric" value={ec[k]} onChange={(e) => setEc({ ...ec, [k]: Number(e.target.value) || 0 })} />;
  const pick = (k: string, opts: [string, string][]) => <div className="flex gap-2">{opts.map(([v, l]) => <Button key={v} size="sm" variant={ec[k] === v ? 'default' : 'outline'} onClick={() => setEc({ ...ec, [k]: v })}>{l}</Button>)}</div>;
  return <div className="space-y-4">
    <section className={cn(card, 'space-y-2')}>
      <h2 className="font-semibold">Estratégia</h2>
      <div className="flex flex-wrap gap-2">{strategies.map((x) => <Button key={x.id} size="sm" variant={x.id === s.id ? 'default' : 'outline'} onClick={() => setId(x.id)}>{x.name}</Button>)}</div>
    </section>
    <section className={cn(card, 'space-y-3')}>
      {sw('enabled', 'Usar condição de entrada')}
      {ec.enabled && <>
        {sw('after_green', 'Entrar só depois de um green')}
        {sw('after_red', 'Entrar só depois de um loss')}
        <div className="flex items-center gap-3">{sw('after_x_greens_enabled', 'Depois de X greens seguidos')}{ec.after_x_greens_enabled && n('after_x_greens')}</div>
        <div className="flex items-center gap-3">{sw('after_x_losses_enabled', 'Depois de X losses seguidos')}{ec.after_x_losses_enabled && n('after_x_losses')}</div>
        {sw('accuracy_filter_enabled', 'Filtro de acerto')}
        {ec.accuracy_filter_enabled && <div className="flex flex-wrap items-center gap-2 text-sm">{pick('accuracy_action', [['activate', 'Ligar'], ['deactivate', 'Desligar']])} quando o acerto estiver {pick('accuracy_operator', [['above', 'acima de'], ['below', 'abaixo de']])} {n('accuracy_threshold')} %</div>}
        <p className="text-[11px] text-muted-foreground">Conta operações encerradas. Empate devolvido não conta como green nem loss.</p>
      </>}
      <Button disabled={busy} onClick={() => run('strategy', { strategy: { ...(s.definition ?? {}), id: s.id, name: s.name, active: !!s.active, entry_condition: ec } }, 'Condição de entrada salva')}>Salvar condição</Button>
    </section>
  </div>;
}

export function ConnectionView({ state, healthy }: { state: BacState; healthy: boolean }) {
  const f = state.feed;
  return <section className={cn(card, 'space-y-2 text-sm')}>
    <h2 className="font-semibold">Conexão da mesa</h2>
    <p>Mesa: {BACCARAT_TABLE.name} (Pragmatic)</p>
    <p>Situação: {healthy && f?.live && !f.stale ? <span className="text-success">ao vivo</span> : <span className="text-destructive">sem sinal da mesa</span>}</p>
    <p className="text-muted-foreground">Rodada atual: {f?.round_id ?? '—'} · fase {f?.phase === 'open' ? 'apostas abertas' : f?.phase === 'closed' ? 'apostas fechadas' : f?.phase ?? '—'}</p>
    <p className="text-xs text-muted-foreground">Fechar esta página não desliga o sistema: ele continua rodando no servidor até você desligar.</p>
  </section>;
}

export function RealLockedView() {
  return <section className={cn(card, 'mx-auto max-w-xl space-y-3 text-center')}>
    <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
    <h2 className="font-display text-lg font-semibold">Real do AutoBaccarat ainda indisponível</h2>
    <p className="text-sm text-muted-foreground">As apostas reais na 1win dependem de uma conexão de Baccarat que ainda está sendo verificada. Até lá, nenhum saldo real é usado.</p>
    <p className="text-sm text-muted-foreground">Use o modo Demo para montar e testar estratégias, Gestão e planos.</p>
    <Button disabled>Ligar Real (indisponível)</Button>
  </section>;
}

export function TutorialView() {
  return <section className={cn(card, 'space-y-3')}>
    <h2 className="font-display text-lg font-semibold">Como usar o AutoBaccarat</h2>
    <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
      <li><b className="text-foreground">Estratégias:</b> monte um padrão de resultados (Jogador, Banca, Empate) e escolha onde entrar quando ele sair.</li>
      <li><b className="text-foreground">Gestão:</b> defina a ficha, os gales, os ciclos, a proteção no empate e os limites de Stop Win e Stop Loss.</li>
      <li><b className="text-foreground">Masaniello / Gerenci:</b> opcional, deixa um plano decidir o valor de cada entrada.</li>
      <li><b className="text-foreground">Condição de Entrada:</b> limite quando cada estratégia pode entrar.</li>
      <li><b className="text-foreground">Operação:</b> ligue o sistema e acompanhe a banca e cada entrada.</li>
      <li><b className="text-foreground">Histórico:</b> confira cada entrada, gale e resultado, rodada por rodada.</li>
    </ol>
  </section>;
}
