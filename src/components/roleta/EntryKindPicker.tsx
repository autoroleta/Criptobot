import { useState } from 'react';
import { Check, CheckCircle2, Lock, Pencil, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export type EntryKind = string;

type Group = 'dozen' | 'column' | 'color' | 'high_low' | 'parity';
const GROUPS: { id: Group; label: string }[] = [
  { id: 'dozen', label: 'Dúzia' },
  { id: 'column', label: 'Coluna' },
  { id: 'color', label: 'Cor' },
  { id: 'high_low', label: 'Alto/Baixo' },
  { id: 'parity', label: 'Par/Ímpar' },
];
const groupLabel = (g: string) => GROUPS.find((x) => x.id === g)?.label ?? g;

export const ENTRY_KIND_OPTIONS: { id: EntryKind; label: string; hint: string }[] = [
  { id: 'single_dozen', label: 'Dúzia única', hint: '12 números' },
  { id: 'single_column', label: 'Coluna única', hint: '12 números' },
  { id: 'single_color', label: 'Cores', hint: 'Vermelho ou preto' },
  { id: 'single_high_low', label: 'Alto/Baixo', hint: '18 números' },
  { id: 'single_parity', label: 'Par/Ímpar', hint: '18 números' },
  { id: 'two_dozens', label: '2 dúzias', hint: '24 números' },
  { id: 'two_columns', label: '2 colunas', hint: '24 números' },
  { id: 'two_dozens_two_columns', label: '2 dúzias + 2 colunas', hint: 'Cobre os dois ao mesmo tempo' },
  { id: 'race_voisins', label: 'Vizinhos do zero', hint: '17 números' },
  { id: 'race_tiers', label: 'Tiers', hint: '12 números' },
  { id: 'race_orphelins', label: 'Orphelins', hint: '8 números' },
  { id: 'race_jeu_zero', label: 'Jeu zéro', hint: '7 números' },
];

const COMBO_RE = /^combo:(dozen|column|color|high_low|parity)\+(dozen|column|color|high_low|parity)$/;
export function comboKind(a: Group, b: Group): EntryKind | null {
  if (a === b) return a === 'dozen' ? 'two_dozens' : a === 'column' ? 'two_columns' : null;
  const [x, y] = [a, b].sort();
  return `combo:${x}+${y}`;
}
// Seleção múltipla: o usuário escolhe o tipo e quantas seleções; a IA escolhe quais pelo backtest. Máx. 30 números cobertos.
export const MAX_COVERED_NUMBERS = 30;
export const MULTI_TYPES: { id: string; label: string; plural: string; size: number }[] = [
  { id: 'number', label: 'Número', plural: 'números', size: 1 },
  { id: 'split', label: 'Cavalo (2 números)', plural: 'cavalos', size: 2 },
  { id: 'street', label: 'Rua (3 números)', plural: 'ruas', size: 3 },
  { id: 'trio', label: 'Trio com zero (3 números)', plural: 'trios', size: 3 },
  { id: 'corner', label: 'Canto (4 números)', plural: 'cantos', size: 4 },
  { id: 'first_four', label: 'Primeiros quatro (0-3)', plural: 'primeiros quatro', size: 4 },
  { id: 'line', label: 'Linha (6 números)', plural: 'linhas', size: 6 },
  { id: 'dozen', label: 'Dúzia (12 números)', plural: 'dúzias', size: 12 },
  { id: 'column', label: 'Coluna (12 números)', plural: 'colunas', size: 12 },
];
const MULTI_AVAILABLE: Record<string, number> = { number: 37, split: 60, street: 12, trio: 2, corner: 22, first_four: 1, line: 11, dozen: 3, column: 3 };
export const multiMaxCount = (type: string) => {
  const t = MULTI_TYPES.find((x) => x.id === type);
  return t ? Math.min(MULTI_AVAILABLE[type], Math.floor(MAX_COVERED_NUMBERS / t.size)) : 0;
};
const MULTI_RE = /^multi:([a-z_]+):(\d+)$/;
export const multiKind = (type: string, count: number) => `multi:${type}:${count}`;
const isMulti = (k: string) => { const m = MULTI_RE.exec(k); return Boolean(m && Number(m[2]) >= 1 && Number(m[2]) <= multiMaxCount(m[1])); };
export function entryKindLabel(k: EntryKind): string {
  const o = ENTRY_KIND_OPTIONS.find((x) => x.id === k);
  if (o) return o.label;
  const mm = MULTI_RE.exec(k);
  if (mm) return `${mm[2]} ${MULTI_TYPES.find((x) => x.id === mm[1])?.plural ?? mm[1]}`;
  const m = COMBO_RE.exec(k);
  return m ? `${groupLabel(m[1])} + ${groupLabel(m[2])}` : k;
}
const isValid = (k: unknown) => typeof k === 'string' && (ENTRY_KIND_OPTIONS.some((o) => o.id === k) || COMBO_RE.test(k) || isMulti(k));

const KEY = 'operai.generator.entryKinds';
export function loadEntryKinds(): EntryKind[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter(isValid) : []; } catch { return []; }
}
export function saveEntryKinds(kinds: EntryKind[]) { localStorage.setItem(KEY, JSON.stringify(kinds)); }

const BASIC_KINDS = new Set(['two_dozens', 'two_columns', 'single_dozen', 'single_column', 'single_color', 'single_high_low', 'single_parity']);

export function EntryKindPicker({ value, onChange, wizard = false, allowedKinds, onLockedKind }: {
  value: EntryKind[]; onChange: (next: EntryKind[]) => void; wizard?: boolean; allowedKinds?: readonly EntryKind[];
  onLockedKind?: (label: string) => void;
}) {
  const [a, setA] = useState<Group>('color');
  const [b, setB] = useState<Group>('dozen');
  // Se já existe uma escolha salva quando o componente nasce (ex.: o usuário
  // mudou de tela e voltou), começa direto na tela "Escolha concluída" em vez
  // de pedir para confirmar de novo -- a escolha em si nunca foi perdida, só
  // esse "done" local resetava a cada montagem, dando a falsa impressão de
  // que era preciso confirmar outra vez.
  const [done, setDone] = useState(() => value.length > 0);
  const finish = () => { setDone(true); toast.success(value.length ? `Pronto! ${value.length} tipo(s) escolhido(s).` : 'Pronto! A IA vai usar o tipo de entrada padrão.'); };
  if (!wizard && done) return <div className="rounded-md border-2 border-primary/60 bg-primary/10 p-3">
    <div className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-foreground">Escolha concluída</p>
      <p className="mt-1 text-sm text-muted-foreground">{value.length ? value.map(entryKindLabel).join(', ') : 'Nenhum tipo marcado: a IA usa o tipo de entrada padrão.'}</p>
      <p className="mt-1 text-xs text-muted-foreground">Sua escolha já está salva. Agora siga para o próximo passo.</p>
    </div></div>
    <button type="button" onClick={() => setDone(false)} className="mt-3 inline-flex h-10 items-center gap-2 rounded-md border border-border bg-background px-4 text-sm font-semibold text-foreground"><Pencil className="h-4 w-4" />Alterar escolha</button>
  </div>;
  const combo = comboKind(a, b);
  const combos = value.filter((k) => COMBO_RE.test(k));
  const selectCls = 'h-10 flex-1 min-w-[120px] rounded-md border border-border bg-background px-2 text-sm text-foreground';
  const options = (list: typeof ENTRY_KIND_OPTIONS) => <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
    {list.map((o) => {
      const locked = wizard && Boolean(allowedKinds && !allowedKinds.includes(o.id));
      const on = !locked && value.includes(o.id);
      return <button key={o.id} type="button" aria-pressed={locked ? undefined : on} disabled={locked && !onLockedKind} onClick={() => {
        if (locked) { onLockedKind?.(o.label); return; }
        onChange(on ? value.filter((k) => k !== o.id) : [...value, o.id]);
      }} className={cn('relative rounded-md border-2 px-3 py-2.5 text-left text-sm transition-colors', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface text-foreground hover:border-primary/60', locked && 'text-muted-foreground')}>
        {on && <Check className="absolute right-2 top-2 h-3.5 w-3.5" aria-hidden />}
        {locked && <><Lock className="absolute right-2 top-2 h-3.5 w-3.5" aria-hidden /><span className="sr-only">Bloqueado no seu acesso: </span></>}
        <span className="block break-words pr-4 font-semibold">{o.label}</span><span className={cn('block text-xs', on ? 'opacity-90' : 'text-muted-foreground')}>{on ? 'Selecionado' : o.hint}</span>
      </button>;
    })}
  </div>;
  const builders = <>
    <div className="mt-3 rounded-md border border-border p-3">
      <p className="text-sm font-semibold text-foreground">Montar combinação</p>
      <p className="mt-0.5 text-xs text-muted-foreground">Ex.: Cor + Dúzia cria entradas como "Vermelho + 2ª dúzia".</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select aria-label="Primeira aposta" className={selectCls} value={a} onChange={(e) => setA(e.target.value as Group)}>{GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
        <span className="text-xs text-muted-foreground">+</span>
        <select aria-label="Segunda aposta" className={selectCls} value={b} onChange={(e) => setB(e.target.value as Group)}>{GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
        <button type="button" disabled={!combo || value.includes(combo)} onClick={() => combo && onChange([...value, combo])}
          className="h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">{combo && value.includes(combo) ? 'Já adicionada' : 'Adicionar'}</button>
      </div>
      {!combo && <p className="mt-1 text-xs text-muted-foreground">Escolha dois tipos diferentes.</p>}
      {combos.length > 0 && <><p className="mt-3 text-xs font-semibold text-foreground">Combinações escolhidas</p><div className="mt-1.5 flex flex-wrap gap-2">
        {combos.map((k) => <span key={k} className="inline-flex items-center gap-2 rounded-full bg-primary py-1.5 pl-3 pr-1.5 text-sm font-semibold text-primary-foreground">
          {entryKindLabel(k)}<button type="button" className="rounded-full p-1 hover:bg-primary-foreground/20" aria-label={`Remover ${entryKindLabel(k)}`} onClick={() => onChange(value.filter((x) => x !== k))}><X className="h-4 w-4" /></button>
        </span>)}
      </div></>}
    </div>
    <MultiBuilder value={value} onChange={onChange} selectCls={selectCls} />
  </>;
  if (wizard) return <div className="space-y-3">
    {allowedKinds && <p className="flex items-start gap-2 text-xs text-muted-foreground"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />Os tipos com cadeado estão disponíveis nos planos Anual e Vitalício.</p>}
    {options(ENTRY_KIND_OPTIONS.filter((option) => BASIC_KINDS.has(option.id)).sort((a, b) => Number(b.id.startsWith('two_')) - Number(a.id.startsWith('two_'))))}
    <details className="rounded-xl border border-border/60 p-3">
      <summary className="cursor-pointer text-sm font-semibold">Mais tipos de entrada {value.some((kind) => !BASIC_KINDS.has(kind)) && <span className="ml-1 text-xs text-muted-foreground">({value.filter((kind) => !BASIC_KINDS.has(kind)).length} selecionados)</span>}</summary>
      <div className="mt-3">
        {!allowedKinds && <OnlySplits value={value} onChange={onChange} />}
        {options(ENTRY_KIND_OPTIONS.filter((option) => !BASIC_KINDS.has(option.id)))}
        {allowedKinds ? <div className="mt-3 space-y-2">
          {[
            { label: 'Só cavalos', hint: 'Escolha quantos pares de números usar por entrada.' },
            { label: 'Montar combinação', hint: 'Combine tipos, como cor + dúzia.' },
            { label: 'Seleção múltipla', hint: 'Escolha quantos números, cavalos, ruas, trios, cantos, primeiros quatro, linhas, dúzias ou colunas usar.' },
          ].map(({ label, hint }) => <button key={label} type="button" disabled={!onLockedKind} onClick={() => onLockedKind?.(label)} className="flex w-full items-start gap-2 rounded-md border border-border p-3 text-left hover:border-primary/60">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span><span className="sr-only">Bloqueado no seu acesso: </span><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
          </button>)}
        </div> : builders}
      </div>
    </details>
  </div>;
  return <div>
    <OnlySplits value={value} onChange={onChange} />
    {options(ENTRY_KIND_OPTIONS)}
    {builders}
    <p className="mt-3 text-xs text-muted-foreground"><b className="text-foreground">Como usar:</b> 1. Toque nos tipos que quer usar. 2. Se quiser, monte uma combinação. 3. Toque em <b className="text-foreground">Concluir escolha</b>.</p>
    <button type="button" onClick={finish} className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-base font-semibold text-primary-foreground"><Check className="h-5 w-5" />Concluir escolha{value.length ? ` (${value.length})` : ''}</button>
    <p className="mt-2 text-xs text-muted-foreground">{value.length ? 'A IA compara os padrões nos resultados anteriores usando apenas os tipos marcados.' : 'Nenhum marcado: a IA usa o tipo de entrada acima.'}</p>
  </div>;
}

function MultiBuilder({ value, onChange, selectCls }: { value: EntryKind[]; onChange: (next: EntryKind[]) => void; selectCls: string }) {
  const [type, setType] = useState('line');
  const max = multiMaxCount(type);
  const [count, setCount] = useState(2);
  const n = Math.max(1, Math.min(max, count || 1));
  const kind = multiKind(type, n);
  const size = MULTI_TYPES.find((t) => t.id === type)?.size ?? 1;
  const chosen = value.filter((k) => MULTI_RE.test(k));
  return <div className="mt-3 rounded-md border border-border p-3">
    <p className="text-sm font-semibold text-foreground">Seleção múltipla</p>
    <p className="mt-0.5 text-xs text-muted-foreground">Escolha o tipo e quantas seleções por estratégia. A IA compara quais seleções usar juntas, mantendo a quantidade que você escolheu. Limite da mesa: até {MAX_COVERED_NUMBERS} números cobertos.</p>
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <select aria-label="Tipo de seleção" className={selectCls} value={type} onChange={(e) => { setType(e.target.value); setCount(Math.min(count, multiMaxCount(e.target.value))); }}>
        {MULTI_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">Quantas
        <input type="number" inputMode="numeric" min={1} max={max} value={n} onChange={(e) => setCount(Number(e.target.value))} aria-label="Quantidade de seleções"
          className="h-10 w-20 rounded-md border border-border bg-background px-2 text-sm text-foreground" />
      </label>
      <button type="button" disabled={value.includes(kind)} onClick={() => onChange([...value, kind])}
        className="h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">{value.includes(kind) ? 'Já adicionada' : 'Adicionar'}</button>
    </div>
    <p className="mt-1 text-xs text-muted-foreground">{n} × {size} = até {n * size} números cobertos (máximo {max} para este tipo).</p>
    {chosen.length > 0 && <><p className="mt-3 text-xs font-semibold text-foreground">Seleções escolhidas</p><div className="mt-1.5 flex flex-wrap gap-2">
      {chosen.map((k) => <span key={k} className="inline-flex items-center gap-2 rounded-full bg-primary py-1.5 pl-3 pr-1.5 text-sm font-semibold text-primary-foreground">
        {entryKindLabel(k)}<button type="button" className="rounded-full p-1 hover:bg-primary-foreground/20" aria-label={`Remover ${entryKindLabel(k)}`} onClick={() => onChange(value.filter((x) => x !== k))}><X className="h-4 w-4" /></button>
      </span>)}
    </div></>}
  </div>;
}

/** Atalho: usar só cavalos. O usuário escolhe quantos; a seleção passa a ter somente esse tipo. */
function OnlySplits({ value, onChange }: { value: EntryKind[]; onChange: (next: EntryKind[]) => void }) {
  const max = multiMaxCount('split');
  const [count, setCount] = useState(13);
  const n = Math.max(1, Math.min(max, count || 1));
  const kind = multiKind('split', n);
  const active = value.length > 0 && value.every((k) => /^multi:split:\d+$/.test(k));
  return <div className={cn('mb-3 rounded-md border-2 p-3', active ? 'border-primary bg-primary/10' : 'border-border')}>
    <p className="text-sm font-semibold text-foreground">Só cavalos</p>
    <p className="mt-0.5 text-xs text-muted-foreground">Aposta em pares de números vizinhos na mesa (paga 17×). Escolha quantos cavalos por entrada; a IA escolhe quais pelo teste nos últimos resultados.</p>
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-xs text-muted-foreground">Quantos cavalos
        <input type="number" inputMode="numeric" min={1} max={max} value={n} onChange={(e) => setCount(Number(e.target.value))} aria-label="Quantidade de cavalos"
          className="h-10 w-20 rounded-md border border-border bg-background px-2 text-sm text-foreground" />
      </label>
      <button type="button" disabled={value.length === 1 && value[0] === kind} onClick={() => { onChange([kind]); toast.success(`Só ${n} cavalos selecionados.`); }}
        className="h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">
        {value.length === 1 && value[0] === kind ? 'Em uso' : 'Usar só cavalos'}</button>
    </div>
    <p className="mt-1 text-xs text-muted-foreground">{n} cavalos = {n * 2} números cobertos (máximo {max}). Os outros tipos marcados são desmarcados.</p>
  </div>;
}
