import { Spade } from 'lucide-react';
import { isBaccaratEnabled } from '@/lib/baccarat';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Power } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { CRASH_GAMES, CRASH_GAME_LABELS, FIXED_CRASH_RANGES, type CrashGame, type CrashRange } from '@/lib/crashBets';
import { useCrashLive } from '@/hooks/useCrashLive';
import { CrashGameSelect, CrashOperation, type OpRow, type Wallet } from '@/components/crash/CrashOperation';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { CrashRealRefresh, CrashRealSection, useCrashReal } from '@/components/crash/CrashReal';
import { CrashShell, type CrashSection } from '@/components/crash/CrashShell';
import { CrashGeneratorStatus, CrashStrategyForm, CrashStrategyList, CrashSuggestions, type CrashStrat, type CrashStratInput } from '@/components/crash/CrashStrategies';
import { CrashAutoFilters, type AutoPilot } from '@/components/crash/CrashAutoPilot';
import { CrashHighlights, CrashManagement, CrashOnboarding, CrashOperationStatus, CrashPerformance } from '@/components/crash/CrashPanels';
import type { CrashOpRow } from '@/lib/crashOps';
import { CrashHistoryView, demoGroups, realGroups, type RealRow } from '@/components/crash/CrashHistoryView';
import { REAL_STATUS_LABELS } from '@/components/crash/CrashReal';
import { CrashMasaniello } from '@/components/crash/CrashMasaniello';
import { CrashPlanPicker } from '@/components/crash/CrashPlanPicker';

type Vela = { id: string; game: string; round_id: string; crash: number; created_at: string };
type Op = { id: string; strategy_id: string | null; strategy_name: string | null; game: string; crash: number; slot: number; auto_cash_out: number; stake: number; gale_step: number; result: 'win' | 'loss'; profit: number; created_at: string };
type DbRange = { id: string; label: string; min_value: number | null; max_value: number | null };

const db = supabase as unknown as { from: (t: string) => any; channel: typeof supabase.channel; removeChannel: typeof supabase.removeChannel };
const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const x = (v: number) => `${Number(v).toFixed(2)}x`;

export default function CrashModule() {
  const { toast } = useToast();
  const [game, setGame] = useState<CrashGame>('lucky_jet');
  const [velasAll, setVelasAll] = useState<Record<string, Vela[]>>({});
  const [strats, setStrats] = useState<CrashStrat[]>([]);
  const [allStrats, setAllStrats] = useState<CrashStrat[]>([]);
  const [viewMode, setViewMode] = useState<'demo' | 'real'>('demo');
  const real = useCrashReal();
  const [ops, setOps] = useState<Op[]>([]);
  const [custom, setCustom] = useState<CrashRange[]>([]);
  const [ap, setAp] = useState<AutoPilot | null>(null);
  const [editing, setEditing] = useState<CrashStrat | null>(null);
  const [tab, setTab] = useState('op');
  const { live, status } = useCrashLive();
  const [wallet, setWallet] = useState<Wallet>(null);
  const [editBank, setEditBank] = useState(false);
  const [bankInput, setBankInput] = useState('');
  const ranges = useMemo(() => [...FIXED_CRASH_RANGES, ...custom], [custom]);
  const velas = velasAll[game] ?? [];

  const load = useCallback(async () => {
    // Admins can read other clients' rows via RLS, so always scope to the signed-in user.
    const uid = (await supabase.auth.getUser()).data.user?.id ?? '';
    const [vs, s, o, r, a] = await Promise.all([
      Promise.all(CRASH_GAMES.map((g) => db.from('crash_resultados').select('id,game,round_id,crash,created_at').eq('game', g).order('created_at', { ascending: false }).limit(50))),
      db.from('iautobet_crash_strategies').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      db.from('iautobet_crash_demo_operations').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(200),
      db.from('iautobet_crash_ranges').select('*').eq('user_id', uid).order('created_at'),
      db.from('iautobet_crash_autopilot').select('*').eq('user_id', uid).maybeSingle(),
    ]);
    const w = await db.from('iautobet_crash_wallets').select('start_balance,started_at,demo_enabled,main_stake,limits_in_percent').eq('user_id', uid).maybeSingle();
    setWallet((w.data ?? null) as Wallet);
    setVelasAll(Object.fromEntries(CRASH_GAMES.map((g, i) => [g, (((vs[i] as any).data ?? []) as Vela[]).reverse()])));
    setAllStrats((s.data ?? []) as CrashStrat[]);
    setStrats(((s.data ?? []) as Array<CrashStrat & { mode?: string }>).filter((x) => x.mode !== 'real'));
    setOps((o.data ?? []) as Op[]);
    setCustom(((r.data ?? []) as DbRange[]).map((d) => ({ id: d.id, label: d.label, min: d.min_value, max: d.max_value })));
    setAp((a.data ?? null) as AutoPilot | null);
  }, []);

  useEffect(() => {
    load();
    const ch = db.channel(`crash-module-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'crash_resultados' }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'iautobet_crash_demo_operations' }, load)
      .subscribe();
    // Fallback: if the realtime channel drops, keep the candles/history fresh anyway.
    const poll = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 8000);
    const onVis = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { db.removeChannel(ch); clearInterval(poll); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);

  const fail = (m: string) => toast({ title: m, variant: 'destructive' });
  const uid = async () => (await supabase.auth.getUser()).data.user?.id ?? null;
  const save = async (row: CrashStratInput, id?: string, origin: 'manual' | 'suggested' = 'manual') => {
    const u = await uid();
    if (!u) { fail('Entre na sua conta para salvar.'); return false; }
    const { error } = id ? await db.from('iautobet_crash_strategies').update(row).eq('id', id)
      : await db.from('iautobet_crash_strategies').insert({ ...row, user_id: u, origin });
    if (error) { fail(friendly(error.message)); return false; }
    toast({ title: id ? 'Estratégia atualizada.' : 'Estratégia salva. Ative no card para operar no Demo.' });
    if (id) setEditing(null);
    load(); return true;
  };
  const friendly = (m: string) => (/já está ativa|one_active_sig|duplicate key/i.test(m) ? 'Essa estratégia já está ativa.' : m);
  const toggle = async (s: CrashStrat) => { const { error } = await db.from('iautobet_crash_strategies').update({ active: !s.active }).eq('id', s.id); if (error) fail(friendly(error.message)); await load(); };
  const remove = async (s: CrashStrat) => { const { error } = await db.from('iautobet_crash_strategies').delete().eq('id', s.id); if (error) fail(error.message); if (editing?.id === s.id) setEditing(null); load(); };
  const saveAp = async (patch: Partial<AutoPilot>) => {
    const u = await uid();
    if (!u) { fail('Entre na sua conta.'); return false; }
    const { error } = ap ? await db.from('iautobet_crash_autopilot').update(patch).eq('user_id', u)
      : await db.from('iautobet_crash_autopilot').insert({ ...patch, user_id: u });
    if (error) { fail(error.message); return false; }
    load(); return true;
  };

  const saveWalletPatch = async (patch: Record<string, unknown>) => {
    const u = await uid(); if (!u) { fail('Entre na sua conta.'); return false; }
    const { error } = await db.from('iautobet_crash_wallets').upsert({ user_id: u, start_balance: Number(wallet?.start_balance ?? 1000), ...patch });
    if (error) { fail(error.message); return false; }
    load(); return true;
  };
  const saveStratPatch = async (id: string, patch: Record<string, unknown>) => {
    const { error } = await db.from('iautobet_crash_strategies').update(patch).eq('id', id);
    if (error) { fail(friendly(error.message)); return false; }
    load(); return true;
  };
  const saveBank = async () => {
    const v = Number(bankInput.replace(',', '.'));
    if (!Number.isFinite(v) || v < 0) return fail('Informe um saldo válido.');
    const u = await uid(); if (!u) return fail('Entre na sua conta.');
    const { error } = await db.from('iautobet_crash_wallets').upsert({ user_id: u, start_balance: v });
    if (error) return fail(error.message);
    setEditBank(false); load();
  };
  const demoOn = wallet?.demo_enabled ?? true;
  const [switching, setSwitching] = useState(false);
  const toggleDemo = async () => {
    const u = await uid(); if (!u) return fail('Entre na sua conta.');
    setSwitching(true);
    const { error } = await db.from('iautobet_crash_wallets').upsert({ user_id: u, start_balance: Number(wallet?.start_balance ?? 1000), demo_enabled: !demoOn });
    setSwitching(false);
    if (error) return fail(error.message);
    toast({ title: demoOn ? 'Sistema desligado. Gales em andamento terminam; nenhuma entrada nova.' : 'Sistema ligado no Demo.' });
    load();
  };
  const [userId, setUserId] = useState('');
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? '')); }, []);
  const anyActive = strats.some((x) => x.active);
  const anyArmed = strats.some((x) => x.active && Object.keys(x.pending ?? {}).length > 0);
  const headline = !demoOn ? { text: 'Sistema desligado', tone: 'text-muted-foreground' }
    : anyArmed ? { text: 'Operação ativa', tone: 'text-success' }
    : anyActive || ap?.enabled ? { text: 'Analisando estratégias', tone: 'text-crash-mid' } : { text: 'Aguardando estratégia', tone: 'text-muted-foreground' };
  const goTab = (t: string) => { setTab(t); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const startedAt = wallet?.started_at ?? '1970-01-01';
  const sessionOps = ops.filter((o) => o.created_at >= startedAt) as OpRow[];
  const bank = Number(wallet?.start_balance ?? 1000) + sessionOps.reduce((a, o) => a + Number(o.profit), 0);
  const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const realOpen = real.ops.some((o) => ['claimed', 'sending', 'sent', 'queued', 'uncertain'].includes(o.status));
  const top = viewMode === 'demo' ? headline
    : !real.settings?.enabled ? { text: 'Desligado', tone: 'text-muted-foreground' }
    : realOpen ? { text: 'Operação ativa', tone: 'text-success' } : { text: 'Aguardando estratégia', tone: 'text-muted-foreground' };
  const freshFeed = Object.values(velasAll).some((vs) => { const l = vs[vs.length - 1]; return !!l && Date.now() - new Date(l.created_at).getTime() < 3 * 60_000; });
  const conn = status === 'live' || freshFeed ? { text: 'Conectado', dot: 'bg-success' } : status === 'connecting' ? { text: 'Conectando', dot: 'bg-warning' } : { text: 'Desconectado', dot: 'bg-destructive' };
  const picker = <div className="w-full sm:w-auto [&>*]:w-full sm:[&>*]:w-auto"><CrashGameSelect game={game} onChange={setGame} /></div>;
  const section = tab as CrashSection;
  const real1win = real.preview;
  const card = 'rounded-2xl border border-border bg-card/80 p-4';

  const demoContent = () => {
    if (section === 'gestao' && viewMode === 'real') {
      const rs = real.settings;
      const rStake = Number(rs?.main_stake ?? 1), rMax = Number(rs?.max_gales ?? 1);
      return <CrashManagement key="real" bank={Number(real.preview?.balance ?? 0)} wallet={{ start_balance: 0, started_at: '', main_stake: rStake, limits_in_percent: false }}
        limits={{ stop_win: rs?.stop_win ?? null, stop_loss: rs?.stop_loss ?? null, max_gales: rMax, max_strategies: ap?.max_strategies, target_cashout: (ap as any)?.target_cashout ?? null, gale_multiplier: Number(rs?.gale_multiplier ?? 2), cycle_count: (rs as any)?.cycle_count ?? 0, cycle_multiplier: Number((rs as any)?.cycle_multiplier ?? 2), cycle_scope: (rs as any)?.cycle_scope }}
        strats={strats.filter((s) => s.active).map((s) => ({ ...s, stake: rStake, gales: Math.min(Number(s.gales ?? 0), rMax), gale_multiplier: Number(rs?.gale_multiplier ?? 2) }))}
        onSaveWallet={async () => true} onSaveLimits={async (p) => saveAp({ target_cashout: p.target_cashout ?? null } as never)} onSaveStrategy={async () => true}
        real={{ locked: !!rs?.enabled, refresh: <CrashRealRefresh real={real} />, onSave: async (p) => {
          const { error } = await (supabase as any).rpc('save_iautobet_crash_real_settings', { p: { ...p, stop_win: p.stop_win == null ? '' : String(p.stop_win), stop_loss: p.stop_loss == null ? '' : String(p.stop_loss) } });
          if (error) { fail(error.message); return false; } real.reload(); return true; } }} />;
    }
    if (section === 'gestao') return <CrashManagement key="demo" bank={bank} wallet={wallet} limits={ap ? { stop_win: ap.stop_win, stop_loss: ap.stop_loss, max_gales: ap.max_gales, max_strategies: ap.max_strategies, target_cashout: (ap as any).target_cashout ?? null, gale_multiplier: Number((ap as any).gale_multiplier ?? 2), cycle_count: (ap as any).cycle_count ?? 0, cycle_multiplier: Number((ap as any).cycle_multiplier ?? 2), cycle_scope: (ap as any).cycle_scope } : null} strats={strats}
      onSaveWallet={saveWalletPatch} onSaveLimits={(p) => saveAp(p)} onSaveStrategy={saveStratPatch} />;
    if (section === 'strat') return <div className="space-y-5">
      <CrashHighlights strats={strats} ops={ops as unknown as CrashOpRow[]} apOn={!!ap?.enabled} onToggleAp={(v) => saveAp({ enabled: v })} filters={<CrashAutoFilters ap={ap} onSave={saveAp} />} />
      <CrashGeneratorStatus strats={strats} apOn={!!ap?.enabled} apGames={ap?.games ?? []} />
      <CrashStrategyForm key={editing?.id ?? 'new'} initial={editing} defaultGame={game} shortcuts={ranges}
        velasByGame={(g) => (velasAll[g] ?? []).map((v) => Number(v.crash))} onSave={(r, id) => save(r, id)} onCancel={() => setEditing(null)} onFail={fail} />
      <CrashSuggestions game={game} ranges={ranges} velas={velas.map((v) => Number(v.crash))} onSave={(r) => save(r, undefined, 'suggested')} strats={strats} />
      <CrashStrategyList velasByGame={(g) => (velasAll[g] ?? []).map((v) => Number(v.crash))} strats={viewMode === 'real' ? strats.map((s) => ({ ...s, stake: Number(real.settings?.main_stake ?? s.stake), gales: Math.min(Number(s.gales ?? 0), Number(real.settings?.max_gales ?? 0)), gale_multiplier: Number(real.settings?.gale_multiplier ?? s.gale_multiplier ?? 2) })) : strats} onToggle={toggle} onDelete={remove} onEdit={(s) => { setEditing(strats.find((x) => x.id === s.id) ?? s); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
    </div>;
    if (section === 'hist' && viewMode === 'real') {
      const rg = realGroups(real.ops as unknown as RealRow[], REAL_STATUS_LABELS);
      const cur = Number(real.preview?.balance ?? 0);
      const since = (real.settings as { consent_at?: string } | null)?.consent_at ?? '1970-01-01';
      const settledProfit = (from: string) => real.ops.filter((o) => o.result && o.created_at >= from).reduce((a, o) => a + Number(o.profit ?? 0), 0);
      return <CrashHistoryView groups={rg} strats={strats as never} statusText={real.settings?.enabled ? 'Robô Real ligado' : 'Robô Real desligado'}
        bank={{ start: +(cur - settledProfit(since)).toFixed(2), current: cur, since }} sessionStart={since} sessionLabel="Desde a ativação" startAll={+(cur - settledProfit('1970')).toFixed(2)} />;
    }
    if (section === 'hist') {
      const before = ops.filter((o) => o.created_at < startedAt).reduce((a, o) => a + Number(o.profit), 0);
      return <CrashHistoryView groups={demoGroups(ops as unknown as CrashOpRow[], strats)} strats={strats as never} statusText={headline.text}
        bank={{ start: Number(wallet?.start_balance ?? 1000), current: bank, since: startedAt }} sessionStart={startedAt} sessionLabel="Sessão atual"
        startAll={+(Number(wallet?.start_balance ?? 1000) - before).toFixed(2)}
        onResetBank={async () => { const { error } = await supabase.rpc('reset_iautobet_crash_demo_bank'); if (error) { fail(error.message); return; } toast({ title: 'Banca Demo reiniciada.' }); load(); }} />;
    }
    return <div className="space-y-4">
      {!anyActive && ops.length === 0 && <CrashOnboarding onGo={goTab} />}
      <CrashOperation game={game} live={live[game]} fallbackHistory={velas.map((v) => Number(v.crash)).reverse()} strats={strats} ops={ops}
        sessionOps={sessionOps} wallet={wallet} limits={ap ? { stop_win: ap.stop_win, stop_loss: ap.stop_loss } : null}
        stopWin={!demoOn && ap?.stopped_reason === 'stop_win' ? sessionOps.reduce((a, o) => a + Number(o.profit), 0) : null}
        onResetBank={async () => { const { error } = await supabase.rpc('reset_iautobet_crash_demo_bank'); if (error) { fail(error.message); return; } toast({ title: 'Banca Demo reiniciada.' }); load(); }}
        onEditWallet={() => { setBankInput(String(wallet?.start_balance ?? 1000)); setEditBank(true); }}
        toolbar={<>
          {(anyActive || ops.length > 0) ? <CrashOperationStatus demoOn={demoOn} strats={strats} game={game} apOn={!!ap?.enabled} apGames={ap?.games ?? []} stoppedReason={ap?.stopped_reason} onPower={toggleDemo} onGo={goTab} />
            : <section className={cn(card, 'flex flex-wrap items-center gap-3')}>
              <p className={cn('text-sm font-bold', demoOn ? 'text-success' : 'text-muted-foreground')}>{demoOn ? 'Sistema Demo ligado' : 'Sistema Demo desligado'}</p>
              <Button size="sm" className="ml-auto" disabled={switching} onClick={toggleDemo} variant={demoOn ? 'destructive' : 'default'} aria-pressed={demoOn}>
                <Power className="mr-1 h-4 w-4" />{demoOn ? 'Desligar sistema' : 'Ligar sistema'}</Button></section>}
        </>} />
      <CrashPerformance ops={ops as unknown as CrashOpRow[]} wallet={wallet} />
    </div>;
  };

  const shared = () => {
    if (section === 'masaniello') return <CrashPlanPicker key={viewMode} mode={viewMode} card={card}
      botOn={viewMode === 'real' ? !!real.settings?.enabled : !!demoOn}
      defaultPayout={Number((ap as { target_cashout?: number } | null)?.target_cashout) || 2} />;
    if (section === 'entry') return <section className={cn(card, 'space-y-3')}>
      <div><h2 className="font-display text-lg font-semibold">Condição de entrada</h2>
        <p className="text-xs text-muted-foreground">Vale para as estratégias automáticas no Demo: horário de operação, vela mínima anterior por jogo e pausa após perdas seguidas.</p></div>
      <CrashAutoFilters ap={ap} onSave={saveAp} />
    </section>;
    if (section === 'conn') return <div className="grid gap-4 md:grid-cols-2">
      <section className={cn(card, 'space-y-1')}><h2 className="font-display text-base font-semibold">Resultados ao vivo</h2>
        <p className="flex items-center gap-2 text-sm"><span className={cn('h-2 w-2 rounded-full', conn.dot)} />{conn.text}</p>
        <p className="text-xs text-muted-foreground">Velas e multiplicador em tempo real dos quatro jogos.</p></section>
      <section className={cn(card, 'space-y-1')}><h2 className="font-display text-base font-semibold">Conta 1win</h2>
        <p className="flex items-center gap-2 text-sm"><span className={cn('h-2 w-2 rounded-full', real1win?.block_reason === 'conta_1win' ? 'bg-warning' : real1win ? 'bg-success' : 'bg-muted-foreground')} />
          {real1win?.block_reason === 'conta_1win' ? 'Não conectada' : real1win ? 'Conectada' : 'Verificando…'}</p>
        <p className="text-xs text-muted-foreground">Saldo: {real1win?.balance != null ? money(Number(real1win.balance)) : '—'}{real1win?.balance_at ? ` · atualizado ${new Date(real1win.balance_at).toLocaleString('pt-BR')}` : ''}</p>
        <p className="text-xs text-muted-foreground">A conexão com a 1win é feita na Roleta e vale também para o AutoCrash.</p></section>
    </div>;
    if (section === 'tut') return <section className={cn(card, 'space-y-3')}>
      <h2 className="font-display text-lg font-semibold">Como usar o AutoCrash</h2>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
        <li><b className="text-foreground">Gestão:</b> defina a ficha, os gales, o multiplicador e os limites de Stop Win e Stop Loss.</li>
        <li><b className="text-foreground">Estratégias:</b> crie um padrão de velas, salve uma sugestão ou ligue as estratégias automáticas.</li>
        <li><b className="text-foreground">Operação:</b> ligue o sistema e acompanhe as velas, a banca e cada entrada.</li>
        <li><b className="text-foreground">Real:</b> as mesmas estratégias valem no Demo e no Real; ajuste a Gestão Real e ligue o sistema Real confirmando o aviso.</li>
        <li><b className="text-foreground">Histórico:</b> confira cada entrada, gale e resultado.</li>
      </ol>
    </section>;
    return null;
  };

  return <CrashShell extraNav={isBaccaratEnabled() ? [{ key: 'baccarat', label: 'AutoBaccarat', icon: Spade, to: '/autoroleta/baccarat' }] : []} userId={userId} mode={viewMode} onModeChange={setViewMode} section={section} onSectionChange={(s) => setTab(s)}
    status={top} conn={conn}
    balanceLabel={viewMode === 'real' ? 'Saldo 1win' : 'Banca Demo'}
    balance={viewMode === 'real' ? (real1win?.balance != null ? money(Number(real1win.balance)) : '—') : money(bank)}
    balanceExtra={viewMode === 'real' ? <CrashRealRefresh real={real} /> : undefined}
    headerExtra={<div className="hidden sm:block">{picker}</div>}>
    <div className="space-y-4">
      {['op', 'strat', 'hist'].includes(section) && <div className="sm:hidden">{picker}</div>}
      {shared() ?? (viewMode === 'real' && section !== 'strat' && section !== 'gestao' && section !== 'hist' ? <CrashRealSection section={section} real={real} strats={allStrats as any} onChanged={load} game={game} live={live[game]} fallbackHistory={velas.map((v) => Number(v.crash)).reverse()} onGo={goTab} apOn={!!ap?.enabled} apGames={ap?.games ?? []} /> : demoContent())}
    </div>
    <Dialog open={editBank} onOpenChange={setEditBank}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Editar saldo Demo</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">Salvar começa uma nova sessão com esse saldo. O histórico continua salvo.</p>
        <Input inputMode="decimal" value={bankInput} onChange={(e) => setBankInput(e.target.value)} />
        <Button onClick={saveBank}>Salvar saldo</Button>
      </DialogContent>
    </Dialog>
  </CrashShell>;
}
