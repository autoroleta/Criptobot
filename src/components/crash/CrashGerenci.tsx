import { planStatusLabel, type PlanLike } from '@/lib/planOutcome';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { gerenciStake, type GerenciProfile, type GerenciRounding, type GerenciState } from '@/lib/gerenci';
import { cn } from '@/lib/utils';

const db = supabase as unknown as { from: (t: string) => any; rpc: (f: string, a: Record<string, unknown>) => Promise<{ error: { message: string } | null }> };
const brl = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = (s: string) => Number(String(s).replace(',', '.'));
const STATUS: Record<string, string> = { active: 'Ativo', paused: 'Pausado', completed: 'Meta batida', failed: 'Stop Loss / entradas esgotadas', infeasible: 'Inviável' };

type Row = Record<string, any>;

export function CrashGerenci({ mode, botOn, defaultPayout, card, variant = 'crash', onChanged }: { mode: 'demo' | 'real'; botOn: boolean; defaultPayout: number; card: string; variant?: 'crash' | 'roleta'; onChanged?: () => void }) {
  const R = variant === 'roleta';
  const TABLE = R ? 'iautobet_masaniello_global_plans' : 'iautobet_crash_masaniello';
  const norm = (d: Row | null) => d && R ? { ...d, payout: d.payout_override ?? defaultPayout, gale_mult: d.gale_multiplier } : d;
  const { toast } = useToast();
  const [plan, setPlan] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ bank: '1000', total: '10', wins: '5', payout: String(defaultPayout || 2), chip: '1', max: '', sw: '100', sl: '200', cap: '2', gales: '0', mult: '2' });
  const [profile, setProfile] = useState<GerenciProfile>('conservador');
  const [rounding, setRounding] = useState<GerenciRounding>('nearest');
  const [o, setO] = useState({ safe: true, primary: true, secondary: true, progressive: false, ai: false });

  const load = useCallback(async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id ?? '';
    const { data: raw } = await db.from(TABLE).select('*').eq('user_id', uid).eq('mode', mode).maybeSingle();
    const data = norm(raw);
    setPlan(data ?? null);
    if (data?.method === 'gerenci') {
      setF({ bank: String(data.initial_bank), total: String(data.total_operations), wins: String(data.target_wins), payout: String(data.payout), chip: String(data.min_stake),
        max: data.max_stake == null ? '' : String(data.max_stake), sw: String(data.stop_win), sl: String(data.stop_loss), cap: String(data.custom_cap_pct ?? 2), gales: String(data.gale_count), mult: String(data.gale_mult) });
      setProfile(data.profile); setRounding(data.rounding);
      setO({ safe: data.safe_mode, primary: data.protect_primary, secondary: data.protect_secondary, progressive: data.progressive, ai: data.ai_mode });
    }
  }, [mode, TABLE]);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: string, args: Record<string, unknown>, ok: string) => {
    setBusy(true); const { error } = await db.rpc(fn, args); setBusy(false);
    if (error) { toast({ title: error.message, variant: 'destructive' }); return; }
    toast({ title: ok }); void load(); onChanged?.();
  };
  const save = () => run(R ? 'save_iautobet_roleta_gerenci' : 'save_iautobet_crash_gerenci', {
    p_mode: mode, p_bank: num(f.bank), p_total: Math.round(num(f.total)), p_target_wins: Math.round(num(f.wins)), p_payout: num(f.payout),
    p_chip: num(f.chip), p_max: f.max.trim() ? num(f.max) : null, p_stop_win: num(f.sw), p_stop_loss: num(f.sl), p_profile: profile,
    p_custom_cap: profile === 'personalizado' ? num(f.cap) : null, p_rounding: rounding, p_safe: o.safe, p_primary: o.primary,
    p_secondary: o.secondary, p_progressive: o.progressive, p_ai: o.ai, p_gales: Math.round(num(f.gales)), p_mult: num(f.mult),
  }, 'Gerenci.App ativado.');
  const control = (a: string, ok: string) => R
    ? (a === 'disable' ? run('iautobet_masaniello_disable', { p_mode: mode }, ok) : run('iautobet_masaniello_global_control', { p_mode: mode, p_action: a }, ok))
    : run('control_iautobet_crash_masaniello', { p_mode: mode, p_action: a }, ok);

  const on = !!plan?.enabled && plan?.method === 'gerenci';
  const toState = (p: Row): GerenciState => ({ initial_bank: +p.initial_bank, current_bank: +p.current_bank, operations_remaining: p.operations_remaining, wins_remaining: p.wins_remaining,
    payout: +p.payout, chip: +p.min_stake, max_stake: p.max_stake == null ? null : +p.max_stake, stop_win: +p.stop_win, stop_loss: +p.stop_loss, profile: p.profile,
    custom_cap_pct: p.custom_cap_pct == null ? null : +p.custom_cap_pct, rounding: p.rounding, safe_mode: p.safe_mode, protect_primary: p.protect_primary,
    protect_secondary: p.protect_secondary, progressive: p.progressive, ai_mode: p.ai_mode, prev_stake: p.prev_stake == null ? null : +p.prev_stake, last_won: p.last_won, win_streak: p.win_streak });
  const next = on ? gerenciStake(toState(plan!)) : null;
  const first = gerenciStake({ initial_bank: num(f.bank), current_bank: num(f.bank), operations_remaining: Math.round(num(f.total)), wins_remaining: Math.round(num(f.wins)),
    payout: num(f.payout), chip: num(f.chip), max_stake: f.max.trim() ? num(f.max) : null, stop_win: num(f.sw), stop_loss: num(f.sl), profile, custom_cap_pct: num(f.cap),
    rounding, safe_mode: o.safe, protect_primary: o.primary, protect_secondary: o.secondary, progressive: o.progressive, ai_mode: o.ai, prev_stake: null, last_won: null, win_streak: 0 });

  const field = (k: keyof typeof f, label: string, hint?: string) => <div className="space-y-1">
    <Label className="text-xs">{label}</Label>
    <Input inputMode="decimal" value={f[k]} disabled={botOn || busy} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={hint} />
  </div>;
  const pick = <T extends string>(val: T, set: (v: T) => void, opts: [T, string][]) => <div className="flex flex-wrap gap-1">
    {opts.map(([v, l]) => <Button key={v} type="button" size="sm" variant={val === v ? 'default' : 'outline'} disabled={botOn || busy} onClick={() => set(v)}>{l}</Button>)}
  </div>;
  const tog = (k: keyof typeof o, label: string, hint: string) => <label className="flex items-start gap-2 rounded-md border border-border p-2">
    <Switch checked={o[k]} disabled={botOn || busy} onCheckedChange={(v) => setO({ ...o, [k]: v })} />
    <span><span className="block text-sm font-semibold">{label}</span><span className="text-[11px] text-muted-foreground">{hint}</span></span>
  </label>;

  return <div className="space-y-4">
    <section className={cn(card, 'space-y-2')}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-lg font-semibold">Gerenci.App {mode === 'real' ? 'Real' : 'Demo'}</h2>
        <span className={cn('rounded px-2 py-0.5 text-xs font-bold', on ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground')}>{on ? planStatusLabel(plan as unknown as PlanLike) : 'Desligado'}</span>
      </div>
      <p className="text-xs text-muted-foreground">Antes de cada entrada, o lucro que falta para o Stop Win é dividido pelas vitórias que faltam. Depois de um loss a entrada sobe aos poucos; depois de um win ela cai. O valor é calculado pelo servidor.</p>
      {on && <p className="rounded-md border border-warning/40 bg-warning/10 p-2 text-xs text-warning">Gerenci.App ativo — sobrepõe a ficha e os gales da Gestão {mode === 'real' ? 'Real' : 'Demo'}.</p>}
      {on && <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <p><span className="block text-xs text-muted-foreground">Resultado</span>{brl(plan!.current_bank - plan!.initial_bank)} de {brl(plan!.stop_win)}</p>
        <p><span className="block text-xs text-muted-foreground">Entradas</span>{plan!.total_operations - plan!.operations_remaining}/{plan!.total_operations}</p>
        <p><span className="block text-xs text-muted-foreground">Vitórias</span>{plan!.wins}/{plan!.target_wins} · {plan!.losses} perdas</p>
        <p><span className="block text-xs text-muted-foreground">Próxima entrada</span>{plan!.status === 'active' && next?.stake != null ? brl(next.stake) : '—'}</p>
      </div>}
      {on && next?.pre_stop_loss && <p className="text-xs font-semibold text-destructive">Atenção: um loss nesta entrada bate o Stop Loss.</p>}
      {on && plan?.reason && <p className="text-xs text-destructive">{plan.reason}</p>}
      {on && <div className="flex flex-wrap gap-2">
        {plan!.status === 'active' && <Button size="sm" variant="outline" disabled={busy} onClick={() => control('pause', 'Pausado.')}>Pausar</Button>}
        {plan!.status === 'paused' && <Button size="sm" variant="outline" disabled={busy} onClick={() => control('resume', 'Retomado.')}>Retomar</Button>}
        <Button size="sm" variant="outline" disabled={busy || botOn} onClick={() => control('restart', 'Plano reiniciado.')}>Reiniciar plano</Button>
        <Button size="sm" variant="destructive" disabled={busy} onClick={() => { if (confirm('Desligar o Gerenci.App também desliga o sistema deste modo. Continuar?')) void control('disable', 'Gerenci.App desativado. O sistema foi desligado por segurança.'); }}>Desativar</Button>
      </div>}
    </section>
    <section className={cn(card, 'space-y-3')}>
      <h3 className="font-display text-base font-semibold">Configuração</h3>
      {botOn && <p className="text-xs text-warning">Desligue o sistema {mode === 'real' ? 'Real' : 'Demo'} para alterar.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {field('bank', 'Banca inicial (R$)')}{field('total', 'Total de entradas')}{field('wins', 'Vitórias desejadas')}{field('payout', R ? 'Payout de reserva (x) — cada estratégia usa o próprio' : 'Payout (alvo de saída x)')}
        {field('sw', 'Stop Win (R$)')}{field('sl', 'Stop Loss (R$)')}{field('chip', 'Ficha mínima (R$)')}{field('max', 'Entrada máxima (R$)', 'Sem limite')}
        {field('gales', 'Gales')}
        {profile === 'personalizado' && field('cap', 'Teto por entrada (% da banca)')}
      </div>
      <div className="space-y-1"><Label className="text-xs">Perfil</Label>
        {pick<GerenciProfile>(profile, setProfile, [['conservador', 'Conservador'], ['moderado', 'Moderado'], ['agressivo', 'Agressivo'], ['personalizado', 'Personalizado']])}</div>
      <div className="space-y-1"><Label className="text-xs">Arredondamento</Label>
        {pick<GerenciRounding>(rounding, setRounding, [['up', 'Para cima'], ['down', 'Para baixo'], ['nearest', 'Mais próximo']])}</div>
      <div className="grid gap-2 sm:grid-cols-2">
        {tog('safe', 'Modo seguro', 'Liga todas as proteções e o teto do perfil.')}
        {tog('primary', 'Proteção primária', 'Sempre sobra banca para fazer todas as entradas.')}
        {tog('secondary', 'Proteção secundária', 'Segura o aumento depois de um loss conforme o Stop Loss restante.')}
        {tog('progressive', 'Aumento progressivo', 'Entrada maior com 2 ou mais wins seguidos.')}
        {tog('ai', 'Modo I.A.', 'Ajusta a entrada pela proporção de vitórias que faltam. Pula as proteções (limite de 25% da banca).')}
      </div>
      {num(f.payout) > 1 && num(f.payout) < 1.6 && !o.safe && !o.primary && <p className="text-xs text-warning">Com alvo baixo as entradas ficam grandes. Recomendamos manter a proteção primária ligada.</p>}
      <div className="rounded-xl border-2 border-success/50 bg-success/10 p-4 text-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Previsão</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <p><span className="block text-muted-foreground">Primeira entrada</span><b>{first.stake != null ? brl(first.stake) : '—'}</b></p>
          <p><span className="block text-muted-foreground">Lucro se bater a meta</span><b className="text-success">{num(f.sw) > 0 ? `+${brl(num(f.sw))}` : '—'}</b></p>
          <p><span className="block text-muted-foreground">Risco máximo</span><b className="text-destructive">{num(f.sl) > 0 ? brl(num(f.sl)) : '—'}</b></p>
          <p><span className="block text-muted-foreground">Precisa acertar</span><b>{Math.round(num(f.wins)) || 0} de {Math.round(num(f.total)) || 0}</b></p>
        </div>
        {first.reason && <p className="mt-2 text-destructive">{first.reason}</p>}
      </div>
      <Button disabled={busy || botOn} onClick={save}>{on ? 'Salvar e recomeçar plano' : 'Ativar Gerenci.App'}</Button>
    </section>
  </div>;
}
