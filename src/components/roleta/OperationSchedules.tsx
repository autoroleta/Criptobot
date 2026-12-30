import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Clock, FileUp, Plus, Sparkles, Trash2 } from 'lucide-react';
import { AutoTimeListDialog, type AutoListGeneration } from '@/components/roleta/AutoTimeListDialog';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { RouletteBettingTable, type TableArea } from '@/components/roleta/RouletteBettingTable';
import { TIME_RE, formatBrasilia, maskScheduleDateTime, normalizeTimeEntries, parseBrasiliaDateTime, parseTimeList, type TimeEntryBet, type TimeEntryDraft } from '@/lib/operationSchedules';

const card = 'rounded-lg border border-border bg-card p-4 sm:p-5';
type Mode = 'demo' | 'real';
type StrategyOption = { id: string; name: string };
type ScheduleRow = { id: string; scope: 'global' | 'strategy'; strategy_id: string | null; action: 'on' | 'off'; run_at: string; status: string; result_message: string | null; conflict_preference: string | null };
const STATUS: Record<string, string> = { pending: 'Pendente', executed: 'Executado', failed: 'Não executado', cancelled: 'Cancelado', missed: 'Perdido' };

/** Lista de Horários: entradas cegas por horário para uma estratégia. */
export function StrategyTimeEntries({ strategyId, strategyName }: { strategyId: string; strategyName: string }) {
  const [entries, setEntries] = useState<TimeEntryDraft[]>([]);
  const [newTime, setNewTime] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('iautobet_strategy_time_entries').select('entry_time,repeat_daily,enabled,run_date,bet_items,table_name').eq('strategy_id', strategyId).order('entry_time');
    setEntries((data ?? []).map((r) => ({ time: String(r.entry_time).slice(0, 8), repeat_daily: r.repeat_daily, enabled: r.enabled, date: r.run_date, bet_items: Array.isArray(r.bet_items) ? r.bet_items as TimeEntryDraft['bet_items'] : null, table_name: r.table_name ?? null })));
  }, [strategyId]);
  useEffect(() => { void load(); }, [load]);
  const [results, setResults] = useState<Record<string, { outcome: string | null; status: string; profit: number | null; at: string }>>({});
  const loadResults = useCallback(async () => {
    const { data } = await supabase.rpc('get_iautobet_time_entry_results', { p_strategy_id: strategyId, p_limit: 300 });
    const map: Record<string, { outcome: string | null; status: string; profit: number | null; at: string }> = {};
    for (const r of (Array.isArray(data) ? data : [])) { if (!map[r.entry_time]) map[r.entry_time] = { outcome: r.outcome, status: r.status, profit: r.profit == null ? null : Number(r.profit), at: r.scheduled_for }; }
    setResults(map);
  }, [strategyId]);
  useEffect(() => { void loadResults(); const t = window.setInterval(() => void loadResults(), 15_000); return () => window.clearInterval(t); }, [loadResults]);
  const resultBadge = (time: string) => {
    const r = results[time];
    if (!r) return null;
    const day = new Date(r.at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
    const money = r.profit == null ? '' : ` ${r.profit >= 0 ? '+' : '−'}R$ ${Math.abs(r.profit).toFixed(2).replace('.', ',')}`;
    if (r.outcome === 'green') return <span className="ml-2 rounded bg-primary/15 px-1.5 py-0.5 text-xs font-semibold text-primary">GREEN{money} · {day}</span>;
    if (r.outcome === 'red') return <span className="ml-2 rounded bg-destructive/15 px-1.5 py-0.5 text-xs font-semibold text-destructive">RED{money} · {day}</span>;
    if (r.status === 'fired') return <span className="ml-2 text-xs text-muted-foreground">Em andamento</span>;
    return <span className="ml-2 text-xs text-muted-foreground">Não entrou · {day}</span>;
  };

  const save = async (next: TimeEntryDraft[]) => {
    setBusy(true);
    const clean = normalizeTimeEntries(next);
    const { error } = await supabase.rpc('save_iautobet_time_entries', { p_strategy_id: strategyId, p_entries: clean as unknown as Json });
    setBusy(false);
    if (error) { toast({ title: 'Não foi possível salvar os horários', description: error.message, variant: 'destructive' }); return; }
    await load();
  };
  const add = () => {
    const t = newTime.length === 5 ? `${newTime}:00` : newTime;
    if (!TIME_RE.test(t)) { toast({ title: 'Use o formato HH:MM:SS', variant: 'destructive' }); return; }
    setNewTime('');
    void save([...entries, { time: t, repeat_daily: false, enabled: true }]);
  };

  return (
    <section className={card}>
      <div className="flex items-start gap-3"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div><h3 className="font-semibold">Entradas por horário — {strategyName}</h3><p className="mt-1 text-xs text-muted-foreground">No horário exato (até 7 segundos depois), a estratégia faz uma entrada na próxima rodada, sem esperar o padrão. Gales, ciclos, stops e Aposta Direta seguem normalmente. Horário de Brasília.</p></div></div>
      <div className="mt-4 flex gap-2"><Input type="time" step={1} value={newTime} onChange={(e) => setNewTime(e.target.value)} className="max-w-[10rem]" aria-label="Novo horário" /><Button type="button" variant="outline" onClick={add} disabled={busy || !newTime}><Plus className="mr-1 h-4 w-4" />Adicionar</Button></div>
      {entries.length === 0 ? <p className="mt-3 text-xs text-muted-foreground">Nenhum horário cadastrado.</p> : (
        <ul className="mt-3 divide-y divide-border rounded-md border border-border">
          {entries.map((e) => (
            <li key={e.time} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="font-mono tabular-nums">{e.time}{e.table_name && <span className="ml-2 text-xs text-muted-foreground">{e.table_name.replace(/_/g, ' ')}</span>}{resultBadge(e.time)}</span>
              <span className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">Repetir todo dia<Switch checked={e.repeat_daily} disabled={busy} onCheckedChange={(on) => void save(entries.map((x) => x.time === e.time ? { ...x, repeat_daily: on, enabled: true } : x))} aria-label={`Repetir ${e.time} todo dia`} /></label>
                <Button type="button" size="icon" variant="ghost" disabled={busy} onClick={() => void save(entries.filter((x) => x.time !== e.time))} aria-label={`Remover ${e.time}`}><Trash2 className="h-4 w-4" /></Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Se houver outra operação em andamento, a entrada é cancelada e aparece no feed. Durante uma Aposta Direta ativa, o horário é ignorado.</p>
    </section>
  );
}

/** Agendamento de Operação: ligar/desligar robô ou estratégia em data e hora exata. */
export function OperationSchedules({ userId, mode, strategies }: { userId: string | null | undefined; mode: Mode; strategies: StrategyOption[] }) {
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [scope, setScope] = useState<'global' | 'strategy'>('global');
  const [strategyId, setStrategyId] = useState('');
  const [action, setAction] = useState<'on' | 'off'>('on');
  const [when, setWhen] = useState('');
  const [busy, setBusy] = useState(false);
  const [conflicts, setConflicts] = useState<{ messages: string[]; priority: boolean } | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase.from('iautobet_operation_schedules').select('id,scope,strategy_id,action,run_at,status,result_message,conflict_preference')
      .eq('user_id', userId).eq('mode', mode).order('run_at', { ascending: false }).limit(50);
    setRows((data ?? []) as ScheduleRow[]);
  }, [mode, userId]);
  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 15_000); return () => window.clearInterval(t); }, [load]);

  const submit = async (preference: string | null) => {
    const runAt = parseBrasiliaDateTime(when);
    if (!runAt) { toast({ title: 'Use o formato DD/MM/AAAA HH:MM:SS', variant: 'destructive' }); return; }
    if (scope === 'strategy' && !strategyId) { toast({ title: 'Escolha a estratégia', variant: 'destructive' }); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('save_iautobet_operation_schedule', {
      p_schedule: { mode, scope, action, run_at: runAt, strategy_id: scope === 'strategy' ? strategyId : null } as unknown as Json,
      ...(preference ? { p_preference: preference } : {}),
    });
    setBusy(false);
    if (error) { toast({ title: 'Não foi possível agendar', description: error.message === 'schedule_in_past' ? 'Escolha um horário no futuro.' : error.message, variant: 'destructive' }); return; }
    const result = data as { ok: boolean; conflicts?: Array<{ type: string; message: string }> };
    if (!result.ok && result.conflicts) {
      setConflicts({ messages: result.conflicts.map((c) => c.message), priority: result.conflicts.some((c) => c.type === 'priority') });
      return;
    }
    setConflicts(null); setWhen('');
    toast({ title: 'Agendamento criado' });
    await load();
  };
  const cancel = async (id: string) => { await supabase.rpc('cancel_iautobet_operation_schedule', { p_id: id }); await load(); };
  const nameOf = (id: string | null) => strategies.find((s) => s.id === id)?.name ?? 'Estratégia';

  return (
    <section className={card}>
      <div className="flex items-start gap-3"><CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div><h3 className="font-semibold">Agendamentos — {mode === 'demo' ? 'Demo' : 'Real'}</h3><p className="mt-1 text-xs text-muted-foreground">Ligue ou desligue o robô inteiro ou uma estratégia em data e hora exata (Brasília). Cada agendamento é usado uma vez. Stop Win, Stop Loss, saldo insuficiente e desligamento manual continuam tendo prioridade.</p></div></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div className="space-y-1.5"><Label>Alvo</Label><Select value={scope} onValueChange={(v) => setScope(v as 'global' | 'strategy')}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="global">Robô inteiro (global)</SelectItem><SelectItem value="strategy">Uma estratégia</SelectItem></SelectContent></Select></div>
        {scope === 'strategy' && <div className="space-y-1.5"><Label>Estratégia</Label><Select value={strategyId} onValueChange={setStrategyId}><SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger><SelectContent>{strategies.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>}
        <div className="space-y-1.5"><Label>Ação</Label><Select value={action} onValueChange={(v) => setAction(v as 'on' | 'off')}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="on">Ligar</SelectItem><SelectItem value="off">Desligar</SelectItem></SelectContent></Select></div>
        <div className="space-y-1.5"><Label>Data e hora</Label><Input placeholder="DD/MM/AAAA HH:MM:SS" value={when} onChange={(e) => setWhen(maskScheduleDateTime(e.target.value))} inputMode="numeric" maxLength={19} /></div>
      </div>
      <Button type="button" className="mt-3" onClick={() => void submit(null)} disabled={busy || !when}><Plus className="mr-1 h-4 w-4" />Agendar</Button>
      {rows.length > 0 && (
        <ul className="mt-4 divide-y divide-border rounded-md border border-border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span><span className="font-mono tabular-nums">{formatBrasilia(r.run_at)}</span> · {r.action === 'on' ? 'Ligar' : 'Desligar'} · {r.scope === 'global' ? 'Robô inteiro' : nameOf(r.strategy_id)}{r.conflict_preference && <span className="ml-1 text-xs text-muted-foreground">(prevalece: {r.conflict_preference === 'global' ? 'global' : r.conflict_preference === 'individual' ? 'individual' : 'mantidos'})</span>}</span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground"><span title={r.result_message ?? ''}>{STATUS[r.status] ?? r.status}</span>{r.status === 'pending' && <Button type="button" size="icon" variant="ghost" onClick={() => void cancel(r.id)} aria-label="Cancelar agendamento"><Trash2 className="h-4 w-4" /></Button>}</span>
              {r.result_message && r.status !== 'pending' && <p className="w-full text-xs text-muted-foreground">{r.result_message}</p>}
            </li>
          ))}
        </ul>
      )}
      <Dialog open={Boolean(conflicts)} onOpenChange={(open) => !open && setConflicts(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Conflito de agendamento</DialogTitle><DialogDescription>Este agendamento conflita com outro já existente. Escolha o que fazer; sua escolha fica registrada com data e hora.</DialogDescription></DialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm">{conflicts?.messages.map((m) => <li key={m}>{m}</li>)}</ul>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button className="h-auto w-full whitespace-normal py-2.5 text-center leading-snug sm:w-auto" variant="outline" onClick={() => setConflicts(null)}>Cancelar criação</Button>
            {conflicts?.priority ? <>
              <Button className="h-auto w-full whitespace-normal py-2.5 text-center leading-snug sm:w-auto" variant="outline" disabled={busy} onClick={() => void submit('global')}>Manter os dois — global prevalece</Button>
              <Button className="h-auto w-full whitespace-normal py-2.5 text-center leading-snug sm:w-auto" disabled={busy} onClick={() => void submit('individual')}>Manter os dois — individual prevalece</Button>
            </> : <Button className="h-auto w-full whitespace-normal py-2.5 text-center leading-snug sm:w-auto" disabled={busy} onClick={() => void submit('keep')}>Criar mesmo assim</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Editor local da Lista de Horários, usado na criação da estratégia (salvo junto com ela). */
export function TimeEntriesDraftEditor({ value, onChange, toItem, tables = [], onGenerated }: { value: TimeEntryDraft[]; onChange: (next: TimeEntryDraft[]) => void; toItem: (area: TableArea) => TimeEntryBet; tables?: string[]; onGenerated?: (g: AutoListGeneration | null) => void }) {
  const [autoOpen, setAutoOpen] = useState(false);
  const [betFor, setBetFor] = useState<string | null>(null);
  const [betDraft, setBetDraft] = useState<TimeEntryBet[]>([]);
  const openBet = (time: string) => { setBetDraft(value.find((x) => x.time === time)?.bet_items ?? []); setBetFor(time); };
  const pickArea = (area: TableArea) => { const it = toItem(area); setBetDraft((cur) => cur.some((x) => x.key === it.key) ? cur.filter((x) => x.key !== it.key) : cur.length < 40 ? [...cur, it] : cur); };
  const saveBet = () => { if (!betFor) return; onChange(value.map((x) => x.time === betFor ? { ...x, bet_items: betDraft.length ? betDraft : null } : x)); setBetFor(null); };
  const [newTime, setNewTime] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const storedDate = value.find((e) => e.date)?.date ?? '';
  // Local state so the date survives an empty list and partial typing; entries follow only valid dates.
  const [listDate, setListDate] = useState(storedDate);
  useEffect(() => { if (storedDate) setListDate(storedDate); }, [storedDate]);
  const changeDate = (d: string) => { setListDate(d); if (!d || /^\d{4}-\d{2}-\d{2}$/.test(d)) onChange(withDate(value, d)); };
  const withDate = (list: TimeEntryDraft[], date: string) => list.map((e) => ({ ...e, date: date || null, repeat_daily: date ? false : e.repeat_daily }));
  const merge = (times: string[]) => onChange(normalizeTimeEntries(withDate([...value, ...times.map((time) => ({ time, repeat_daily: false, enabled: true }))], listDate)));
  const add = () => {
    const t = newTime.length === 5 ? `${newTime}:00` : newTime;
    if (!TIME_RE.test(t)) { toast({ title: 'Use o formato HH:MM:SS', variant: 'destructive' }); return; }
    setNewTime(''); merge([t]); openBet(t);
  };
  const runImport = (text: string) => {
    const times = parseTimeList(text);
    if (times.length === 0) { toast({ title: 'Nenhum horário encontrado', description: 'Use um horário por linha, ex.: 14:30 ou 14:30:15.', variant: 'destructive' }); return; }
    const before = value.length; merge(times);
    toast({ title: `${times.length} horário(s) lidos`, description: before ? 'Somados à lista atual; repetidos foram ignorados.' : undefined });
    setImportText(''); setImportOpen(false);
  };
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  return (
    <section className={card}>
      <div><h3 className="font-display text-base font-semibold">Configurar horários de entrada</h3><p className="mt-1 text-sm text-muted-foreground">Defina os horários em que a estratégia deve entrar automaticamente. Horário de Brasília; gestão, stops e Aposta Direta seguem suas regras.</p></div>
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="space-y-1.5"><Label htmlFor="time-list-date">Data da programação</Label><Input id="time-list-date" type="date" min={today} value={listDate} onChange={(e) => changeDate(e.target.value)} className="w-[11rem]" /></div>
        {listDate && <Button type="button" variant="ghost" size="sm" onClick={() => changeDate('')}>Sem dia fixo</Button>}
        <p className="basis-full text-xs text-muted-foreground">{listDate ? `A lista roda só em ${listDate.split('-').reverse().join('/')}.` : 'Se nenhuma data for definida, os horários serão utilizados na próxima ocorrência.'}</p>
      </div>
      <p className="mt-6 text-sm font-medium">Horários</p><div className="mt-2 flex flex-wrap items-center gap-2"><Input type="time" step={1} value={newTime} onChange={(e) => setNewTime(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} className="max-w-[10rem]" aria-label="Novo horário" /><Button type="button" size="sm" className="h-10" onClick={add} disabled={!newTime}><Plus className="mr-1 h-4 w-4" />Adicionar</Button><span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden /><Button type="button" variant="secondary" size="sm" className="h-10" onClick={() => setAutoOpen(true)}><Sparkles className="mr-1 h-4 w-4 text-primary" />Gerar lista automática</Button><Button type="button" variant="ghost" size="sm" className="h-10" onClick={() => setImportOpen(true)}><FileUp className="mr-1 h-4 w-4" />Importar lista</Button>{value.length > 0 && <Button type="button" variant="ghost" onClick={() => { onChange([]); onGenerated?.(null); }}>Limpar</Button>}</div>
      {value.length === 0 ? <p className="mt-3 text-xs text-muted-foreground">Nenhum horário adicionado.</p> : (
        <ul className="mt-3 max-h-72 divide-y divide-border overflow-y-auto rounded-md border border-border">
          {value.map((e) => (
            <li key={e.time} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-3"><span className="font-mono tabular-nums">{e.time}</span>{e.table_name && <span className="max-w-[10rem] truncate rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground" title={e.table_name}>{e.table_name}</span>}<Button type="button" size="sm" variant={e.bet_items?.length ? 'secondary' : 'outline'} className="h-auto min-w-0 max-w-[16rem] whitespace-normal py-1 text-left text-xs" onClick={() => openBet(e.time)}>{e.bet_items?.length ? e.bet_items.map((b) => b.label).join(', ') : 'Escolher entrada'}</Button></span>
              <span className="flex items-center gap-3">
                {!listDate && <label className="flex items-center gap-2 text-xs text-muted-foreground">Repetir todo dia<Switch checked={e.repeat_daily} onCheckedChange={(on) => onChange(value.map((x) => x.time === e.time ? { ...x, repeat_daily: on, enabled: true } : x))} aria-label={`Repetir ${e.time} todo dia`} /></label>}
                <Button type="button" size="icon" variant="ghost" onClick={() => onChange(value.filter((x) => x.time !== e.time))} aria-label={`Remover ${e.time}`}><Trash2 className="h-4 w-4" /></Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={betFor !== null} onOpenChange={(o) => { if (!o) setBetFor(null); }}>
        <DialogContent className="max-h-[95dvh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Entrada das {betFor}</DialogTitle><DialogDescription>Toque na mesa para escolher onde apostar neste horário. Sem escolha, vale a entrada padrão da estratégia (passo 2).</DialogDescription></DialogHeader>
          <div className="min-w-0 rounded-md border border-border bg-background/35 p-2"><RouletteBettingTable selectedKeys={new Set(betDraft.map((b) => b.key))} onSelect={pickArea} /></div>
          <p className="text-xs text-muted-foreground">{betDraft.length ? `Escolhido: ${betDraft.map((b) => b.label).join(', ')}` : 'Nada escolhido: usa a entrada padrão.'}</p>
          <DialogFooter><Button variant="ghost" onClick={() => setBetDraft([])} disabled={!betDraft.length}>Limpar</Button><Button onClick={saveBet}>Confirmar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <AutoTimeListDialog open={autoOpen} onOpenChange={setAutoOpen} tables={tables} onApply={(entries, g) => { onChange(entries); onGenerated?.(g); toast({ title: `${entries.length} horários gerados`, description: 'Lista substituída. Nada foi ligado; revise e salve a estratégia.' }); }} />
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Importar lista de horários</DialogTitle><DialogDescription>Cole os horários (um por linha, ex.: 14:30 ou 14:30:15) ou escolha um arquivo de texto. Outros textos na linha são ignorados.</DialogDescription></DialogHeader>
          <textarea value={importText} onChange={(e) => setImportText(e.target.value)} rows={8} placeholder={'09:15\n10:42:30\n14:30'} className="w-full rounded-md border border-input bg-background p-3 font-mono text-sm" aria-label="Horários para importar" />
          <Input type="file" accept=".txt,.csv,text/plain,text/csv" aria-label="Arquivo com horários" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImportText(await f.text()); e.target.value = ''; }} />
          <DialogFooter><Button variant="ghost" onClick={() => setImportOpen(false)}>Cancelar</Button><Button onClick={() => runImport(importText)} disabled={!importText.trim()}>Importar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
