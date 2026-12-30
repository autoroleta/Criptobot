import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { masanielloStake, masanielloTable } from '@/lib/masaniello';
import { formatBRL } from '@/lib/automatoFormat';

type Strat = { id: string; name: string; payout: number | null; active?: boolean };
const brl = (v: number | null | undefined) => v == null ? '—' : formatBRL(v);
const x = (v: number | null) => v == null ? '—' : `${v.toFixed(2).replace('.', ',')}x`;
const STEPS = ['Estratégias', 'Gale e ciclo', 'Banca', 'Operações', 'Acertos', 'Meta', 'Plano'];

/** Stake range (min–max over every reachable state) for each event of the series. */
export function stakeRanges(bank: number, N: number, W: number, q: number, min: number) {
  const B = masanielloTable(N, W, q);
  const base = B[N][W];
  const rows: { event: number; low: number | null; high: number | null }[] = [];
  for (let i = 1; i <= N; i++) {
    const done = i - 1, stakes: number[] = [];
    for (let w = Math.max(0, done - (N - W)); w <= Math.min(done, W - 1); w++) {
      const n = N - done, k = W - w;
      const s = masanielloStake(bank * B[n][k] / base, n, k, q, q, min, null).stake;
      if (s != null) stakes.push(s);
    }
    rows.push({ event: i, low: stakes.length ? Math.min(...stakes) : null, high: stakes.length ? Math.max(...stakes) : null });
  }
  return { rows, finalBank: Math.round((bank / base) * 100) / 100 };
}

export function MasanielloWizard({ open, onClose, mode, strategies, totalBalance, onCreated }: { open: boolean; onClose: () => void; mode: 'demo' | 'real'; strategies: Strat[]; totalBalance?: number | null; onCreated: () => void }) {
  const [step, setStep] = useState(0);
  const [sel, setSel] = useState<string[]>(() => strategies.filter((s) => s.payout).map((s) => s.id));
  const [basis, setBasis] = useState<'min' | 'avg'>('min');
  const [gc, setGc] = useState<Record<string, { gales: number; cycle: number }>>({});
  const [bankMode, setBankMode] = useState<'abs' | 'pct'>('abs');
  const [bankIn, setBankIn] = useState(100);
  const [N, setN] = useState(0);
  const [wMode, setWMode] = useState<'count' | 'rate'>('count');
  const [wIn, setWIn] = useState(0);
  const [meta, setMeta] = useState(20);
  const [minStake, setMinStake] = useState(0.5);
  const [busy, setBusy] = useState(false);

  const chosen = strategies.filter((s) => sel.includes(s.id));
  const pays = chosen.map((s) => s.payout).filter((p): p is number => p != null && p > 1);
  const pMin = pays.length ? Math.min(...pays) : null;
  const pAvg = pays.length ? Math.round((pays.reduce((a, b) => a + b, 0) / pays.length) * 100) / 100 : null;
  const q = basis === 'min' ? pMin : pAvg;
  const g = (id: string) => gc[id] ?? { gales: 0, cycle: 1 };
  const entriesOf = (id: string) => g(id).cycle * (1 + g(id).gales);
  const maxEntries = chosen.length ? Math.max(...chosen.map((s) => entriesOf(s.id))) : 1;
  const totalEntries = chosen.reduce((a, s) => a + entriesOf(s.id), 0);
  const bank = bankMode === 'abs' ? bankIn : Math.round(((totalBalance ?? 0) * bankIn) / 100 * 100) / 100;
  const nUsed = N || chosen.length;
  const W = wMode === 'count' ? Math.round(wIn) : Math.round((nUsed * wIn) / 100);
  const metaValue = Math.round(bank * meta) / 100;
  const plan = useMemo(() => (q && W > 0 && W < nUsed && bank > 0 ? stakeRanges(bank, nUsed, W, q, minStake) : null), [q, W, nUsed, bank, minStake]);
  const achievable = plan ? Math.round((plan.finalBank - bank) * 100) / 100 : null;

  const errors: string[][] = [
    [!chosen.length ? 'Selecione ao menos uma estratégia.' : '', !q ? 'Nenhuma estratégia selecionada tem payout identificado.' : ''],
    chosen.some((s) => g(s.id).cycle < 1) ? ['Ciclo mínimo é 1.'] : [],
    [!(bank > 0) ? 'Informe uma banca maior que zero.' : '', bankMode === 'pct' && !totalBalance ? 'Saldo total não disponível; use valor absoluto.' : ''],
    [!(nUsed >= 2 && nUsed <= 200) ? 'Use de 2 a 200 eventos.' : ''],
    [!(W > 0 && W < nUsed) ? 'Acertos devem ser maiores que 0 e menores que N.' : ''],
    [!(meta > 0) ? 'Informe uma meta maior que zero.' : '', !(minStake > 0) ? 'Stake mínima deve ser maior que zero.' : ''],
    [],
  ].map((l) => l.filter(Boolean));
  const canNext = errors[step].length === 0;

  const close = () => { setStep(0); onClose(); };
  const activate = async () => {
    if (!plan) return;
    setBusy(true);
    const { error } = await supabase.rpc('iautobet_masaniello_global_start', { p_mode: mode, p_initial_bank: bank, p_total_operations: nUsed, p_target_mode: 'count', p_target_value: W, p_min_stake: minStake, p_payout_override: q ?? undefined });
    setBusy(false);
    if (error) { toast.error('Não foi possível ativar a série.'); return; }
    toast.success('Série Masaniello ativada.'); onCreated(); close();
  };

  const num = (v: number, set: (n: number) => void, step = 1) => <Input type="number" step={step} min={0} value={Number.isFinite(v) ? v : 0} onChange={(e) => set(Number(e.target.value))} />;
  const box = (lines: [string, string][]) => <div className="mt-4 grid gap-2 rounded-xl bg-surface-muted/50 p-4 text-sm sm:grid-cols-2">{lines.map(([l, v]) => <p key={l} className="flex justify-between gap-3"><span className="text-muted-foreground">{l}</span><b className="font-semibold">{v}</b></p>)}</div>;
  const toggle = (opts: [string, string][], val: string, set: (v: never) => void) => <div className="flex gap-2">{opts.map(([v, l]) => <Button key={v} size="sm" type="button" variant={val === v ? 'default' : 'outline'} onClick={() => set(v as never)}>{l}</Button>)}</div>;

  return <Dialog open={open} onOpenChange={(o) => !o && close()}>
    <DialogContent className="roleta-theme flex max-h-[92dvh] w-full max-w-3xl flex-col gap-0 overflow-hidden bg-background p-0 text-foreground">
      <div className="border-b border-border/60 px-5 py-4">
        <DialogTitle className="font-display text-lg font-semibold">Assistente do Masaniello</DialogTitle>
        <DialogDescription className="text-xs text-muted-foreground">Passo {step + 1} de {STEPS.length} · {STEPS[step]}</DialogDescription>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-muted"><div className="h-full bg-primary transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 text-sm">
        {step === 0 && <>
          <p className="text-muted-foreground">Escolha as estratégias que servem de referência para o payout do plano.</p>
          <div className="mt-3 space-y-1">{strategies.map((s) => <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-muted/50">
            <Checkbox checked={sel.includes(s.id)} onCheckedChange={(c) => setSel((l) => c ? [...l, s.id] : l.filter((i) => i !== s.id))} />
            <span className="flex-1 truncate">{s.name}</span><span className="text-muted-foreground">{s.payout ? x(s.payout) : 'payout não identificado'}</span>
            <span className={s.active ? 'text-success' : 'text-muted-foreground'}>{s.active ? 'ativa' : 'inativa'}</span></label>)}</div>
          {box([['Selecionadas', String(chosen.length)], ['Payout médio', x(pAvg)], ['Payout mínimo', x(pMin)]])}
          <div className="mt-4 space-y-2"><Label className="text-xs">Payout usado no plano</Label>{toggle([['min', 'Mínimo (conservador)'], ['avg', 'Médio']], basis, setBasis)}</div>
        </>}
        {step === 1 && <>
          <p className="text-muted-foreground">Informativo: o Masaniello calcula o valor do evento; o sistema divide entre entrada e gales. Os gales e ciclos reais continuam vindo da gestão de cada estratégia.</p>
          <div className="mt-3 space-y-2">{chosen.map((s) => <div key={s.id} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3">
            <span className="truncate">{s.name}</span>
            <div className="flex gap-1">{[0, 1, 2, 3].map((n) => <Button key={n} size="sm" variant={g(s.id).gales === n ? 'default' : 'outline'} className="h-8 w-8 p-0" onClick={() => setGc((m) => ({ ...m, [s.id]: { ...g(s.id), gales: n } }))}>{n}</Button>)}</div>
            <Input className="h-8 w-16" type="number" min={1} value={g(s.id).cycle} onChange={(e) => setGc((m) => ({ ...m, [s.id]: { ...g(s.id), cycle: Math.max(1, Number(e.target.value)) } }))} />
            <span className="w-24 text-right text-xs text-muted-foreground">{entriesOf(s.id)} entradas</span></div>)}</div>
          {box([['Maior nº de entradas por evento', String(maxEntries)], ['Total por rodada completa', String(totalEntries)]])}
        </>}
        {step === 2 && <>
          <div className="space-y-2"><Label className="text-xs">Forma</Label>{toggle([['abs', 'Valor (R$)'], ['pct', '% da banca total']], bankMode, setBankMode)}</div>
          <div className="mt-3 max-w-xs">{num(bankIn, setBankIn, 0.01)}</div>
          {bankMode === 'pct' && <p className="mt-1 text-xs text-muted-foreground">Saldo total: {brl(totalBalance)}</p>}
          {box([['Banca alocada para esta série', brl(bank)]])}
        </>}
        {step === 3 && <>
          <p className="text-muted-foreground">Você tem {chosen.length} estratégias selecionadas. Sugestão: N = {chosen.length} eventos.</p>
          <div className="mt-3 flex max-w-sm items-center gap-2">{num(nUsed, setN)}<Button variant="outline" size="sm" onClick={() => setN(chosen.length)}>Usar sugestão</Button></div>
          {box([['Série', `${nUsed} eventos`], ['Entradas estimadas (máx.)', String(nUsed * maxEntries)]])}
        </>}
        {step === 4 && <>
          <div className="space-y-2"><Label className="text-xs">Forma</Label>{toggle([['count', 'Quantidade'], ['rate', 'Taxa de acerto (%)']], wMode, setWMode)}</div>
          <div className="mt-3 max-w-xs">{num(wIn, setWIn)}</div>
          {box([['Acertos esperados', `${W} de ${nUsed}`], ['Taxa implícita', nUsed ? `${Math.round((W / nUsed) * 100)}%` : '—'], ['Erros tolerados', String(Math.max(0, nUsed - W))]])}
        </>}
        {step === 5 && <>
          <div className="grid max-w-md gap-3 sm:grid-cols-2"><div><Label className="text-xs">Meta de lucro (%)</Label><div className="mt-1">{num(meta, setMeta, 0.1)}</div></div><div><Label className="text-xs">Stake mínima (R$)</Label><div className="mt-1">{num(minStake, setMinStake, 0.01)}</div></div></div>
          {box([['Meta desejada', `+${meta}% = ${brl(metaValue)}`], ['Lucro por WIN (média)', W ? brl(metaValue / W) : '—'], ['Lucro que o plano entrega', brl(achievable)]])}
          {achievable != null && Math.abs(achievable - metaValue) > 0.01 && <p className="mt-3 rounded-lg bg-warning/10 p-3 text-xs text-warning">No Masaniello o lucro final é definido por banca, eventos, acertos e payout. Com estes valores o plano entrega {brl(achievable)}. Para chegar perto de {brl(metaValue)}, {achievable < metaValue ? 'aumente os acertos esperados ou reduza os eventos' : 'reduza os acertos esperados ou aumente os eventos'}.</p>}
        </>}
        {step === 6 && plan && <>
          {box([['Estratégias', String(chosen.length)], ['Payout usado', `${x(q)} (${basis === 'min' ? 'mínimo' : 'médio'})`], ['Entradas por evento (máx.)', String(maxEntries)], ['Banca alocada', brl(bank)], ['Série', `${nUsed} eventos / ${W} wins`], ['Erros tolerados', String(nUsed - W)], ['Lucro se atingir a meta', brl(achievable)], ['Perda máxima', brl(bank)]])}
          <p className="mt-4 text-xs text-muted-foreground">Stake de cada evento (varia conforme os resultados anteriores). Entrada base = stake ÷ {maxEntries}.</p>
          <div className="mt-2 overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-left text-muted-foreground"><th className="py-1">Evento</th><th>Stake</th><th>Entrada base</th></tr></thead>
            <tbody>{plan.rows.map((r) => <tr key={r.event} className="border-t border-border/40"><td className="py-1">{r.event}</td>
              <td>{r.low == null ? '—' : r.low === r.high ? brl(r.low) : `${brl(r.low)} – ${brl(r.high)}`}</td>
              <td>{r.low == null ? '—' : r.low === r.high ? brl(r.low / maxEntries) : `${brl(r.low / maxEntries)} – ${brl(r.high! / maxEntries)}`}</td></tr>)}</tbody></table></div>
          <p className="mt-3 text-xs text-muted-foreground">Os valores são recalculados a cada GREEN ou LOSS registrado pelo robô. Ativar substitui o plano Global atual deste modo ({mode === 'demo' ? 'Demo' : 'Real'}). Não há garantia de lucro.</p>
        </>}
        {errors[step].length > 0 && <ul className="mt-3 text-xs text-destructive">{errors[step].map((e) => <li key={e}>{e}</li>)}</ul>}
      </div>
      <div className="flex justify-between gap-2 border-t border-border/60 px-5 py-3">
        <Button variant="ghost" onClick={step === 0 ? close : () => setStep(step - 1)}>{step === 0 ? 'Cancelar' : step === 6 ? 'Ajustar' : 'Voltar'}</Button>
        {step < 6 ? <Button disabled={!canNext} onClick={() => setStep(step + 1)}>Avançar</Button>
          : <Button disabled={busy || !plan} onClick={() => void activate()}>{busy ? 'Ativando...' : 'Ativar série'}</Button>}
      </div>
    </DialogContent>
  </Dialog>;
}
