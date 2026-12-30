import { planStatusLabel } from '@/lib/planOutcome';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { INFEASIBLE_MESSAGE, RECALC_NOTICE, globalReferencePayout, resolveStrategyPayout, simulate, targetBank, targetWins, validateConfig, type MasanielloConfig } from '@/lib/masaniello';
import { MasanielloWizard } from './MasanielloWizard';
import { MasanielloHistory } from './MasanielloHistory';
import { formatBRL } from '@/lib/automatoFormat';

type Plan = { payout_override?: number | null; initial_bank: number; current_bank: number; total_operations: number; operations_remaining: number; target_wins: number; wins: number; losses: number; next_stake: number | null; status: string; payout: number; min_applied: boolean; reason: string | null };
const brl = (v: number | null | undefined) => (v == null ? '—' : formatBRL(Number(v)));
const STATUS: Record<string, string> = { active: 'Ativo', completed: 'Concluído', failed: 'Meta perdida', infeasible: 'Inviável', paused: 'Pausado' };

export function MasanielloCard({ userId, mode, strategies, strategyId: fixedId, global = false }: { userId: string; mode: 'demo' | 'real'; strategies: { id: string; name: string; betItems?: unknown[] }[]; strategyId?: string; global?: boolean }) {
  const [sid, setSid] = useState(fixedId ?? '');
  const [allItems, setAllItems] = useState<Record<string, unknown[]>>({});
  const [globalStakes, setGlobalStakes] = useState<Record<string, number | null>>({});
  const [payoutInput, setPayoutInput] = useState('');
  const [items, setItems] = useState<unknown[] | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [confirm, setConfirm] = useState<null | 'restart' | 'end'>(null);
  const [form, setForm] = useState({ bank: 100, ops: 20, mode: 'count' as 'count' | 'percent', target: 12, min: 0.5, max: '' });

  useEffect(() => { if (fixedId) setSid(fixedId); else if (!sid && strategies[0]) setSid(strategies[0].id); }, [fixedId, sid, strategies]);

  const ids = strategies.map((x) => x.id).join(',');
  const load = useCallback(async () => {
    if (global) {
      const list = ids ? ids.split(',') : [];
      const [{ data: ss }, { data: gp }] = await Promise.all([
        list.length ? supabase.from('iautobet_strategies').select('id, bet_items').in('id', list) : Promise.resolve({ data: [] as { id: string; bet_items: unknown }[] }),
        supabase.from('iautobet_masaniello_global_plans').select('*').eq('user_id', userId).eq('mode', mode).maybeSingle(),
      ]);
      setAllItems(Object.fromEntries((ss ?? []).map((r) => [r.id, Array.isArray(r.bet_items) ? r.bet_items as unknown[] : []])));
      setPlan(gp ? { ...(gp as unknown as Plan), next_stake: null } : null);
      if (gp) {
        const out: Record<string, number | null> = {};
        await Promise.all(list.map(async (id) => { const { data } = await supabase.rpc('iautobet_masaniello_global_stake_for', { p_user_id: userId, p_mode: mode, p_strategy_id: id }); out[id] = (data as { stake: number | null } | null)?.stake ?? null; }));
        setGlobalStakes(out);
      }
      return;
    }
    if (!sid) return;
    const [{ data: s }, { data: p }] = await Promise.all([
      supabase.from('iautobet_strategies').select('bet_items').eq('id', sid).eq('user_id', userId).maybeSingle(),
      supabase.from('iautobet_masaniello_plans').select('*').eq('strategy_id', sid).maybeSingle(),
    ]);
    setItems(Array.isArray(s?.bet_items) ? (s!.bet_items as unknown[]) : []);
    setPlan((p as unknown as Plan) ?? null);
  }, [sid, userId, global, ids, mode]);
  useEffect(() => { void load(); }, [load]);

  const perStrategy = useMemo(() => strategies.map((x) => ({ ...x, payout: resolveStrategyPayout({ bet_items: (x.betItems ?? allItems[x.id] ?? []) as never })?.gross ?? null })), [strategies, allItems]);
  const autoPayout = useMemo(() => global ? globalReferencePayout(perStrategy.map((x) => x.payout)) : resolveStrategyPayout({ bet_items: (strategies.find((x) => x.id === sid)?.betItems ?? items ?? []) as never })?.gross ?? null, [global, perStrategy, items, strategies, sid]);
  const override = payoutInput === '' ? null : Number(payoutInput.replace(',', '.'));
  const payoutUsed = override ?? plan?.payout_override ?? autoPayout;
  const config: MasanielloConfig = { initial_bank: form.bank, total_operations: form.ops, target_mode: form.mode, target_value: form.target, payout: payoutUsed ?? 0, min_stake: form.min, max_stake: form.max === '' ? null : Number(form.max) };
  const errors = validateConfig(config);
  const K = targetWins(form.ops, form.mode, form.target);
  const n = Math.min(5, form.ops);
  const simWin = errors.length ? [] : simulate(config, Array(Math.min(n, K)).fill(true));
  const simLoss = errors.length ? [] : simulate(config, Array(n).fill(false));

  const start = async () => {
    setBusy(true);
    const common = { p_initial_bank: form.bank, p_total_operations: form.ops, p_target_mode: form.mode, p_target_value: form.target, p_min_stake: form.min, p_max_stake: config.max_stake ?? undefined, p_payout_override: override ?? undefined };
    const { error } = global ? await supabase.rpc('iautobet_masaniello_global_start', { p_mode: mode, ...common }) : await supabase.rpc('iautobet_masaniello_start', { p_strategy_id: sid, ...common });
    setBusy(false);
    if (error) toast.error('Não foi possível criar o plano.'); else { toast.success('Plano Masaniello criado.'); void load(); }
  };
  const control = async (action: 'pause' | 'resume' | 'restart' | 'end') => {
    setBusy(true);
    const { error } = global ? await supabase.rpc('iautobet_masaniello_global_control', { p_mode: mode, p_action: action }) : await supabase.rpc('iautobet_masaniello_control', { p_strategy_id: sid, p_action: action });
    setBusy(false); setConfirm(null);
    if (error) toast.error('Não foi possível atualizar o plano.'); else void load();
  };

  const field = (label: string, el: React.ReactNode) => <div><Label className="text-xs">{label}</Label><div className="mt-1">{el}</div></div>;
  const num = (k: 'bank' | 'ops' | 'target' | 'min', step = 1) => <Input type="number" step={step} min={0} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: Number(e.target.value) }))} />;

  return <div className="space-y-4 rounded-xl bg-surface-muted/40 p-4">
    {!fixedId && !global && <Select value={sid} onValueChange={setSid}><SelectTrigger className="sm:w-72"><SelectValue placeholder="Estratégia" /></SelectTrigger><SelectContent>{strategies.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>}
    {global && <div className="flex justify-end"><Button size="sm" onClick={() => setWizard(true)}>{plan ? 'Nova série pelo assistente' : 'Abrir assistente'}</Button></div>}
    {global && wizard && <MasanielloWizard open={wizard} onClose={() => setWizard(false)} mode={mode} strategies={perStrategy} onCreated={() => void load()} />}
    {global && <p className="text-xs text-muted-foreground">Plano Global: um único plano para todas as estratégias que usam a gestão global neste modo. Cada entrada é calculada com o payout da estratégia que vai entrar; as próximas usam o payout de referência.</p>}
    <p className="text-xs text-muted-foreground">{global ? '' : 'Cada estratégia tem seu próprio plano. '} O Masaniello define só o valor da entrada de cada operação; gales e ciclos seguem a gestão e o resultado só conta quando a operação termina em GREEN ou LOSS.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="text-sm"><p className="text-xs text-muted-foreground">{global ? 'Payout de referência identificado' : 'Payout identificado na estratégia'}</p><p className="font-semibold">{autoPayout ? `${String(autoPayout).replace('.', ',')}x bruto` : 'Não identificado'}</p><p className="text-xs text-muted-foreground">Pior acerto possível; multiplicadores promocionais não contam.</p></div>
      {!plan ? <div><Label className="text-xs">Payout manual (opcional, bruto)</Label><Input className="mt-1" inputMode="decimal" placeholder={autoPayout ? `Automático: ${autoPayout}x` : 'Ex.: 2 ou 3'} value={payoutInput} onChange={(e) => setPayoutInput(e.target.value)} /><p className="mt-1 text-xs text-muted-foreground">Preenchido, substitui o automático{global ? ' como referência e para estratégias sem payout identificado' : ''}.</p></div>
        : <div className="text-sm"><p className="text-xs text-muted-foreground">Payout em uso</p><p className="font-semibold">{payoutUsed ? `${String(payoutUsed).replace('.', ',')}x${plan.payout_override ? ' (manual)' : ' (automático)'}` : '—'}</p></div>}
    </div>
    {global && <div className="space-y-1 text-xs">{perStrategy.map((x) => <p key={x.id} className="flex justify-between gap-2"><span className="truncate">{x.name}</span><span>{x.payout ? `${String(x.payout).replace('.', ',')}x` : 'payout não identificado'}{plan && ` · próxima ${brl(globalStakes[x.id])}`}</span></p>)}</div>}
    {plan ? <>
      <div className="grid gap-3 text-sm sm:grid-cols-4">
        {[['Banca inicial', brl(plan.initial_bank)], ['Banca atual', brl(plan.current_bank)], ['Operações', `${plan.total_operations - plan.operations_remaining} / ${plan.total_operations}`], ['Wins / meta', `${plan.wins} / ${plan.target_wins}`], ['Losses', String(plan.losses)], ...(global ? [] : [['Próxima stake', brl(plan.next_stake)]]), ['Status', planStatusLabel(plan)]].map(([l, v]) => <div key={l}><p className="text-xs text-muted-foreground">{l}</p><p className="font-semibold">{v}</p></div>)}
      </div>
      <Progress value={(plan.wins / Math.max(1, plan.target_wins)) * 100} />
      {plan.status === 'infeasible' && <p className="text-sm text-destructive">{INFEASIBLE_MESSAGE}</p>}
      {plan.min_applied && plan.status === 'active' && <p className="text-xs text-warning">O cálculo deu menos que a stake mínima; foi usada a stake mínima.</p>}
      <div className="flex flex-wrap gap-2">
        {plan.status === 'active' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void control('pause')}>Pausar</Button>}
        {plan.status === 'paused' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void control('resume')}>Retomar</Button>}
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirm('restart')}>Reiniciar plano</Button>
        <Button size="sm" variant="destructive" disabled={busy} onClick={() => setConfirm('end')}>Encerrar plano</Button>
      </div>
    </> : <>
      <div className="grid gap-3 sm:grid-cols-3">
        {field('Banca do Masaniello (R$)', num('bank', 0.01))}
        {field('Total de operações', num('ops'))}
        {field('Meta de acertos', <div className="flex gap-2">{num('target')}<Select value={form.mode} onValueChange={(v) => setForm((f) => ({ ...f, mode: v as 'count' | 'percent' }))}><SelectTrigger className="w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="count">wins</SelectItem><SelectItem value="percent">%</SelectItem></SelectContent></Select></div>)}
        {field('Stake mínima (R$)', num('min', 0.01))}
        {field('Stake máxima (opcional)', <Input type="number" step={0.01} min={0} value={form.max} onChange={(e) => setForm((f) => ({ ...f, max: e.target.value }))} />)}
        <div className="text-sm"><p className="text-xs text-muted-foreground">Meta</p><p className="font-semibold">{K} wins em {form.ops}</p><p className="text-xs text-muted-foreground">Banca se a meta for atingida: {brl(targetBank(config))}</p></div>
      </div>
      {errors.length > 0 ? <ul className="text-xs text-destructive">{errors.map((e) => <li key={e}>{e}</li>)}</ul> : <div className="space-y-2 text-xs">
        <p className="font-medium">Simulação das primeiras entradas</p>
        <p>Se ganhar em sequência: {simWin.map((r) => brl(r.stake)).join(' → ')}</p>
        <p>Se perder em sequência: {simLoss.map((r) => (r.stake == null ? STATUS[r.status] : brl(r.stake))).join(' → ')}</p>
        <p className="text-muted-foreground">{RECALC_NOTICE} Não há garantia de lucro nem de acertos.</p>
      </div>}
      <Button size="sm" disabled={busy || errors.length > 0 || (!global && !sid) || (override != null && !(override > 1))} onClick={() => void start()}>Criar plano</Button>
    </>}
    <MasanielloHistory userId={userId} mode={mode} strategyId={global ? undefined : sid || undefined} refreshKey={plan} />

    <AlertDialog open={confirm != null} onOpenChange={(o) => !o && setConfirm(null)}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{confirm === 'restart' ? 'Reiniciar plano?' : 'Encerrar plano?'}</AlertDialogTitle>
          <AlertDialogDescription>{confirm === 'restart' ? 'Isso apaga wins, losses e a banca atual do plano e começa de novo com a banca inicial.' : 'Isso remove o plano desta estratégia.'}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => confirm && void control(confirm)}>Confirmar</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
