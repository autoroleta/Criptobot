import { useMemo, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AUTO_BET_TYPES, AUTO_LIST_TZ_LABEL, DEFAULT_PERIOD_HOURS, MIN_SAMPLE, edgeScore, generateMultiTableList, newSeed, optionKey, optionLabel, optionsFor, type AutoBetType, type HistoryRow, type MultiListResult } from '@/lib/autoTimeList';
import { formatBrasilia, type TimeEntryDraft } from '@/lib/operationSchedules';

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const pp = (v: number) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)} p.p.`;
const PERIODS = [6, 12, 24, 48, 72];
const MAX_TABLES = 6;
export type AutoListGeneration = Extract<MultiListResult, { ok: true }>;

/** Generates a preview only. Applying fills the draft list; nothing is activated. */
export function AutoTimeListDialog({ open, onOpenChange, tables, onApply }: { open: boolean; onOpenChange: (o: boolean) => void; tables: string[]; onApply: (entries: TimeEntryDraft[], generation: AutoListGeneration) => void }) {
  const [picked, setPicked] = useState<string[]>(tables[0] ? [tables[0]] : []);
  const [betType, setBetType] = useState<AutoBetType>('auto');
  const [selection, setSelection] = useState<string>('history');
  const [period, setPeriod] = useState(DEFAULT_PERIOD_HOURS);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MultiListResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const applied = useRef(false);
  const options = useMemo(() => (betType === 'auto' ? [] : optionsFor(betType)), [betType]);
  const toggle = (t: string, on: boolean) => setPicked((cur) => (on ? (cur.includes(t) || cur.length >= MAX_TABLES ? cur : [...cur, t]) : cur.filter((x) => x !== t)));

  const generate = async (allowRandom = false) => {
    if (!picked.length) return;
    setBusy(true); setLoadError(null);
    const now = new Date();
    const from = new Date(now.getTime() - period * 3_600_000).toISOString();
    const reads = await Promise.all(picked.map((t) => supabase.from('roleta_resultados').select('id,round_id,numero,roleta,created_at,occurred_at')
      .eq('roleta', t).gte('created_at', from).lt('created_at', now.toISOString()).order('created_at', { ascending: false }).limit(1000)));
    setBusy(false);
    if (reads.some((r) => r.error)) { setLoadError('Não foi possível ler o histórico de uma das mesas.'); setResult(null); return; }
    applied.current = false;
    const rows = reads.flatMap((r) => (r.data ?? []) as HistoryRow[]);
    setResult(generateMultiTableList({ tables: picked, betType, selection: betType === 'auto' ? 'history' : selection, periodHours: period, allowRandom }, newSeed(), now, rows));
  };
  const apply = () => {
    if (!result?.ok || applied.current) return;
    applied.current = true;
    onApply(result.entries, result);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[95dvh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle>Gerar lista automática</DialogTitle><DialogDescription>Cria uma lista para a próxima hora cheia ({AUTO_LIST_TZ_LABEL}). Cada horário é único, então nenhuma entrada cai junto com outra, mesmo em mesas diferentes. Gerar ou usar não liga o robô nem o Real.</DialogDescription></DialogHeader>
        <div className="space-y-1.5">
          <Label>Mesas (até {MAX_TABLES})</Label>
          {tables.length === 0 ? <p className="text-xs text-muted-foreground">Nenhuma mesa disponível agora.</p> : (
            <div className="grid max-h-40 gap-1.5 overflow-y-auto rounded-md border border-border p-2 sm:grid-cols-2">
              {tables.map((t) => <label key={t} className="flex items-center gap-2 text-sm"><Checkbox checked={picked.includes(t)} disabled={!picked.includes(t) && picked.length >= MAX_TABLES} onCheckedChange={(on) => toggle(t, on === true)} /><span className="truncate">{t}</span></label>)}
            </div>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5"><Label>Tipo de aposta</Label><Select value={betType} onValueChange={(v) => { setBetType(v as AutoBetType); setSelection('history'); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{AUTO_BET_TYPES.map((t) => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}</SelectContent></Select></div>
          {betType !== 'auto' && <div className="space-y-1.5"><Label>Seleção</Label><Select value={selection} onValueChange={setSelection}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="history">Escolher pelo histórico</SelectItem>{options.map((o) => <SelectItem key={optionKey(o)} value={optionKey(o)}>{optionLabel(o)}</SelectItem>)}</SelectContent></Select></div>}
          <div className="space-y-1.5"><Label>Período analisado</Label><Select value={String(period)} onValueChange={(v) => setPeriod(Number(v))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PERIODS.map((p) => <SelectItem key={p} value={String(p)}>Últimas {p} horas</SelectItem>)}</SelectContent></Select></div>
        </div>
        {betType === 'auto' && <p className="text-xs text-muted-foreground">O sistema compara todas as regiões em cada mesa e escolhe a que saiu acima da chance esperada com mais segurança estatística.</p>}
        <Button type="button" onClick={() => void generate()} disabled={busy || !picked.length}>{result ? <RefreshCw className="mr-1 h-4 w-4" /> : <Sparkles className="mr-1 h-4 w-4" />}{result ? 'Gerar novamente' : 'Gerar prévia'}</Button>
        {loadError && <p className="text-sm text-destructive">{loadError}</p>}
        {result && result.ok === false && (
          <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
            {result.reason === 'insufficient_data'
              ? <>Histórico insuficiente (mínimo {MIN_SAMPLE} rodadas): {result.tables.map((t) => `${t.table} (${t.sample_size})`).join(', ')}. Desmarque essas mesas ou aumente o período.{betType !== 'auto' && selection !== 'history' && <Button type="button" variant="outline" size="sm" className="mt-2 block" onClick={() => void generate(true)}>Gerar lista aleatória só com probabilidade teórica</Button>}</>
              : result.reason === 'no_tables' ? 'Escolha pelo menos uma mesa.' : 'Seleção inválida para este tipo de aposta.'}
          </div>
        )}
        {result?.ok && (
          <div className="space-y-3 rounded-md border border-border p-3 text-sm">
            <p><strong>{result.date.split('-').reverse().join('/')}</strong> · {String(result.hour).padStart(2, '0')}:00 às {String(result.hour).padStart(2, '0')}:59 · {AUTO_LIST_TZ_LABEL} · {result.entries.length} entradas em {result.picks.length} {result.picks.length === 1 ? 'mesa' : 'mesas'}</p>
            {result.picks.map((p) => {
              const top = [...p.stats].sort((a, b) => (result.params.betType === 'auto' ? edgeScore(b) - edgeScore(a) : b.observed - a.observed)).slice(0, result.params.betType === 'auto' ? 5 : p.stats.length);
              return (
                <div key={p.table} className="space-y-2 rounded border border-border p-2">
                  <p>Mesa <strong>{p.table}</strong> · <strong className="text-primary">{p.chosen_label}</strong> · {p.times.length} horários</p>
                  <div className="flex flex-wrap gap-1.5">{p.times.map((t) => <span key={t} className="rounded border border-border px-2 py-0.5 font-mono text-xs tabular-nums">{t}</span>)}</div>
                  <p className="text-xs text-muted-foreground">{p.basis === 'history' ? <>Amostra: {p.sample.size} rodadas{p.sample.first_at && p.sample.last_at ? ` de ${formatBrasilia(p.sample.first_at)} a ${formatBrasilia(p.sample.last_at)}` : ''} · {p.sample.rejected} descartadas.</> : 'Sem histórico suficiente: só probabilidade teórica.'}</p>
                  <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-left text-muted-foreground"><th className="py-1 pr-2">Seleção</th><th className="pr-2">Chance de acertar</th><th className="pr-2">Chance de lucro</th>{p.basis === 'history' && <><th className="pr-2">Saiu (IC 95%)</th>{result.params.betType === 'auto' && <th>Vantagem segura</th>}</>}</tr></thead>
                    <tbody>{top.map((s) => <tr key={s.key} className={s.key === p.chosen ? 'font-semibold text-primary' : ''}><td className="py-1 pr-2">{s.label}</td><td className="pr-2">{pct(s.theoretical.hit)}</td><td className="pr-2">{pct(s.theoretical.profit)}</td>{p.basis === 'history' && <><td className="pr-2">{pct(s.observed)} ({pct(s.ci.low)}–{pct(s.ci.high)})</td>{result.params.betType === 'auto' && <td>{pp(edgeScore(s))}</td>}</>}</tr>)}</tbody></table></div>
                </div>
              );
            })}
            <p className="text-xs text-muted-foreground">Critério: {result.rule} Corte {formatBrasilia(result.cutoff)}. Lucro teórico considera uma ficha igual em cada posição; o zero conta como derrota.</p>
            <p className="text-xs font-medium">Frequências passadas não garantem resultados futuros: cada rodada da roleta é independente. Os horários são sorteados.</p>
          </div>
        )}
        <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button><Button onClick={apply} disabled={!result?.ok}>Usar esta lista</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
