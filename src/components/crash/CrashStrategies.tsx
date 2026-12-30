import { Checkbox } from '@/components/ui/checkbox';
import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CRASH_GAMES, CRASH_GAME_LABELS, validateSlots, type CrashGame, type CrashRange, type CrashSlot } from '@/lib/crashBets';
import { backtestPattern, suggestCrashStrategies } from '@/lib/crashSuggest';
import { crashAccuracy } from '@/lib/crashAccuracy';
import { crashStrategySig, parseCashOut, parseCrashValue, patternLabel, valueStep, type ValueDir } from '@/lib/crashPattern';
import { cn } from '@/lib/utils';

export type CrashStrat = {
  id: string; name: string; game: CrashGame; pattern: CrashRange[]; slots: CrashSlot[]; stake: number; gales: number; gale_multiplier: number;
  active: boolean; pending: Record<string, { step: number }>; origin?: string; stats_entries?: number; stats_wins?: number; stats_profit?: number; autopilot_on?: boolean;
};
export type CrashStratInput = Omit<CrashStrat, 'id' | 'active' | 'pending' | 'origin' | 'stats_entries' | 'stats_wins' | 'stats_profit' | 'autopilot_on'>;

const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fx = (v: number) => `${Number(v).toFixed(2)}x`;
const num = (s: string) => { const n = Number(String(s).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };

function PatternChips({ pattern, onRemove }: { pattern: CrashRange[]; onRemove?: (i: number) => void }) {
  return <div className="flex flex-wrap items-center gap-1.5">
    {pattern.map((r, i) => <span key={i} className="inline-flex items-center gap-1">
      {i > 0 && <span className="text-xs text-muted-foreground">→</span>}
      <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-semibold',
        r.max != null && r.min == null ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'border-primary/40 bg-primary/10 text-primary')}>
        {r.label}
        {onRemove && <button type="button" aria-label="Remover vela" onClick={() => onRemove(i)}><X className="h-3 w-3" /></button>}
      </span>
    </span>)}
  </div>;
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={cn('space-y-1 text-sm', className)}><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>;
}

export function CrashStrategyForm({ initial, defaultGame, shortcuts, velasByGame, onSave, onCancel, onFail }: {
  initial?: CrashStrat | null; defaultGame: CrashGame; shortcuts: CrashRange[]; velasByGame: (g: CrashGame) => number[];
  onSave: (row: CrashStratInput, id?: string) => Promise<boolean>; onCancel?: () => void; onFail: (m: string) => void;
}) {
  const [game, setGame] = useState<CrashGame>(defaultGame);
  const [pattern, setPattern] = useState<CrashRange[]>([]);
  const [value, setValue] = useState('');
  const [dir, setDir] = useState<ValueDir>('gte');
  const [name, setName] = useState('');
  const [useSlot, setUseSlot] = useState<[boolean, boolean]>([true, false]);
  const [targets, setTargets] = useState(['2.00', '2.00']);
  const [stake, setStake] = useState('1');
  const [gales, setGales] = useState('0');
  const [mult, setMult] = useState('2');

  useEffect(() => {
    if (!initial) { setGame(defaultGame); return; }
    setGame(initial.game); setPattern(initial.pattern); setName(initial.name);
    const s0 = initial.slots.find((s) => s.slot === 0); const s1 = initial.slots.find((s) => s.slot === 1);
    setUseSlot([!!s0, !!s1]); setTargets([String(s0?.autoCashOut ?? 2), String(s1?.autoCashOut ?? 2)]);
    setStake(String(initial.stake)); setGales(String(initial.gales)); setMult(String(initial.gale_multiplier));
  }, [initial, defaultGame]);

  const lj = true; // todos os jogos têm 2 slots
  const add = () => {
    const v = parseCrashValue(value);
    if (v == null) return onFail('Digite um valor a partir de 1.00x (ex: 1.17 ou 23.52).');
    if (pattern.length >= 30) return onFail('Limite de 30 velas no padrão.');
    setPattern((p) => [...p, valueStep(v, dir)]); setValue('');
  };
  const t0 = parseCashOut(targets[0]);
  const preview = useMemo(() => (pattern.length && t0 ? backtestPattern(velasByGame(game).slice(-50), pattern, t0) : null), [pattern, t0, game, velasByGame]);

  const reset = () => { setPattern([]); setName(''); setValue(''); };
  const submit = async () => {
    if (!pattern.length) return onFail('Adicione pelo menos uma vela ao padrão.');
    const slots: CrashSlot[] = [];
    for (const i of [0, 1] as const) {
      if (lj ? !useSlot[i] : i !== 0) continue;
      const t = parseCashOut(targets[i]);
      if (t == null) return onFail('O alvo de saída precisa ser 1.01x ou mais.');
      slots.push({ slot: i, autoCashOut: t });
    }
    const err = validateSlots(game, slots);
    if (err) return onFail(err);
    if (!(num(stake) > 0)) return onFail('Informe o valor da ficha.');
    const ok = await onSave({
      name: name.trim() || patternLabel(pattern), game, pattern, slots, stake: num(stake),
      gales: Math.max(0, Math.min(10, Math.trunc(num(gales) || 0))), gale_multiplier: Math.max(1, num(mult) || 2),
    }, initial?.id);
    if (ok && !initial) reset();
  };

  return <section className="space-y-4 rounded-2xl border border-border bg-card/80 p-4 sm:p-5">
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-display text-lg font-semibold">{initial ? 'Editar estratégia' : 'Criar estratégia'}</h2>
      {initial && onCancel && <Button variant="ghost" size="sm" onClick={onCancel}>Cancelar</Button>}
    </div>

    <div className="flex flex-wrap gap-1.5">{CRASH_GAMES.map((g) => <Button key={g} type="button" size="sm" variant={g === game ? 'default' : 'outline'} onClick={() => setGame(g)}>{CRASH_GAME_LABELS[g]}</Button>)}</div>

    <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
      <p className="text-xs font-medium text-muted-foreground">Quando sair a sequência de velas (da mais antiga para a mais nova):</p>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md border border-border p-0.5">
          {(['gte', 'lt'] as const).map((d) => <button key={d} type="button" onClick={() => setDir(d)}
            className={cn('rounded px-2 py-1 text-xs font-semibold', dir === d ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>{d === 'gte' ? 'Igual ou acima' : 'Abaixo de'}</button>)}
        </div>
        <Input className="w-28 font-mono" inputMode="decimal" placeholder="ex: 1.17" value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <Button type="button" size="sm" onClick={add}><Plus className="mr-1 h-4 w-4" />Adicionar</Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className="self-center text-[11px] text-muted-foreground">Atalhos:</span>
        {shortcuts.map((r) => <Button key={r.id} type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPattern((p) => (p.length < 30 ? [...p, r] : p))}>{r.label}</Button>)}
      </div>
      <div className="min-h-9 rounded-lg border border-dashed border-border p-2">
        {pattern.length === 0 ? <span className="text-xs text-muted-foreground">Nenhuma vela adicionada.</span> : <PatternChips pattern={pattern} onRemove={(i) => setPattern((p) => p.filter((_, j) => j !== i))} />}
      </div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2">
      {([0, 1] as const).filter((i) => lj || i === 0).map((i) => <div key={i} className="flex items-center gap-2 rounded-xl border border-border p-3 text-sm">
        {lj && <Switch checked={useSlot[i]} onCheckedChange={(v) => setUseSlot((s) => (i ? [s[0], v] : [v, s[1]]))} aria-label={`Usar slot ${i}`} />}
        <span className="flex-1 font-medium">{lj ? `Slot ${i} · alvo de saída` : 'Alvo de saída'}</span>
        <Input className="w-24 font-mono" inputMode="decimal" value={targets[i]} onChange={(e) => setTargets((t) => (i ? [t[0], e.target.value] : [e.target.value, t[1]]))} /><span>x</span>
      </div>)}
    </div>

    <div className="grid gap-3 sm:grid-cols-4">
      <Field label="Nome (opcional)"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Ficha (R$)"><Input inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value)} /></Field>
      <Field label="Gales"><Input inputMode="numeric" value={gales} onChange={(e) => setGales(e.target.value)} /></Field>
      <Field label="Multiplicador do gale"><Input inputMode="decimal" value={mult} onChange={(e) => setMult(e.target.value)} /></Field>
    </div>
    {lj && useSlot[0] && useSlot[1] && <p className="text-xs text-muted-foreground">Cada slot aposta a ficha cheia e tem resultado e gale próprios.</p>}

    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={submit}>{initial ? <><Save className="mr-1 h-4 w-4" />Salvar alterações</> : <><Plus className="mr-1 h-4 w-4" />Salvar estratégia</>}</Button>
      {preview && <span className="text-xs text-muted-foreground">Últimas 50 velas: {preview.entries ? `${Math.round((100 * preview.wins) / preview.entries)}% de acerto · ${preview.wins}/${preview.entries} · ${preview.profit > 0 ? '+' : ''}${preview.profit} fichas` : 'padrão não apareceu'}</span>}
    </div>
  </section>;
}

export function CrashStrategyList({ strats, onToggle, onEdit, onDelete, velasByGame }: {
  strats: CrashStrat[]; onToggle: (s: CrashStrat) => Promise<void> | void; onEdit: (s: CrashStrat) => void; onDelete: (s: CrashStrat) => void; velasByGame?: (g: CrashGame) => number[];
}) {
  const [del, setDel] = useState<CrashStrat | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const activeSig = useMemo(() => new Map(strats.filter((s) => s.active).map((s) => [crashStrategySig(s), s.id])), [strats]);
  const [filter, setFilter] = useState<'all' | 'mine' | 'active' | 'inactive' | 'auto'>('all');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [bulkDel, setBulkDel] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const FILTERS = [
    { k: 'all', label: 'Todas' }, { k: 'mine', label: 'Criadas por mim' }, { k: 'active', label: 'Ativas' }, { k: 'inactive', label: 'Desativadas' }, { k: 'auto', label: 'Automáticas' },
  ] as const;
  const match = (x: CrashStrat, k: typeof filter) => k === 'all' ? true : k === 'mine' ? (x.origin ?? 'manual') === 'manual' : k === 'active' ? x.active : k === 'inactive' ? !x.active : x.origin === 'auto';
  const shown = strats.filter((x) => match(x, filter));
  const picked = shown.filter((x) => sel.has(x.id));
  const allPicked = shown.length > 0 && picked.length === shown.length;
  const pick = (id: string) => setSel((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const bulk = async (fn: (x: CrashStrat) => Promise<void> | void, list: CrashStrat[]) => {
    setBulkBusy(true);
    try { for (const x of list) await fn(x); } finally { setBulkBusy(false); setSel(new Set()); }
  };
  const toggle = async (s: CrashStrat) => {
    if (busy.has(s.id)) return;
    setBusy((b) => new Set(b).add(s.id));
    try { await onToggle(s); } finally { setBusy((b) => { const n = new Set(b); n.delete(s.id); return n; }); }
  };
  return <section className="space-y-3">
    <h2 className="font-display text-lg font-semibold">Minhas estratégias</h2>
    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrar estratégias">
      {FILTERS.map((f) => { const n = strats.filter((x) => match(x, f.k)).length; return <button key={f.k} type="button" role="tab" aria-selected={filter === f.k}
        onClick={() => { setFilter(f.k); setSel(new Set()); }}
        className={cn('rounded-full border px-3 py-1 text-xs font-semibold transition-colors', filter === f.k ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground hover:bg-muted')}>{f.label} <span className="font-mono opacity-70">{n}</span></button>; })}
    </div>
    {shown.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card/60 px-3 py-2">
      <label className="flex items-center gap-2 text-sm font-medium"><Checkbox checked={allPicked} onCheckedChange={(v) => setSel(v ? new Set(shown.map((x) => x.id)) : new Set())} aria-label="Selecionar todas" />Selecionar todas</label>
      {picked.length > 0 && <>
        <span className="text-xs text-muted-foreground">{picked.length} selecionada(s)</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => bulk(toggle, picked.filter((x) => !x.active))}>Ativar</Button>
          <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => bulk(toggle, picked.filter((x) => x.active))}>Desativar</Button>
          <Button size="sm" variant="destructive" disabled={bulkBusy} onClick={() => setBulkDel(true)}><Trash2 className="mr-1 h-3.5 w-3.5" />Excluir</Button>
        </div>
      </>}
    </div>}
    {shown.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">{strats.length === 0 ? 'Nenhuma estratégia ainda.' : 'Nenhuma estratégia neste filtro.'}</p> :
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{shown.map((s) => {
        const twin = !s.active && activeSig.has(crashStrategySig(s)) && activeSig.get(crashStrategySig(s)) !== s.id;
        return <article key={s.id} className={cn('flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border bg-card/80 p-4', s.active ? 'border-primary/50' : 'border-border')}>
          <div className="flex items-start justify-between gap-2">
            <Checkbox className="mt-1" checked={sel.has(s.id)} onCheckedChange={() => pick(s.id)} aria-label={`Selecionar ${s.name}`} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold" title={s.name}>{s.name}</p>
              <p className="mt-1 flex flex-wrap gap-1 text-[10px]">
                <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">{CRASH_GAME_LABELS[s.game]}</span>
                <span className={cn('rounded px-1.5 py-0.5 font-semibold', s.active ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground')}>{s.active ? 'Ativa' : 'Inativa'}</span>
                {s.origin === 'auto' && <span className="rounded bg-primary/15 px-1.5 py-0.5 font-semibold text-primary">Automática</span>}
              </p>
            </div>
            <Switch checked={s.active} disabled={busy.has(s.id) || twin} onCheckedChange={() => toggle(s)} aria-label="Ativar estratégia" />
          </div>
          {twin && <p className="text-[11px] font-medium text-crash-mid">Já existe uma igual ativa</p>}
          <PatternChips pattern={s.pattern} />
          <dl className="grid min-w-0 grid-cols-2 gap-2 text-xs [&>div]:min-w-0 [&_dd]:break-words">
            <div><dt className="text-muted-foreground">Saída</dt><dd className="font-mono font-semibold">{s.slots.map((sl) => `S${sl.slot} ${fx(sl.autoCashOut)}`).join(' · ')}</dd></div>
            <div><dt className="text-muted-foreground">Ficha</dt><dd className="font-mono font-semibold">{money(Number(s.stake))}</dd></div>
            <div><dt className="text-muted-foreground">Gales</dt><dd className="font-mono font-semibold">{s.gales ? `${s.gales} × ${s.gale_multiplier}` : 'Sem gale'}</dd></div>
            {(() => { const a = crashAccuracy(s, velasByGame?.(s.game).slice(-50) ?? []); return <div className="col-span-2"><dt className="text-muted-foreground">Assertividade (50 velas)</dt><dd className="grid grid-cols-2 gap-2 font-mono font-semibold">
              <span className={cn(a.dry.pct != null && a.dry.pct >= 60 && 'text-success')}><span className="block font-sans text-[10px] font-normal text-muted-foreground">Sem gale</span>{a.dry.text}</span>
              <span className={cn(a.gale.pct != null && a.gale.pct >= 60 && 'text-success')}><span className="block font-sans text-[10px] font-normal text-muted-foreground">{a.gales ? `Com até ${a.gales} gale${a.gales > 1 ? 's' : ''}` : 'Com gale (sem gale configurado)'}</span>{a.gale.text}</span>
            </dd></div>; })()}
          </dl>
          <div className="mt-auto flex gap-2">
            <Button size="sm" variant="outline" className="flex-1" onClick={() => onEdit(s)}><Pencil className="mr-1 h-3.5 w-3.5" />Editar</Button>
            <Button size="sm" variant="ghost" onClick={() => setDel(s)} aria-label="Excluir"><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        </article>;
      })}</div>}
    <AlertDialog open={bulkDel} onOpenChange={setBulkDel}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Excluir {picked.length} estratégia(s)?</AlertDialogTitle>
          <AlertDialogDescription>As selecionadas serão removidas. O histórico de operações continua salvo.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => { const list = picked; setBulkDel(false); bulk(onDelete, list); }}>Excluir</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Excluir estratégia?</AlertDialogTitle>
          <AlertDialogDescription>“{del?.name}” será removida. O histórico de operações continua salvo.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => { if (del) onDelete(del); setDel(null); }}>Excluir</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}

export function CrashSuggestions({ game, velas, ranges, onSave, strats = [] }: { game: CrashGame; velas: number[]; ranges: CrashRange[]; onSave: (row: CrashStratInput) => void; strats?: CrashStrat[] }) {
  const activeSigs = useMemo(() => new Set(strats.filter((s) => s.active).map((s) => crashStrategySig(s))), [strats]);
  const [target, setTarget] = useState('2.00');
  const t = parseCashOut(target);
  const list = useMemo(() => (t ? suggestCrashStrategies(velas, t, ranges, 6) : []), [velas, t, ranges]);
  return <section className="space-y-3 rounded-2xl border border-border bg-card/80 p-4 sm:p-5">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Sparkles className="h-5 w-5 text-primary" />Sugestão automática</h2>
      <label className="ml-auto flex items-center gap-2 text-sm">Alvo de saída <Input className="w-24 font-mono" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />x</label>
    </div>
    <p className="text-xs text-muted-foreground">Melhores padrões para {CRASH_GAME_LABELS[game]} nas últimas {Math.min(50, velas.length)} velas com esse alvo. Resultado passado não garante resultado futuro.</p>
    {!t ? <p className="text-sm text-muted-foreground">O alvo precisa ser 1.01x ou mais.</p> : velas.length < 10 ? <p className="text-sm text-muted-foreground">Poucas velas para analisar ainda.</p> : list.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum padrão com lucro para esse alvo.</p> :
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((s, i) => {
        const acc = Math.round((100 * s.wins) / s.entries);
        const row: CrashStratInput = { name: `Sugerida ${patternLabel(s.pattern)}`, game, pattern: s.pattern, slots: [{ slot: 0, autoCashOut: t }], stake: 1, gales: 0, gale_multiplier: 2 };
        const already = activeSigs.has(crashStrategySig(row));
        return <article key={i} className="flex flex-col gap-3 rounded-2xl border border-border bg-muted/30 p-4">
          <div className="flex items-center justify-between text-[10px]">
            <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">{CRASH_GAME_LABELS[game]}</span>
            <span className="font-mono text-muted-foreground">Saída {fx(t)}</span>
          </div>
          <PatternChips pattern={s.pattern} />
          <dl className="grid grid-cols-3 gap-2 text-xs">
            <div><dt className="text-muted-foreground">Assertividade</dt><dd className="font-mono font-semibold text-success">{acc}%</dd></div>
            <div><dt className="text-muted-foreground">Acertos</dt><dd className="font-mono font-semibold">{s.wins}/{s.entries}</dd></div>
            <div><dt className="text-muted-foreground">Lucro (R$1)</dt><dd className="font-mono font-semibold text-success">+{money(s.profit)}</dd></div>
          </dl>
          {already && <p className="text-[11px] font-medium text-crash-mid">Esse padrão já está salvo e ativo</p>}
          <Button size="sm" className="mt-auto" onClick={() => onSave(row)}>
            <Save className="mr-1 h-4 w-4" />Salvar estratégia</Button>
        </article>;
      })}</div>}
  </section>;
}

type GenStrat = { id: string; game: string; active: boolean; origin?: string; created_at?: string; updated_at?: string };
/** Status do gerador automático do Crash (criado no servidor a cada vela). */
export function CrashGeneratorStatus({ strats, apOn, apGames, compact = false }: { strats: GenStrat[]; apOn: boolean; apGames: string[]; compact?: boolean }) {
  const auto = strats.filter((s) => s.origin === 'auto');
  const avail = strats.filter((s) => apGames.includes(s.game));
  const live = strats.filter((s) => s.active);
  const newest = auto.reduce((m, s) => Math.max(m, Date.parse(s.created_at ?? '') || 0), 0);
  const st = !apOn ? { t: 'Gerador desligado', c: 'text-muted-foreground', d: 'bg-muted-foreground' }
    : auto.length === 0 ? { t: 'Aguardando dados', c: 'text-crash-mid', d: 'bg-crash-mid' }
    : Date.now() - newest < 60_000 ? { t: 'Criando modelos', c: 'text-primary', d: 'bg-primary' }
    : { t: 'Atualizando', c: 'text-success', d: 'bg-success' };
  return <section className={cn('rounded-2xl border border-border bg-card/80', compact ? 'p-3' : 'p-4')}>
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />Gerador automático</h3>
      <span className={cn('ml-auto inline-flex items-center gap-1.5 text-xs font-semibold', st.c)}>
        <span className={cn('h-2 w-2 rounded-full', st.d, apOn && 'animate-pulse')} />{st.t}</span>
    </div>
    <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
      <div className="rounded-lg bg-muted/40 p-2"><dt className="text-[10px] text-muted-foreground">Disponíveis</dt><dd className="font-mono text-lg font-semibold">{avail.length}</dd></div>
      <div className="rounded-lg bg-muted/40 p-2"><dt className="text-[10px] text-muted-foreground">Em análise agora</dt><dd className="font-mono text-lg font-semibold">{live.length}</dd></div>
      <div className="rounded-lg bg-muted/40 p-2"><dt className="text-[10px] text-muted-foreground">Geradas pela IA</dt><dd className="font-mono text-lg font-semibold text-primary">{auto.length}</dd></div>
    </dl>
    {!compact && <p className="mt-2 text-[11px] text-muted-foreground">Com as estratégias automáticas ligadas, o sistema cria, analisa, liga e troca padrões sozinho a cada vela. As criadas por você nunca são alteradas.</p>}
  </section>;
}
