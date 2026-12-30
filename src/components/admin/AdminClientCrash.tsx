import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

const GAMES = { lucky_jet: 'Lucky Jet', rocket_queen: 'Rocket Queen', rocket_x: 'Rocket X', crash: 'Crash' } as Record<string, string>;
type Op = { id: string; strategy_name: string | null; game: string; round_id: string; crash: number; slot: number; auto_cash_out: number; stake: number; gale_step: number; result: 'win' | 'loss'; profit: number; created_at: string };
type Strat = { id: string; name: string; game: string; active: boolean; autopilot_on: boolean; origin: string; stake: number; gales: number; gale_multiplier: number; stats_entries: number; stats_wins: number; stats_profit: number };
type Data = { wallet: Record<string, unknown> | null; autopilot: Record<string, unknown> | null; strategies: Strat[]; operations: Op[] };

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dt = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex justify-between gap-3 border-b border-border/50 py-1 text-sm"><span className="text-muted-foreground">{k}</span><span className="text-right font-medium">{v}</span></div>;

/** Read-only admin view of a client's Crash module (Demo), split by game. */
export function AdminClientCrash({ userId }: { userId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<string>('all');

  useEffect(() => {
    let on = true; setData(null); setError(null);
    void supabase.rpc('admin_get_client_crash' as never, { p_user_id: userId } as never).then(({ data: d, error: e }) => {
      if (!on) return;
      if (e) setError('Não foi possível carregar os dados do Crash.');
      else { const r = (d ?? {}) as Partial<Data>; setData({ wallet: r.wallet ?? null, autopilot: r.autopilot ?? null, strategies: r.strategies ?? [], operations: r.operations ?? [] }); }
    });
    return () => { on = false; };
  }, [userId]);

  const view = useMemo(() => {
    if (!data) return null;
    const ops = data.operations.filter((o) => game === 'all' || o.game === game);
    const start = Number(data.wallet?.start_balance ?? 1000);
    const startedAt = String(data.wallet?.started_at ?? '1970-01-01');
    let acc = 0;
    const curve = ops.map((o, i) => { acc += Number(o.profit); return { i: i + 1, saldo: Number((start + acc).toFixed(2)), t: dt(o.created_at) }; });
    const wins = ops.filter((o) => o.result === 'win').length;
    const staked = ops.reduce((a, o) => a + Number(o.stake), 0);
    const profit = ops.reduce((a, o) => a + Number(o.profit), 0);
    const bank = start + data.operations.filter((o) => o.created_at >= startedAt).reduce((a, o) => a + Number(o.profit), 0);
    const byGame = Object.keys(GAMES).map((g) => { const l = data.operations.filter((o) => o.game === g); return { g, n: l.length, w: l.filter((o) => o.result === 'win').length, p: l.reduce((a, o) => a + Number(o.profit), 0) }; });
    return { ops, curve, wins, staked, profit, bank, byGame, strategies: data.strategies.filter((s) => game === 'all' || s.game === game) };
  }, [data, game]);

  if (error) return <p className="py-6 text-center text-sm text-destructive">{error}</p>;
  if (!data || !view) return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  const ap = data.autopilot;
  const used = data.wallet || data.strategies.length || data.operations.length;

  return <div className="space-y-4">
    <div>
      <h4 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Módulo em uso</h4>
      <Row k="Usa o Crash" v={used ? 'Sim' : 'Nunca usou'} />
      <Row k="Demo" v={data.wallet ? (data.wallet.demo_enabled ? 'Ligado' : 'Desligado') : '—'} />
      <Row k="Real" v="Em breve (indisponível)" />
      <Row k="Estratégias automáticas" v={ap ? (ap.enabled ? 'Ligadas' : 'Desligadas') : '—'} />
      <Row k="Jogos da automática" v={Array.isArray(ap?.games) ? (ap!.games as string[]).map((g) => GAMES[g] ?? g).join(', ') : '—'} />
      <Row k="Banca Demo atual" v={brl(view.bank)} />
      <Row k="Banca inicial / sessão desde" v={data.wallet ? `${brl(Number(data.wallet.start_balance))} · ${dt(String(data.wallet.started_at))}` : '—'} />
      <Row k="Ficha principal" v={data.wallet ? brl(Number(data.wallet.main_stake)) : '—'} />
      <Row k="Stop Win / Loss" v={ap ? `${ap.stop_win ?? '—'} / ${ap.stop_loss ?? '—'}${data.wallet?.limits_in_percent ? ' (%)' : ''}` : '—'} />
      <Row k="Máx. gales / estratégias" v={ap ? `${ap.max_gales} / ${ap.max_strategies}` : '—'} />
      {ap?.stopped_reason && <Row k="Parou por" v={String(ap.stopped_reason)} />}
    </div>

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {view.byGame.map((b) => <button key={b.g} type="button" onClick={() => setGame(game === b.g ? 'all' : b.g)}
        className={cn('rounded-lg border p-2 text-left text-xs', game === b.g ? 'border-primary bg-primary/10' : 'border-border')}>
        <p className="font-semibold">{GAMES[b.g]}</p>
        <p className="text-muted-foreground">{b.n} entradas · {b.n ? Math.round((100 * b.w) / b.n) : 0}%</p>
        <p className={cn('font-mono font-semibold', b.p >= 0 ? 'text-success' : 'text-destructive')}>{brl(b.p)}</p>
      </button>)}
    </div>

    <div className="flex flex-wrap gap-1.5">
      {[['all', 'Todos os jogos'], ...Object.entries(GAMES)].map(([k, l]) => <button key={k} type="button" onClick={() => setGame(k)}
        className={cn('rounded-full border px-3 py-1 text-xs font-semibold', game === k ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground')}>{l}</button>)}
    </div>

    <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
      <div className="rounded-lg border border-border p-2"><p className="text-xs text-muted-foreground">Entradas</p><p className="font-mono font-semibold">{view.ops.length}</p></div>
      <div className="rounded-lg border border-border p-2"><p className="text-xs text-muted-foreground">Assertividade</p><p className="font-mono font-semibold">{view.ops.length ? Math.round((100 * view.wins) / view.ops.length) : 0}% · {view.wins}/{view.ops.length}</p></div>
      <div className="rounded-lg border border-border p-2"><p className="text-xs text-muted-foreground">Apostado</p><p className="font-mono font-semibold">{brl(view.staked)}</p></div>
      <div className="rounded-lg border border-border p-2"><p className="text-xs text-muted-foreground">Resultado</p><p className={cn('font-mono font-semibold', view.profit >= 0 ? 'text-success' : 'text-destructive')}>{brl(view.profit)}</p></div>
    </div>

    <div>
      <h4 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Evolução da banca Demo</h4>
      {view.curve.length < 2 ? <p className="py-4 text-center text-sm text-muted-foreground">Sem operações suficientes.</p> :
        <div className="h-48"><ResponsiveContainer width="100%" height="100%"><LineChart data={view.curve}>
          <XAxis dataKey="i" hide /><YAxis width={56} tick={{ fontSize: 10 }} domain={['auto', 'auto']} />
          <Tooltip formatter={(v: number) => brl(v)} labelFormatter={(_, p) => p?.[0]?.payload?.t ?? ''} />
          <Line type="monotone" dataKey="saldo" stroke="hsl(var(--primary))" dot={false} strokeWidth={2} />
        </LineChart></ResponsiveContainer></div>}
    </div>

    <div>
      <h4 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Estratégias ({view.strategies.length})</h4>
      {view.strategies.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma.</p> :
        <div className="max-h-56 space-y-1 overflow-auto">{view.strategies.map((s) => <div key={s.id} className="flex items-center justify-between gap-2 rounded border border-border/60 px-2 py-1 text-xs">
          <div className="min-w-0"><p className="truncate font-semibold">{s.name}</p>
            <p className="text-muted-foreground">{GAMES[s.game]} · {s.active ? 'Ativa' : 'Desativada'}{s.autopilot_on ? ' · Automática' : ''}{s.origin === 'manual' ? ' · Criada pelo usuário' : ''} · {brl(Number(s.stake))} · {s.gales ? `${s.gales}×${s.gale_multiplier}` : 'sem gale'}</p></div>
          <span className="shrink-0 font-mono">{s.stats_entries ? Math.round((100 * s.stats_wins) / s.stats_entries) : 0}% · {brl(Number(s.stats_profit))}</span>
        </div>)}</div>}
    </div>

    <div>
      <h4 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Últimas operações</h4>
      {view.ops.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma.</p> :
        <div className="max-h-64 overflow-auto"><table className="w-full text-xs"><thead className="text-muted-foreground"><tr className="text-left"><th>Data</th><th>Jogo</th><th>Estratégia</th><th>Saída</th><th>Vela</th><th>Ficha</th><th className="text-right">Lucro</th></tr></thead>
          <tbody>{[...view.ops].reverse().slice(0, 200).map((o) => <tr key={o.id} className="border-t border-border/40">
            <td>{dt(o.created_at)}</td><td>{GAMES[o.game]}</td><td className="max-w-[8rem] truncate">{o.strategy_name ?? '—'}{o.gale_step ? ` (G${o.gale_step})` : ''}</td>
            <td className="font-mono">{Number(o.auto_cash_out).toFixed(2)}x</td><td className="font-mono">{Number(o.crash).toFixed(2)}x</td><td className="font-mono">{brl(Number(o.stake))}</td>
            <td className={cn('text-right font-mono', o.result === 'win' ? 'text-success' : 'text-destructive')}>{brl(Number(o.profit))}</td></tr>)}</tbody></table></div>}
    </div>
  </div>;
}
