import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const CATEGORIES: [string, string][] = [
  ['cores', 'Cores (vermelho/preto)'],
  ['duzias', 'Dúzias'],
  ['colunas', 'Colunas'],
  ['par_impar', 'Par / Ímpar'],
  ['alto_baixo', 'Alto / Baixo'],
  ['numeros', 'Números'],
  ['combinada', 'Combinada (mistura categorias)'],
];
const CAT_LABEL = Object.fromEntries(CATEGORIES) as Record<string, string>;

type RecConfig = { stake?: number; gale_count?: number; gale_multiplier?: number; cycle_count?: number; cycle_multiplier?: number };
interface Markable {
  strategy_id: string;
  name: string;
  mode: string;
  bet_target_type: string;
  bet_items: Array<{ key?: string; label?: string }> | null;
  updated_at: string;
  suggested_category: string;
  in_catalog: boolean;
  category: string | null;
  orientacao: string | null;
  recommended_config: RecConfig | null;
  modes: string[] | null;
  active: boolean | null;
}
interface Draft {
  category: string;
  orientacao: string;
  demo: boolean;
  real: boolean;
  active: boolean;
  rec: RecConfig;
}

const betSummary = (items: Markable['bet_items']): string => {
  if (!Array.isArray(items) || items.length === 0) return '—';
  const labels = items.map((i) => i.label || (i.key || '').replace(/^choice:/, '').replace(/_/g, ' ')).filter(Boolean);
  const shown = labels.slice(0, 4).join(', ');
  return labels.length > 4 ? `${shown} +${labels.length - 4}` : shown || '—';
};
const num = (v: string): number | undefined => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
const draftFrom = (s: Markable): Draft => ({
  category: s.category || s.suggested_category || 'combinada',
  orientacao: s.orientacao || '',
  demo: s.modes ? s.modes.includes('demo') : true,
  real: s.modes ? s.modes.includes('real') : true,
  active: s.active ?? true,
  rec: { ...(s.recommended_config || {}) },
});

export function SuperIAAdmin() {
  const [rows, setRows] = useState<Markable[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const load = useCallback(async (q?: string) => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc('admin_super_ia_markable', { p_search: q?.trim() || null });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    const list: Markable[] = Array.isArray(data) ? data : [];
    setRows(list);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of list) if (!next[s.strategy_id]) next[s.strategy_id] = draftFrom(s);
      return next;
    });
  }, []);

  useEffect(() => { void load(); }, [load]);

  const marked = useMemo(() => rows.filter((r) => r.in_catalog), [rows]);
  const patchDraft = (id: string, p: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...p } }));
  const patchRec = (id: string, p: Partial<RecConfig>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], rec: { ...d[id].rec, ...p } } }));

  const save = async (s: Markable) => {
    const d = drafts[s.strategy_id];
    if (!d) return;
    const modes = [d.demo && 'demo', d.real && 'real'].filter(Boolean) as string[];
    if (modes.length === 0) return toast.error('Marque pelo menos um modo (demo/real).');
    setBusy(s.strategy_id);
    const rec: RecConfig = {};
    (['stake', 'gale_count', 'gale_multiplier', 'cycle_count', 'cycle_multiplier'] as const).forEach((k) => {
      if (d.rec[k] !== undefined && d.rec[k] !== null && !Number.isNaN(d.rec[k])) rec[k] = d.rec[k];
    });
    const { error } = await (supabase as any).rpc('admin_super_ia_set', {
      p_strategy_id: s.strategy_id, p_category: d.category, p_orientacao: d.orientacao.trim() || null,
      p_recommended_config: rec, p_modes: modes, p_active: d.active,
    });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success(s.in_catalog ? 'Super I.A atualizada.' : 'Marcada como Super I.A.');
    setOpenId(null);
    void load(search);
  };

  const remove = async (s: Markable) => {
    setBusy(s.strategy_id);
    const { error } = await (supabase as any).rpc('admin_super_ia_remove', { p_strategy_id: s.strategy_id });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success('Removida da Super I.A.');
    void load(search);
  };

  const Editor = ({ s }: { s: Markable }) => {
    const d = drafts[s.strategy_id];
    if (!d) return null;
    return (
      <div className="mt-3 space-y-4 rounded-lg border border-border/60 bg-muted/20 p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Categoria (o que o cliente escolhe)</Label>
            <Select value={d.category} onValueChange={(v) => patchDraft(s.strategy_id, { category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Sugestão automática: {CAT_LABEL[s.suggested_category] ?? s.suggested_category}</p>
          </div>
          <div className="space-y-1.5">
            <Label>Opera em</Label>
            <div className="flex items-center gap-4 pt-1.5">
              <label className="flex items-center gap-2 text-sm"><Switch checked={d.demo} onCheckedChange={(v) => patchDraft(s.strategy_id, { demo: v })} /> Demo</label>
              <label className="flex items-center gap-2 text-sm"><Switch checked={d.real} onCheckedChange={(v) => patchDraft(s.strategy_id, { real: v })} /> Real</label>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Orientação para o cliente</Label>
          <Textarea rows={2} value={d.orientacao} placeholder="Ex.: ideal usar gale 2 e multiplicador 2.2. Entradas de 2 dúzias + 2 colunas exigem gale mais alto que cores."
            onChange={(e) => patchDraft(s.strategy_id, { orientacao: e.target.value })} />
        </div>

        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Config recomendada (base do aviso de proteção)</Label>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {([['stake', 'Entrada (R$)'], ['gale_count', 'Gales'], ['gale_multiplier', 'Mult. gale'], ['cycle_count', 'Ciclos'], ['cycle_multiplier', 'Mult. ciclo']] as const).map(([k, lbl]) => (
              <div key={k} className="space-y-1">
                <Label className="text-xs">{lbl}</Label>
                <Input inputMode="decimal" value={d.rec[k] ?? ''} onChange={(e) => patchRec(s.strategy_id, { [k]: num(e.target.value) })} />
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">O cliente é avisado quando o gale dele for menor que o recomendado para a categoria escolhida.</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-sm"><Switch checked={d.active} onCheckedChange={(v) => patchDraft(s.strategy_id, { active: v })} /> Disponível para os clientes</label>
          <div className="flex items-center gap-2">
            {s.in_catalog && <Button variant="ghost" size="sm" className="text-destructive" disabled={busy === s.strategy_id} onClick={() => remove(s)}>Remover</Button>}
            <Button size="sm" disabled={busy === s.strategy_id} onClick={() => save(s)}>
              {busy === s.strategy_id ? <Loader2 className="h-4 w-4 animate-spin" /> : s.in_catalog ? 'Salvar' : 'Marcar como Super I.A'}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const Row = ({ s }: { s: Markable }) => {
    const open = openId === s.strategy_id;
    return (
      <div className="rounded-xl border border-border/60 bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-medium">{s.name}</span>
              <Badge variant="outline" className="uppercase">{s.mode}</Badge>
              {s.in_catalog && <Badge className="gap-1 bg-primary/15 text-primary"><Sparkles className="h-3 w-3" />{CAT_LABEL[s.category || ''] ?? 'Super I.A'}{s.active === false ? ' · oculta' : ''}</Badge>}
            </div>
            <p className="mt-1 truncate text-sm text-muted-foreground">Opera em: {betSummary(s.bet_items)}</p>
          </div>
          <Button variant={open ? 'secondary' : s.in_catalog ? 'outline' : 'default'} size="sm" onClick={() => setOpenId(open ? null : s.strategy_id)}>
            {open ? 'Fechar' : s.in_catalog ? 'Editar' : 'Marcar'}
          </Button>
        </div>
        {open && <Editor s={s} />}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <div className="flex items-center gap-2 font-medium"><Sparkles className="h-4 w-4 text-primary" /> Super I.A</div>
        <p className="mt-1 text-sm text-muted-foreground">
          Marque aqui as estratégias criadas na sua conta que vão virar Super I.A. Só as marcadas chegam ao cliente,
          agrupadas por categoria. O cliente escolhe a categoria e opera com a config dele — nunca vê o padrão usado.
        </p>
        {marked.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{marked.length} estratégia(s) na Super I.A.</p>}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Buscar estratégia pelo nome…" value={search}
            onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void load(search); }} />
          {search && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={() => { setSearch(''); void load(''); }}><X className="h-4 w-4" /></button>}
        </div>
        <Button variant="outline" size="icon" onClick={() => void load(search)} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Nenhuma estratégia manual encontrada na conta da biblioteca.</p>
      ) : (
        <div className="space-y-3">{rows.map((s) => <Row key={s.strategy_id} s={s} />)}</div>
      )}
    </div>
  );
}
