import { planStatusLabel } from '@/lib/planOutcome';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { masanielloStake, targetBank } from '@/lib/masaniello';
import { cn } from '@/lib/utils';

type Plan = {
  enabled: boolean; status: string; initial_bank: number; current_bank: number; total_operations: number; operations_remaining: number;
  target_wins: number; wins_remaining: number; wins: number; losses: number; payout: number; min_stake: number; max_stake: number | null;
  gale_count: number; gale_mult: number; reason: string | null;
};
const db = supabase as unknown as { from: (t: string) => any; rpc: (f: string, a: Record<string, unknown>) => Promise<{ error: { message: string } | null }> };
const brl = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = (s: string) => Number(String(s).replace(',', '.'));
const STATUS: Record<string, string> = { active: 'Ativo', paused: 'Pausado', completed: 'Meta batida', failed: 'Meta perdida', infeasible: 'Inviável' };

export function CrashMasaniello({ mode, botOn, defaultPayout, card }: { mode: 'demo' | 'real'; botOn: boolean; defaultPayout: number; card: string }) {
  const { toast } = useToast();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ bank: '100', total: '10', wins: '6', payout: String(defaultPayout || 2), min: '1', max: '', gales: '0', mult: '2' });

  const load = useCallback(async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id ?? '';
    const { data } = await db.from('iautobet_crash_masaniello').select('*').eq('user_id', uid).eq('mode', mode).maybeSingle();
    setPlan((data ?? null) as Plan | null);
    if (data) setF({ bank: String(data.initial_bank), total: String(data.total_operations), wins: String(data.target_wins), payout: String(data.payout),
      min: String(data.min_stake), max: data.max_stake == null ? '' : String(data.max_stake), gales: String(data.gale_count), mult: String(data.gale_mult) });
  }, [mode]);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: string, args: Record<string, unknown>, ok: string) => {
    setBusy(true);
    const { error } = await db.rpc(fn, args);
    setBusy(false);
    if (error) { toast({ title: error.message, variant: 'destructive' }); return; }
    toast({ title: ok }); void load();
  };
  const save = () => run('save_iautobet_crash_masaniello_v2', {
    p_mode: mode, p_bank: num(f.bank), p_total: Math.round(num(f.total)), p_target_wins: Math.round(num(f.wins)), p_payout: num(f.payout),
    p_min: num(f.min), p_max: f.max.trim() ? num(f.max) : null, p_gales: Math.round(num(f.gales)), p_mult: num(f.mult),
  }, 'Masaniello ativado.');
  const control = (a: string, ok: string) => run('control_iautobet_crash_masaniello', { p_mode: mode, p_action: a }, ok);

  const preview = targetBank({ initial_bank: num(f.bank), total_operations: Math.round(num(f.total)), target_mode: 'count', target_value: Math.round(num(f.wins)), payout: num(f.payout), min_stake: num(f.min) });
  const on = !!plan?.enabled && (plan as { method?: string }).method !== 'gerenci';
  const next = on && plan ? masanielloStake(Number(plan.current_bank), plan.operations_remaining, plan.wins_remaining, Number(plan.payout), null, Number(plan.min_stake), plan.max_stake == null ? null : Number(plan.max_stake)) : null;
  const field = (k: keyof typeof f, label: string, hint?: string) => <div className="space-y-1">
    <Label className="text-xs">{label}</Label>
    <Input inputMode="decimal" value={f[k]} disabled={botOn || busy} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={hint} />
  </div>;

  return <div className="space-y-4">
    <section className={cn(card, 'space-y-2')}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-lg font-semibold">Masaniello {mode === 'real' ? 'Real' : 'Demo'}</h2>
        <span className={cn('rounded px-2 py-0.5 text-xs font-bold', on ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground')}>{on ? planStatusLabel(plan!) : 'Desligado'}</span>
      </div>
      {on && <p className="rounded-md border border-warning/40 bg-warning/10 p-2 text-xs text-warning">Gerenciamento Masaniello ativo — sobrepõe a ficha, os gales e o multiplicador da Gestão {mode === 'real' ? 'Real' : 'Demo'}.</p>}
      <p className="text-xs text-muted-foreground">O valor de cada entrada é calculado pelo servidor conforme a banca do plano e os acertos que faltam. Cada operação (entrada + gales) conta uma vez. Com o Masaniello, só uma operação roda por vez.</p>
      {on && plan && <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <p><span className="block text-xs text-muted-foreground">Banca do plano</span>{brl(plan.current_bank)}</p>
        <p><span className="block text-xs text-muted-foreground">Operações</span>{plan.total_operations - plan.operations_remaining}/{plan.total_operations}</p>
        <p><span className="block text-xs text-muted-foreground">Acertos</span>{plan.wins}/{plan.target_wins} · {plan.losses} perdas</p>
        <p><span className="block text-xs text-muted-foreground">Próxima entrada</span>{plan.status === 'active' && next?.stake != null ? brl(next.stake) : '—'}</p>
      </div>}
      {on && plan?.reason && <p className="text-xs text-destructive">{plan.reason}</p>}
      {on && <div className="flex flex-wrap gap-2">
        {plan!.status === 'active' && <Button size="sm" variant="outline" disabled={busy} onClick={() => control('pause', 'Masaniello pausado.')}>Pausar</Button>}
        {plan!.status === 'paused' && <Button size="sm" variant="outline" disabled={busy} onClick={() => control('resume', 'Masaniello retomado.')}>Retomar</Button>}
        <Button size="sm" variant="outline" disabled={busy || botOn} onClick={() => control('restart', 'Masaniello reiniciado.')}>Reiniciar plano</Button>
        <Button size="sm" variant="destructive" disabled={busy} onClick={() => { if (confirm('Desligar o Masaniello também desliga o sistema deste modo. Continuar?')) void control('disable', 'Masaniello desativado. O sistema foi desligado por segurança — confira sua Gestão antes de ligar novamente.'); }}>Desativar</Button>
      </div>}
    </section>
    <section className={cn(card, 'space-y-3')}>
      <h3 className="font-display text-base font-semibold">Configuração</h3>
      {botOn && <p className="text-xs text-warning">Desligue o sistema {mode === 'real' ? 'Real' : 'Demo'} para alterar o Masaniello.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {field('bank', 'Banca do Masaniello (R$)')}
        {field('total', 'Total de operações')}
        {field('wins', 'Meta de acertos')}
        {field('payout', 'Payout (alvo de saída x)')}
        {field('min', 'Stake mínima (R$)')}
        {field('max', 'Stake máxima (R$)', 'Sem limite')}
        {field('gales', 'Gales')}
        {field('mult', 'Multiplicador do gale')}
      </div>
      {(() => {
        const bank = num(f.bank); const profit = preview != null && bank > 0 ? preview - bank : null;
        const first = preview != null ? masanielloStake(bank, Math.round(num(f.total)), Math.round(num(f.wins)), num(f.payout), null, num(f.min), f.max.trim() ? num(f.max) : null) : null;
        return <div className={cn('rounded-xl border-2 p-4', profit != null && profit > 0 ? 'border-success/60 bg-success/10' : 'border-border bg-muted/30')}>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Previsão de lucro com esta configuração</p>
          <p className={cn('mt-1 font-display text-3xl font-black tabular-nums', profit != null && profit > 0 ? 'text-success' : 'text-muted-foreground')}>{profit != null ? `+${brl(profit)}` : '—'}{profit != null && bank > 0 && <span className="ml-2 text-base font-bold">(+{((profit / bank) * 100).toFixed(1).replace('.', ',')}%)</span>}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <p><span className="block text-muted-foreground">Banca inicial</span><b>{bank > 0 ? brl(bank) : '—'}</b></p>
            <p><span className="block text-muted-foreground">Banca final se bater a meta</span><b className="text-success">{preview != null ? brl(preview) : '—'}</b></p>
            <p><span className="block text-muted-foreground">Primeira entrada</span><b>{first?.stake != null ? brl(first.stake) : '—'}</b></p>
            <p><span className="block text-muted-foreground">Precisa acertar</span><b>{Math.round(num(f.wins)) || 0} de {Math.round(num(f.total)) || 0}</b></p>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">Lucro previsto só se a meta de acertos for batida. Se não for, o risco máximo é a banca do Masaniello ({bank > 0 ? brl(bank) : '—'}). Use o mesmo alvo de saída das estratégias como payout.</p>
        </div>;
      })()}
      <Button disabled={busy || botOn} onClick={save}>{on ? 'Salvar e recomeçar plano' : 'Ativar Masaniello'}</Button>
    </section>
  </div>;
}
