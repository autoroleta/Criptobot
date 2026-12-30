import { useMemo, useState } from 'react';
import { ArrowRight, Bot, ChevronDown, Power, Search, Trophy, Flame } from 'lucide-react';
import { Brush, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CRASH_GAME_LABELS, type CrashGame } from '@/lib/crashBets';
import { groupCrashOperations, maxProjectedExposure, riskLevel, strategyExposure, type CrashOpRow, type OpStatus, type StratLite } from '@/lib/crashOps';
import { cn } from '@/lib/utils';

const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fx = (v: number) => `${Number(v).toFixed(2)}x`;
const num = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null; };
const gameLabel = (g: string) => CRASH_GAME_LABELS[g as CrashGame] ?? g;

type Strat = StratLite & { name: string; stats_entries?: number; stats_wins?: number; stats_profit?: number };
export type CrashWalletFull = { start_balance: number; started_at: string; demo_enabled?: boolean; main_stake?: number; limits_in_percent?: boolean } | null;
type Limits = { stop_win: number | null; stop_loss: number | null; max_gales?: number; max_strategies?: number; target_cashout?: number | null; gale_multiplier?: number; stopped_reason?: string | null; cycle_count?: number; cycle_multiplier?: number; cycle_scope?: string } | null;
type LimitsPatch = { stop_win: number | null; stop_loss: number | null; max_gales?: number; max_strategies?: number; target_cashout?: number | null; gale_multiplier?: number; cycle_count?: number; cycle_multiplier?: number; cycle_scope?: string };

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn('rounded-2xl border border-border bg-card/80 p-4', className)}>{children}</section>;
}
function Metric({ k, v, tone, big }: { k: string; v: string; tone?: string; big?: boolean }) {
  return <div><p className="text-[11px] text-muted-foreground">{k}</p><p className={cn('font-mono font-bold tabular-nums', big ? 'text-2xl' : 'text-sm', tone)}>{v}</p></div>;
}

/* ---------------- Gestão ---------------- */
export function CrashManagement({ bank, wallet, limits, strats, onSaveWallet, onSaveLimits, onSaveStrategy, real }: {
  real?: { locked: boolean; onSave: (p: { main_stake: number; gale_multiplier: number; max_gales: number; stop_win: number | null; stop_loss: number | null; cycle_count: number; cycle_multiplier: number; cycle_scope: string }) => Promise<boolean>; refresh?: React.ReactNode };
  bank: number; wallet: CrashWalletFull; limits: Limits; strats: Strat[];
  onSaveWallet: (p: { main_stake?: number; limits_in_percent?: boolean }) => Promise<boolean>;
  onSaveLimits: (p: LimitsPatch) => Promise<boolean>;
  onSaveStrategy: (id: string, p: { stake: number; gale_multiplier?: number }) => Promise<boolean>;
}) {
  const [scope, setScope] = useState(real ? 'global-real' : 'global-demo');
  const strat = real ? undefined : strats.find((s) => s.id === scope);
  const mainStake = Number(strat?.stake ?? wallet?.main_stake ?? 1);
  const exposure = strat ? strategyExposure(strat) : maxProjectedExposure(strats);
  const pct = bank > 0 ? (exposure / bank) * 100 : 0;
  const sw = limits?.stop_win ?? null, sl = limits?.stop_loss ?? null;
  const [pctMode, setPctMode] = useState(!!wallet?.limits_in_percent);
  const [stakeIn, setStakeIn] = useState('');
  const [swIn, setSwIn] = useState('');
  const [slIn, setSlIn] = useState('');
  const [galesIn, setGalesIn] = useState('');
  const [simIn, setSimIn] = useState('');
  const [tgtIn, setTgtIn] = useState('');
  const [multIn, setMultIn] = useState('');
  const multCur = strat ? Number((strat as any).gale_multiplier ?? 2) : Number(limits?.gale_multiplier ?? 2);
  const multVal = () => { const n = num(multIn); return n == null ? multCur : Math.max(1, Math.min(10, n)); };
  const tgt = limits?.target_cashout ?? null;
  const maxG = limits?.max_gales ?? 2, maxS = limits?.max_strategies ?? 3;
  const clampInt = (s: string, lo: number, hi: number, d: number) => { const n = Math.trunc(Number(s)); return s.trim() && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const [msg, setMsg] = useState('');
  const [cycOn, setCycOn] = useState((limits?.cycle_count ?? 0) > 0);
  const [cycCountIn, setCycCountIn] = useState('');
  const [cycMultIn, setCycMultIn] = useState('');
  const [cycScope, setCycScope] = useState(limits?.cycle_scope === 'global' ? 'global' : 'strategy');
  const cycCountCur = (limits?.cycle_count ?? 0) > 0 ? limits!.cycle_count! : 1;
  const cycMultCur = Number(limits?.cycle_multiplier ?? 2);
  const cycPatch = () => ({ cycle_count: cycOn ? clampInt(cycCountIn, 1, 5, cycCountCur) : 0, cycle_multiplier: (() => { const n = num(cycMultIn); return n == null ? cycMultCur : Math.max(1, Math.min(20, n)); })(), cycle_scope: cycScope });
  const toInput = (v: number | null) => (v == null ? '' : pctMode && bank > 0 ? ((v / bank) * 100).toFixed(1) : String(v));
  const fromInput = (s: string) => { const n = num(s); return n == null ? null : pctMode ? +((bank * n) / 100).toFixed(2) : n; };
  const save = async () => {
    setMsg('');
    const st = num(stakeIn || String(mainStake));
    if (!(st && st > 0)) return setMsg('Informe uma ficha válida.');
    if (real) {
      if (real.locked) return setMsg('Desligue o Real para editar.');
      if (tgtIn.trim() !== '' && !(await onSaveLimits({ stop_win: null, stop_loss: null, target_cashout: tgtIn.trim() === '' ? tgt : tgtIn.trim() === '0' ? null : Math.max(1.01, Math.min(1000, num(tgtIn) ?? 2)) }))) return;
      const ok = await real.onSave({ main_stake: st, gale_multiplier: multVal(), max_gales: clampInt(galesIn, 0, 10, maxG), stop_win: fromInput(swIn || toInput(sw)), stop_loss: fromInput(slIn || toInput(sl)), ...cycPatch() });
      if (ok) { setMsg('Gestão Real salva.'); setStakeIn(''); setSwIn(''); setSlIn(''); setGalesIn(''); setMultIn(''); }
      return;
    }
    const ok1 = strat ? await onSaveStrategy(strat.id, { stake: st, gale_multiplier: multVal() }) : await onSaveWallet({ main_stake: st, limits_in_percent: pctMode });
    const ok2 = strat ? true : await onSaveLimits({ stop_win: fromInput(swIn || toInput(sw)), stop_loss: fromInput(slIn || toInput(sl)), max_gales: clampInt(galesIn, 0, 10, maxG), max_strategies: clampInt(simIn, 1, 20, maxS), gale_multiplier: multVal(), target_cashout: tgtIn.trim() === '' ? tgt : tgtIn.trim() === '0' ? null : Math.max(1.01, Math.min(1000, num(tgtIn) ?? 2)), ...cycPatch() });
    if (ok1 && ok2) { setMsg('Gestão salva.'); setStakeIn(''); setSwIn(''); setSlIn(''); setGalesIn(''); setSimIn(''); setTgtIn(''); setMultIn(''); }
  };
  const marker = Math.min(100, (pct / 40) * 100);
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex-1"><h2 className="font-display text-xl font-semibold">Gestão</h2><p className="text-xs text-muted-foreground">Ficha, limites da sessão e risco. Ao bater Stop Win ou Stop Loss, o sistema desliga sozinho.</p></div>
      <Select value={scope} onValueChange={(v) => { setScope(v); setStakeIn(''); }}>
        <SelectTrigger className="w-[220px]" aria-label="Escopo da gestão"><SelectValue /></SelectTrigger>
        <SelectContent>
          {real ? <SelectItem value="global-real">Global — Real</SelectItem> : <SelectItem value="global-demo">Global — Demo</SelectItem>}
          {!real && strats.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>

    <div className="grid gap-3 sm:grid-cols-2">
      <Card><p className="flex items-center gap-2 text-xs text-muted-foreground">Banca atual {real ? <span className="rounded bg-success/15 px-1.5 py-0.5 text-[10px] font-bold text-success">REAL</span> : <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">DEMO</span>}{real?.refresh}</p><p className="font-display text-3xl font-black tabular-nums">{money(bank)}</p></Card>
      <Card><p className="text-xs text-muted-foreground">Ficha principal{strat ? ' · desta estratégia' : ''}</p><p className="font-display text-3xl font-black tabular-nums">{money(mainStake)}</p></Card>
      <Card><p className="mb-2 text-xs text-muted-foreground">Limites da sessão</p><div className="grid grid-cols-2 gap-2">
        <Metric k="Stop Win" v={sw != null ? `+${money(sw)}` : 'Sem limite'} tone="text-success" big />
        <Metric k="Stop Loss" v={sl != null ? `-${money(sl)}` : 'Sem limite'} tone="text-destructive" big /></div></Card>
      <Card><p className="text-xs text-muted-foreground">Exposição máxima projetada</p><p className="font-display text-3xl font-black tabular-nums text-crash-high">{money(exposure)}</p>
        <p className="text-xs text-muted-foreground">{(exposure / (mainStake || 1)).toFixed(1)} unidades principais</p></Card>
    </div>

    <Card>
      <p className="mb-3 text-sm font-semibold">Perfil de risco</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Metric k="Banca atual" v={money(bank)} /><Metric k="Exposição máxima" v={money(exposure)} tone="text-crash-high" />
        <Metric k="% da banca" v={`${pct.toFixed(1)}%`} /><Metric k="Stop Win" v={sw != null ? money(sw) : '—'} tone="text-success" /><Metric k="Stop Loss" v={sl != null ? money(sl) : '—'} tone="text-destructive" />
      </div>
      <div className="relative mt-4 h-2.5 rounded-full bg-gradient-to-r from-success via-crash-top to-destructive">
        <span className="absolute -top-1 h-4.5 w-1.5 -translate-x-1/2 rounded-full border-2 border-background bg-foreground" style={{ left: `${marker}%`, height: 18 }} aria-label={`Risco ${riskLevel(pct)}`} />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>Baixo</span><span>Moderado</span><span>Alto</span></div>
      <p className="mt-2 text-xs">Risco atual: <b>{riskLevel(pct)}</b></p>
    </Card>

    <Card>
      <p className="mb-3 text-sm font-semibold">Configurações salvas{strat ? ' · desta estratégia' : (real ? ' · Global Real' : ' · Global Demo')}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric k="Ficha principal" v={money(mainStake)} />
        <Metric k="Multiplicador do gale" v={`${multCur}x`} />
        {!strat && <>
          <Metric k="Stop Win" v={sw != null ? `+${money(sw)}${bank > 0 ? ` (${((sw / bank) * 100).toFixed(1)}%)` : ''}` : 'Sem limite'} tone="text-success" />
          <Metric k="Stop Loss" v={sl != null ? `-${money(sl)}${bank > 0 ? ` (${((sl / bank) * 100).toFixed(1)}%)` : ''}` : 'Sem limite'} tone="text-destructive" />
          <Metric k="Máximo de gales" v={String(maxG)} />
          <Metric k="Estratégias simultâneas" v={String(maxS)} />
          <Metric k="Alvo de saída" v={tgt != null ? `${tgt}x` : 'Livre'} />
          <Metric k="Limites em" v={wallet?.limits_in_percent ? '% da banca' : 'R$'} />
          <Metric k="Ciclos" v={(limits?.cycle_count ?? 0) > 0 ? `${limits!.cycle_count} · ${cycMultCur}x · ${limits?.cycle_scope === 'global' ? 'Global' : 'por estratégia'}` : 'Desativados'} />
        </>}
        {strat && <Metric k="Gales" v={String((strat as any).gales ?? 0)} />}
      </div>
    </Card>

    <Card className="space-y-3">
      <div className="flex items-center gap-3"><p className="flex-1 text-sm font-semibold">Limites da sessão</p>
        {!strat && <div className="inline-flex rounded-md border border-border p-0.5 text-xs font-semibold">
          {[false, true].map((p) => <button key={String(p)} type="button" onClick={() => { setPctMode(p); setSwIn(''); setSlIn(''); }} className={cn('rounded px-2 py-1', pctMode === p ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>{p ? '% da banca' : 'R$'}</button>)}
        </div>}
      </div>
      {real?.locked && <p className="rounded-lg border border-warning/40 bg-warning/10 p-2 text-xs text-warning">Desligue o Real para editar.</p>}
      <fieldset disabled={!!real?.locked} className="grid gap-3 disabled:opacity-60 sm:grid-cols-3">
        <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Ficha principal (R$)</span><Input inputMode="decimal" placeholder={String(mainStake)} value={stakeIn} onChange={(e) => setStakeIn(e.target.value)} /></label>
        <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Multiplicador do gale</span><Input inputMode="decimal" placeholder={String(multCur)} value={multIn} onChange={(e) => setMultIn(e.target.value)} /><span className="block text-[11px] text-muted-foreground">Quanto a ficha multiplica a cada gale. Ex: 2 = R$1 → R$2 → R$4. De 1 a 10.</span></label>
        {!strat && <>
          <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Stop Win ({pctMode ? '%' : 'R$'})</span><Input inputMode="decimal" placeholder={toInput(sw) || 'Sem limite'} value={swIn} onChange={(e) => setSwIn(e.target.value)} /></label>
          <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Stop Loss ({pctMode ? '%' : 'R$'})</span><Input inputMode="decimal" placeholder={toInput(sl) || 'Sem limite'} value={slIn} onChange={(e) => setSlIn(e.target.value)} /></label>
          <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Máximo de gales</span><Input inputMode="numeric" placeholder={String(maxG)} value={galesIn} onChange={(e) => setGalesIn(e.target.value)} /><span className="block text-[11px] text-muted-foreground">Teto para todas as estratégias. Ex: 2 gales = até 3 entradas no mesmo sinal.</span></label>
          {!real && <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Estratégias simultâneas</span><Input inputMode="numeric" placeholder={String(maxS)} value={simIn} onChange={(e) => setSimIn(e.target.value)} /><span className="block text-[11px] text-muted-foreground">Quantas estratégias automáticas ficam ativas por jogo.</span></label>}
          <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Alvo de saída (x)</span><Input inputMode="decimal" placeholder={tgt != null ? String(tgt) : 'Livre'} value={tgtIn} onChange={(e) => setTgtIn(e.target.value)} /><span className="block text-[11px] text-muted-foreground">Ex: 2 = só usa estratégias automáticas que rodam de 2x pra cima, sempre saindo em 2x. Digite 0 para deixar livre.{real ? ' Vale também para o Demo.' : ''}</span></label>
        </>}
      </fieldset>
      {!strat && <fieldset disabled={!!real?.locked} className="space-y-3 rounded-xl border border-border p-3 disabled:opacity-60">
        <div className="flex items-center gap-3"><div className="flex-1"><p className="text-sm font-semibold">Ciclos</p><p className="text-[11px] text-muted-foreground">{cycOn ? 'Se toda a sequência (entrada + gales) for perdida, a próxima operação parte da última aposta × multiplicador do ciclo. Um WIN volta à ficha inicial.' : 'Desligado: depois de perder tudo, a próxima entrada volta à ficha inicial.'}</p></div>
          <Switch checked={cycOn} onCheckedChange={setCycOn} aria-label="Ativar ciclos" /></div>
        {cycOn && <>
          <div className="grid gap-2 sm:grid-cols-2">{([['strategy', 'Por estratégia', 'Cada estratégia continua sua própria sequência.'], ['global', 'Global', 'A próxima operação continua a sequência, mesmo em outra estratégia.']] as const).map(([v, t, d]) =>
            <button key={v} type="button" onClick={() => setCycScope(v)} className={cn('rounded-lg border p-3 text-left', cycScope === v ? 'border-primary bg-primary/10 text-primary' : 'border-border')}><b className="block text-sm">{t}</b><span className="text-[11px] text-muted-foreground">{d}</span></button>)}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Quantidade de ciclos (1 a 5)</span><Input inputMode="numeric" placeholder={String(cycCountCur)} value={cycCountIn} onChange={(e) => setCycCountIn(e.target.value)} /></label>
            <label className="space-y-1 text-sm"><span className="text-xs text-muted-foreground">Multiplicador do ciclo (ex.: 1,27)</span><Input inputMode="decimal" placeholder={String(cycMultCur)} value={cycMultIn} onChange={(e) => setCycMultIn(e.target.value)} /></label>
          </div>
        </>}
      </fieldset>}
      {real && <p className="text-[11px] text-muted-foreground">O alvo de saída e as estratégias simultâneas são os mesmos do Demo, porque as estratégias são compartilhadas. Mudar o alvo aqui muda também no Demo.</p>}
      <div className="flex items-center gap-3"><Button onClick={save} disabled={!!real?.locked}>Salvar gestão</Button>{msg && <span className="text-sm text-success">{msg}</span>}</div>
    </Card>
  </div>;
}

/* ---------------- Operação ---------------- */
export function CrashOnboarding({ onGo }: { onGo: (tab: 'gestao' | 'strat') => void }) {
  const steps = [
    { n: '01', t: 'Revise a gestão', d: 'Ficha, Stop Win e Stop Loss.', a: () => onGo('gestao') },
    { n: '02', t: 'Prepare uma estratégia', d: 'Crie, use uma sugestão ou ligue as automáticas.', a: () => onGo('strat') },
    { n: '03', t: 'Ligue o Demo quando estiver pronto', d: 'Na Operação, clique em Ligar sistema.' },
  ];
  return <Card className="border-primary/40 bg-primary/5">
    <p className="font-display text-lg font-semibold">Prepare seu primeiro teste</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-3">{steps.map((s) => <button key={s.n} type="button" disabled={!s.a} onClick={s.a}
      className="rounded-xl border border-border bg-card/80 p-3 text-left transition-colors enabled:hover:border-primary/60">
      <p className="font-mono text-xs font-bold text-primary">{s.n}</p><p className="mt-1 text-sm font-semibold">{s.t}{s.a && <ArrowRight className="ml-1 inline h-3.5 w-3.5" />}</p><p className="text-xs text-muted-foreground">{s.d}</p>
    </button>)}</div>
  </Card>;
}

export function CrashOperationStatus({ demoOn, strats, game, apOn, apGames, stoppedReason, onPower, onGo, real, powerSlot }: {
  demoOn: boolean; strats: Strat[]; game: CrashGame; apOn: boolean; apGames: string[]; stoppedReason?: string | null; onPower?: () => void; onGo: (tab: 'hist' | 'strat') => void;
  real?: boolean; powerSlot?: React.ReactNode;
}) {
  const active = strats.filter((s) => s.active);
  const armed = active.find((s) => Object.keys(s.pending ?? {}).length > 0);
  const next = !demoOn ? (stoppedReason === 'stop_win' ? 'Parado: Stop Win atingido' : stoppedReason === 'stop_loss' ? 'Parado: Stop Loss atingido' : stoppedReason === 'saldo_insuficiente' ? 'Parado: saldo insuficiente' : 'Sistema desligado') : armed ? `Apostar na próxima vela (${gameLabel(armed.game)})` : active.length ? 'Aguardar padrão confirmar' : 'Ativar uma estratégia';
  return <div className="grid gap-3 md:grid-cols-2">
    <Card className="space-y-3">
      <p className="text-sm font-semibold">Operação atual</p>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <Metric k="Modo" v={demoOn ? (real ? 'Real ligado' : 'Demo ligado') : 'Desligado'} tone={demoOn ? 'text-success' : 'text-muted-foreground'} />
        <Metric k="Estratégia atual" v={armed?.name ?? '—'} />
        <Metric k="Jogo" v={armed ? gameLabel(armed.game) : gameLabel(game)} />
        <Metric k="Próxima ação" v={next} />
      </dl>
      <div className="flex flex-wrap gap-2">
        {powerSlot ?? <Button size="sm" variant={demoOn ? 'destructive' : 'default'} onClick={onPower}><Power className="mr-1 h-4 w-4" />{demoOn ? 'Desligar sistema' : 'Ligar sistema'}</Button>}
        <Button size="sm" variant="outline" onClick={() => onGo('hist')}>Ver operações <ArrowRight className="ml-1 h-4 w-4" /></Button>
      </div>
    </Card>
    <Card className="space-y-3">
      <p className="text-sm font-semibold">Estratégias</p>
      <dl className="grid grid-cols-3 gap-3 text-xs">
        <Metric k="Disponíveis" v={String(strats.length)} />
        <Metric k="Em análise agora" v={String(active.length)} />
        <Metric k="Automáticas" v={apOn ? `Ligadas · ${apGames.length} jogo(s)` : 'Desligadas'} tone={apOn ? 'text-primary' : 'text-muted-foreground'} />
      </dl>
      <Button size="sm" variant="outline" onClick={() => onGo('strat')}>Ver estratégias <ArrowRight className="ml-1 h-4 w-4" /></Button>
    </Card>
  </div>;
}

/* ---------------- Desempenho ---------------- */
export function CrashPerformance({ ops, wallet }: { ops: CrashOpRow[]; wallet: CrashWalletFull }) {
  const [range, setRange] = useState<'session' | 'all'>('session');
  const startedAt = wallet?.started_at ?? '1970';
  const start = Number(wallet?.start_balance ?? 1000);
  const data = useMemo(() => {
    const list = [...ops].filter((o) => range === 'all' || o.created_at >= startedAt).sort((a, b) => a.created_at.localeCompare(b.created_at));
    const before = range === 'all' ? ops.filter((o) => o.created_at < startedAt).reduce((a, o) => a + Number(o.profit), 0) : 0;
    let bal = start - before;
    const pts = [{ t: 'Início', v: +bal.toFixed(2) }];
    for (const o of list) { bal += Number(o.profit); pts.push({ t: new Date(o.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), v: +bal.toFixed(2) }); }
    return pts;
  }, [ops, range, startedAt, start]);
  const vals = data.map((d) => d.v);
  return <Card className="space-y-3">
    <div className="flex flex-wrap items-center gap-2"><p className="flex-1 font-display text-lg font-semibold">Desempenho</p>
      <div className="inline-flex rounded-md border border-border p-0.5 text-xs font-semibold">
        {(['session', 'all'] as const).map((r) => <button key={r} type="button" onClick={() => setRange(r)} className={cn('rounded px-2 py-1', range === r ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>{r === 'session' ? 'Sessão atual' : 'Tudo'}</button>)}
      </div></div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Metric k="Saldo inicial" v={money(vals[0])} /><Metric k="Saldo atual" v={money(vals[vals.length - 1])} tone={vals[vals.length - 1] >= vals[0] ? 'text-success' : 'text-destructive'} />
      <Metric k="Máxima" v={money(Math.max(...vals))} tone="text-success" /><Metric k="Mínima" v={money(Math.min(...vals))} tone="text-destructive" />
    </div>
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey="t" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} minTickGap={24} />
          <YAxis width={56} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', fontSize: 12 }} formatter={(v: number) => money(v)} />
          <Line type="monotone" dataKey="v" stroke="hsl(var(--primary))" dot={false} strokeWidth={2} name="Banca" />
          {data.length > 12 && <Brush dataKey="t" height={18} stroke="hsl(var(--primary))" fill="hsl(var(--card))" travellerWidth={8} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
    {data.length > 12 && <p className="text-[11px] text-muted-foreground">Arraste as bordas da barra abaixo do gráfico para dar zoom.</p>}
  </Card>;
}

/* ---------------- Estratégias: destaques ---------------- */
export function CrashHighlights({ strats, ops, apOn, onToggleAp, filters }: { strats: Strat[]; ops: CrashOpRow[]; apOn: boolean; onToggleAp: (v: boolean) => void; filters?: React.ReactNode }) {
  const stats = useMemo(() => {
    const m = new Map<string, { profit: number; n: number; w: number }>();
    for (const o of ops) { if (!o.strategy_id) continue; const s = m.get(o.strategy_id) ?? { profit: 0, n: 0, w: 0 }; s.profit += Number(o.profit); s.n++; if (o.result === 'win') s.w++; m.set(o.strategy_id, s); }
    return m;
  }, [ops]);
  const withStats = strats.filter((s) => stats.has(s.id)).map((s) => ({ s, ...stats.get(s.id)! }));
  const best = [...strats].filter((s) => (s.stats_entries ?? 0) > 0)
    .map((s) => ({ s, profit: +(Number(s.stats_profit ?? 0) * Number(s.stake)).toFixed(2), n: s.stats_entries ?? 0, w: s.stats_wins ?? 0 }))
    .sort((a, b) => b.profit - a.profit || b.w / b.n - a.w / a.n)[0];
  const most = [...withStats].sort((a, b) => b.n - a.n)[0];
  const H = ({ title, sub, icon: I, x }: { title: string; sub?: string; icon: typeof Trophy; x?: typeof most }) => <Card className="space-y-2">
    <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><I className="h-4 w-4 text-crash-top" />{title}</p>
    {sub && <p className="-mt-1 text-[11px] text-muted-foreground">{sub}</p>}
    {!x ? <p className="text-sm text-muted-foreground">Sem operações ainda.</p> : <>
      <div className="flex items-center gap-2"><p className="min-w-0 flex-1 truncate font-semibold">{x.s.name}</p>
        <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-bold', x.s.active ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground')}>{x.s.active ? 'Ativa' : 'Disponível, não ativada'}</span></div>
      <div className="grid grid-cols-3 gap-2"><Metric k="Resultado" v={money(x.profit)} tone={x.profit >= 0 ? 'text-success' : 'text-destructive'} /><Metric k="Operações" v={String(x.n)} /><Metric k="Acerto" v={`${Math.round((100 * x.w) / x.n)}%`} /></div>
    </>}
  </Card>;
  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2"><H title="Melhor desempenho" sub="Maior lucro nas últimas 50 velas." icon={Trophy} x={best} /><H title="Mais utilizada" icon={Flame} x={most} /></div>
    <Card className="space-y-2">
      <div className="flex items-center gap-3">
        <Bot className={cn('h-5 w-5', apOn ? 'text-primary' : 'text-muted-foreground')} />
        <div className="flex-1"><p className="text-sm font-semibold">Usar estratégias automáticas</p><p className="text-xs text-muted-foreground">O sistema escolhe e liga as melhores estratégias salvas · as manuais não são alteradas.</p></div>
        <Switch checked={apOn} onCheckedChange={onToggleAp} aria-label="Usar estratégias automáticas" />
      </div>
      {apOn && filters}
    </Card>
  </div>;
}

/* ---------------- Histórico ---------------- */
const STATUS_TABS: { k: 'all' | OpStatus; label: string }[] = [
  { k: 'all', label: 'Todas' }, { k: 'running', label: 'Em andamento' }, { k: 'won', label: 'Ganhou' }, { k: 'lost', label: 'Perdeu' }, { k: 'interrupted', label: 'Interrompida' },
];
const STATUS_TONE: Record<OpStatus, string> = { running: 'bg-crash-mid/15 text-crash-mid', won: 'bg-success/15 text-success', lost: 'bg-destructive/15 text-destructive', interrupted: 'bg-muted text-muted-foreground' };

export function CrashHistory({ ops, strats, wallet }: { ops: CrashOpRow[]; strats: Strat[]; wallet: CrashWalletFull }) {
  const [tab, setTab] = useState<'all' | OpStatus>('all');
  const [q, setQ] = useState('');
  const [sid, setSid] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => groupCrashOperations(ops, strats), [ops, strats]);
  const list = groups.filter((g) => (tab === 'all' || g.status === tab) && (sid === 'all' || g.strategy_id === sid)
    && (!q.trim() || `${g.strategy_name} ${gameLabel(g.game)}`.toLowerCase().includes(q.trim().toLowerCase())));
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-1.5">{STATUS_TABS.map((t) => <button key={t.k} type="button" onClick={() => setTab(t.k)}
      className={cn('rounded-full border px-3 py-1 text-xs font-semibold', tab === t.k ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground')}>
      {t.label} <span className="font-mono opacity-70">{t.k === 'all' ? groups.length : groups.filter((g) => g.status === t.k).length}</span></button>)}</div>
    <div className="flex flex-wrap gap-2">
      <div className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Buscar estratégia ou jogo" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Select value={sid} onValueChange={setSid}><SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">Todas as estratégias</SelectItem>{strats.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>
    </div>
    {list.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Nenhuma operação com esses filtros.</p> :
      <div className="space-y-2">{list.slice(0, 80).map((g) => <Card key={g.key} className="p-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className={cn('rounded px-2 py-0.5 text-[11px] font-bold', STATUS_TONE[g.status])}>{STATUS_TABS.find((t) => t.k === g.status)?.label}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{g.strategy_name} <span className="font-normal text-muted-foreground">· {gameLabel(g.game)} · S{g.slot}</span></span>
          <span className="font-mono text-xs text-muted-foreground">{new Date(g.started_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
          <span className={cn('font-mono text-sm font-bold', g.profit >= 0 ? 'text-success' : 'text-destructive')}>{g.profit >= 0 ? '+' : ''}{money(g.profit)}</span>
          <button type="button" className="flex items-center text-xs font-semibold text-primary" onClick={() => setOpen(open === g.key ? null : g.key)}>
            Ver detalhes <ChevronDown className={cn('h-4 w-4 transition-transform', open === g.key && 'rotate-180')} /></button>
        </div>
        {open === g.key && <ul className="mt-2 divide-y divide-border rounded-lg border border-border text-xs">{g.entries.map((e) => <li key={e.id} className="flex flex-wrap gap-x-3 px-3 py-1.5">
          <span className="w-16 text-muted-foreground">{e.gale_step ? `Gale ${e.gale_step}` : 'Entrada'}</span>
          <span className="font-mono">{money(Number(e.stake))}</span><span className="font-mono">alvo {fx(e.auto_cash_out)}</span><span className="font-mono">vela {fx(e.crash)}</span>
          <span className={cn('ml-auto font-mono font-bold', e.result === 'win' ? 'text-success' : 'text-destructive')}>{e.result === 'win' ? 'WIN' : 'LOSS'} {money(Number(e.profit))}</span>
        </li>)}</ul>}
      </Card>)}</div>}
    <CrashPerformance ops={ops} wallet={wallet} />
  </div>;
}
