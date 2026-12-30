import { planStatusLabel } from '@/lib/planOutcome';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ChevronDown, ShieldAlert } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { INFEASIBLE_MESSAGE, RECALC_NOTICE, globalReferencePayout, resolveStrategyPayout, simulate, targetBank, targetWins, validateConfig, type MasanielloConfig } from '@/lib/masaniello';
import { MasanielloHistory } from './MasanielloHistory';
import { formatBRL } from '@/lib/automatoFormat';

type Plan = {
  enabled: boolean; payout_override: number | null; initial_bank: number; current_bank: number; total_operations: number; operations_remaining: number;
  target_wins: number; wins: number; losses: number; status: string; min_stake: number; max_stake: number | null;
  gale_count: number; gale_multiplier: number; cycle_count: number; cycle_multiplier: number; stop_win: number | null; stop_loss: number | null;
};
const brl = (v: number | null | undefined) => (v == null ? '—' : formatBRL(Number(v)));
const STATUS: Record<string, string> = { active: 'Ativo', completed: 'Concluído', failed: 'Meta perdida', infeasible: 'Inviável', paused: 'Pausado' };
const OFF_MESSAGE = 'Masaniello desativado. O sistema foi desligado por segurança — confira sua gestão manual antes de ligar novamente.';

export function MasanielloTab({ userId, mode, strategies, onChanged }: { userId: string; mode: 'demo' | 'real'; strategies: { id: string; name: string; betItems?: unknown[]; tableNames?: string[] }[]; onChanged?: () => void }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<null | 'disable' | 'save' | 'restart'>(null);
  const [payoutInput, setPayoutInput] = useState('');
  const [form, setForm] = useState({ bank: 100, ops: 20, mode: 'count' as 'count' | 'percent', target: 12, min: 0.5, max: '', gales: 1, galeMult: 2, cycles: 0, cycleMult: 1, stopWin: '', stopLoss: '' });

  const load = useCallback(async () => {
    const { data } = await supabase.from('iautobet_masaniello_global_plans').select('*').eq('user_id', userId).eq('mode', mode).maybeSingle();
    setPlan((data as unknown as Plan) ?? null);
  }, [userId, mode]);
  useEffect(() => { void load(); setEditing(false); }, [load]);

  const active = Boolean(plan?.enabled) && (plan as { method?: string } | null)?.method !== 'gerenci';
  const perStrategy = useMemo(() => strategies.map((s) => ({ ...s, payout: resolveStrategyPayout({ bet_items: (s.betItems ?? []) as never, table_names: s.tableNames })?.gross ?? null })), [strategies]);
  const autoPayout = globalReferencePayout(perStrategy.map((s) => s.payout));
  const override = payoutInput === '' ? null : Number(payoutInput.replace(',', '.'));
  const payoutUsed = override ?? autoPayout;
  const config: MasanielloConfig = { initial_bank: form.bank, total_operations: form.ops, target_mode: form.mode, target_value: form.target, payout: payoutUsed ?? 0, min_stake: form.min, max_stake: form.max === '' ? null : Number(form.max) };
  const errors = [...validateConfig(config)];
  if (form.gales < 0 || form.gales > 10) errors.push('Gales: de 0 a 10.');
  if (!Number.isInteger(form.cycles) || form.cycles < 0 || form.cycles > 50) errors.push('Ciclos: número inteiro de 0 a 50.');
  if (form.stopWin !== '' && !(Number(form.stopWin) > 0)) errors.push('Lucro pretendido deve ser maior que zero.');
  if (form.stopLoss !== '' && !(Number(form.stopLoss) > 0)) errors.push('Stop loss deve ser maior que zero.');
  if (override != null && !(override > 1)) errors.push('Payout manual deve ser maior que 1.');
  const K = targetWins(form.ops, form.mode, form.target);
  const n = Math.min(5, form.ops);
  const simWin = errors.length ? [] : simulate(config, Array(Math.min(n, K)).fill(true));
  const simLoss = errors.length ? [] : simulate(config, Array(n).fill(false));

  const startEdit = () => {
    if (plan) setForm({ bank: plan.initial_bank, ops: plan.total_operations, mode: 'count', target: plan.target_wins, min: plan.min_stake, max: plan.max_stake == null ? '' : String(plan.max_stake), gales: plan.gale_count, galeMult: plan.gale_multiplier, cycles: plan.cycle_count, cycleMult: plan.cycle_multiplier, stopWin: plan.stop_win == null ? '' : String(plan.stop_win), stopLoss: plan.stop_loss == null ? '' : String(plan.stop_loss) });
    setPayoutInput(plan?.payout_override == null ? '' : String(plan.payout_override));
    setEditing(true);
  };

  const save = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('iautobet_masaniello_configure', {
      p_mode: mode, p_initial_bank: form.bank, p_total_operations: form.ops, p_target_mode: form.mode, p_target_value: form.target,
      p_min_stake: form.min, p_max_stake: form.max === '' ? null : Number(form.max), p_payout_override: override,
      p_gale_count: form.gales, p_gale_multiplier: 1, p_cycle_count: form.cycles, p_cycle_multiplier: 1,
      p_stop_win: form.stopWin === '' ? null : Number(form.stopWin), p_stop_loss: form.stopLoss === '' ? null : Number(form.stopLoss),
    } as never);
    setBusy(false); setConfirm(null);
    if (error) { toast.error('Não foi possível salvar o Masaniello.'); return; }
    toast.success(mode === 'real' ? 'Masaniello ativado. Ligue o sistema e aceite o novo termo para operar no Real.' : 'Masaniello ativado. Ligue o sistema para começar.');
    setEditing(false); void load(); onChanged?.();
  };
  const disable = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('iautobet_masaniello_disable', { p_mode: mode } as never);
    setBusy(false); setConfirm(null);
    if (error) { toast.error('Não foi possível desativar o Masaniello.'); return; }
    toast.warning(OFF_MESSAGE, { duration: 12000 });
    void load(); onChanged?.();
  };
  const control = async (action: 'pause' | 'resume' | 'restart') => {
    setBusy(true);
    const { error } = await supabase.rpc('iautobet_masaniello_global_control', { p_mode: mode, p_action: action });
    setBusy(false); setConfirm(null);
    if (error) toast.error('Não foi possível atualizar o plano.'); else void load();
  };

  const field = (label: string, el: React.ReactNode, hint?: string) => <div><Label className="text-xs">{label}</Label><div className="mt-1">{el}</div>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</div>;
  const num = (k: 'bank' | 'ops' | 'target' | 'min' | 'gales' | 'galeMult' | 'cycles' | 'cycleMult', step = 1) => <Input type="number" step={step} min={0} max={k === 'cycles' ? 50 : undefined} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: Number(e.target.value) }))} />;
  const txt = (k: 'max' | 'stopWin' | 'stopLoss', ph: string) => <Input type="number" step={0.01} min={0} placeholder={ph} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />;

  return <section className="mx-auto max-w-4xl space-y-6">
    <div>
      <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Gerenciamento Masaniello</h1>
      <p className="mt-1 text-sm text-muted-foreground">Gestão completa e avançada, sempre global: um único plano para todas as estratégias.</p>
    </div>

    <div className={`flex gap-3 rounded-xl border p-4 ${active ? 'border-primary/60 bg-primary/10' : 'border-border/60 bg-card/60'}`}>
      <ShieldAlert className={`mt-0.5 h-5 w-5 shrink-0 ${active ? 'text-primary' : 'text-muted-foreground'}`} />
      <div className="text-sm">
        <p className="font-semibold">{active ? 'Gerenciamento Masaniello ativo' : 'Gerenciamento Masaniello desligado'}</p>
        <p className="text-muted-foreground">{active ? 'Sobrepõe todos os outros gerenciamentos configurados (Gestão global, gestão individual das estratégias e Progressão Manual). Valor das entradas, gales, ciclos, stop win e stop loss vêm somente desta tela.' : 'Quando ativado, tem prioridade sobre qualquer outro gerenciamento configurado.'}</p>
      </div>
    </div>

    {active && plan && !editing && <div className="space-y-4 rounded-xl bg-surface-muted/40 p-4">
      <div className="grid gap-3 text-sm sm:grid-cols-4">
        {[['Banca inicial', brl(plan.initial_bank)], ['Banca atual', brl(plan.current_bank)], ['Entradas', `${plan.total_operations - plan.operations_remaining} / ${plan.total_operations}`], ['Wins / meta', `${plan.wins} / ${plan.target_wins}`],
          ['Losses', String(plan.losses)], ['Status', planStatusLabel(plan)], ['Gales', String(plan.gale_count)], ['Ciclos', String(plan.cycle_count)],
          ['Lucro pretendido', brl(plan.stop_win)], ['Stop loss', brl(plan.stop_loss)], ['Payout', plan.payout_override ? `${String(plan.payout_override).replace('.', ',')}x (manual)` : autoPayout ? `${String(autoPayout).replace('.', ',')}x (automático)` : 'não identificado']]
          .map(([l, v]) => <div key={l}><p className="text-xs text-muted-foreground">{l}</p><p className="font-semibold">{v}</p></div>)}
      </div>
      <Progress value={(plan.wins / Math.max(1, plan.target_wins)) * 100} />
      {plan.status === 'infeasible' && <p className="text-sm text-destructive">{INFEASIBLE_MESSAGE}</p>}
      <div className="flex flex-wrap gap-2">
        {plan.status === 'active' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void control('pause')}>Pausar</Button>}
        {plan.status === 'paused' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void control('resume')}>Retomar</Button>}
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirm('restart')}>Reiniciar série</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={startEdit}>Alterar configuração</Button>
        <Button size="sm" variant="destructive" disabled={busy} onClick={() => setConfirm('disable')}>Desativar Masaniello</Button>
      </div>
    </div>}

    {(!active || editing) && <div className="space-y-4 rounded-xl bg-surface-muted/40 p-4">
      <div className="text-sm"><p className="text-xs text-muted-foreground">Payout de referência das estratégias</p><p className="font-semibold">{autoPayout ? `${String(autoPayout).replace('.', ',')}x bruto` : 'Não identificado'}</p><p className="text-xs text-muted-foreground">Só entram as estratégias ativas. Cada entrada usa o payout da estratégia que vai entrar; as próximas usam o menor payout entre elas.</p></div>
      <StrategyList items={perStrategy} />
      <p className="text-sm font-medium">Banca e meta</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {field('Saldo disponível para a operação (R$)', num('bank', 0.01))}
        {field('Total de entradas do plano', num('ops'), 'Cada entrada (inclusive gale e ciclo) conta como uma.')}
        {field('Meta de acertos', <div className="flex gap-2">{num('target')}<Select value={form.mode} onValueChange={(v) => setForm((f) => ({ ...f, mode: v as 'count' | 'percent' }))}><SelectTrigger className="w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="count">wins</SelectItem><SelectItem value="percent">%</SelectItem></SelectContent></Select></div>)}
        {field('Lucro pretendido — stop win (R$)', txt('stopWin', 'Sem limite'), 'O sistema desliga ao atingir esse lucro na sessão.')}
        {field('Stop loss (R$)', txt('stopLoss', 'Sem limite'), 'O sistema desliga ao perder esse valor na sessão.')}
        {field('Payout manual (opcional, bruto)', <Input inputMode="decimal" placeholder={autoPayout ? `Automático: ${autoPayout}x` : 'Ex.: 2 ou 3'} value={payoutInput} onChange={(e) => setPayoutInput(e.target.value)} />)}
      </div>
      <p className="text-sm font-medium">Tentativas e valores</p>
      <p className="text-xs text-muted-foreground">Gales e ciclos definem só quantas tentativas cada sinal tem. O valor de cada entrada — inclusive gales e ciclos — é calculado pelo Masaniello, e cada entrada conta como uma operação do plano.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {field('Quantidade de gales', num('gales'), 'Tentativas extras no mesmo sinal. Ex.: 2 gales = 3 entradas.')}
        {field('Quantidade de ciclos', num('cycles'), 'Novas tentativas depois de um LOSS COMPLETO.')}
        {field('Stake mínima (R$)', num('min', 0.01))}
        {field('Stake máxima (opcional)', txt('max', 'Sem limite'))}
      </div>
      <div className="text-sm"><p className="text-xs text-muted-foreground">Meta</p><p className="font-semibold">{K} wins em {form.ops}</p><p className="text-xs text-muted-foreground">Banca se a meta for atingida: {brl(targetBank(config))}</p></div>
      {errors.length > 0 ? <ul className="text-xs text-destructive">{errors.map((e) => <li key={e}>{e}</li>)}</ul> : <div className="space-y-2 text-xs">
        <p className="font-medium">Simulação das primeiras entradas</p>
        <p>Se ganhar em sequência: {simWin.map((r) => brl(r.stake)).join(' → ')}</p>
        <p>Se perder em sequência: {simLoss.map((r) => (r.stake == null ? STATUS[r.status] : brl(r.stake))).join(' → ')}</p>
        <p className="text-muted-foreground">{RECALC_NOTICE} Não há garantia de lucro nem de acertos.</p>
      </div>}
      <p className="text-xs text-muted-foreground">Ao salvar, o sistema do modo {mode === 'demo' ? 'Demo' : 'Real'} é desligado e uma nova série começa.{mode === 'real' ? ' Para ligar no Real você precisará aceitar o termo com estes valores.' : ''}</p>
      <div className="flex gap-2">
        <Button size="sm" disabled={busy || errors.length > 0} onClick={() => setConfirm('save')}>{active ? 'Salvar e reiniciar série' : 'Ativar Masaniello'}</Button>
        {editing && <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>}
      </div>
    </div>}

    <MasanielloHistory userId={userId} mode={mode} refreshKey={plan} />

    <AlertDialog open={confirm != null} onOpenChange={(o) => !o && setConfirm(null)}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{confirm === 'disable' ? 'Desativar o Masaniello?' : confirm === 'restart' ? 'Reiniciar a série?' : 'Ativar o Masaniello?'}</AlertDialogTitle>
          <AlertDialogDescription>{confirm === 'disable' ? 'O sistema será desligado por segurança. Depois, confira sua gestão manual antes de ligar novamente.' : confirm === 'restart' ? 'Wins, losses e banca atual voltam ao início da série.' : 'O Masaniello passa a ter prioridade sobre todos os outros gerenciamentos deste modo, e o sistema será desligado até você ligá-lo novamente.'}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => { if (confirm === 'disable') void disable(); else if (confirm === 'restart') void control('restart'); else void save(); }}>Confirmar</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}

function StrategyList({ items }: { items: { id: string; name: string; payout: number | null | undefined }[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const fmt = (p: number | null | undefined) => (p ? `${String(p).replace('.', ',')}x` : 'payout não identificado');
  const term = q.trim().toLowerCase().replace(',', '.').replace(/x$/, '');
  const shown = term ? items.filter((s) => s.name.toLowerCase().includes(term) || (s.payout != null && String(s.payout).startsWith(term))) : items;
  return <div className="rounded-md border border-border text-xs">
    <button type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 font-medium" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
      <span>Estratégias no plano ({items.length})</span>
      <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div className="space-y-2 border-t border-border p-3">
      <Input placeholder="Buscar por nome ou payout (ex.: 2x)" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 text-xs" />
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {shown.length === 0 ? <p className="text-muted-foreground">Nenhuma estratégia encontrada.</p> : shown.map((s) => <p key={s.id} className="flex justify-between gap-2"><span className="truncate">{s.name}</span><span>{fmt(s.payout)}</span></p>)}
      </div>
    </div>}
  </div>;
}
