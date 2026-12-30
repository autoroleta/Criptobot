import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Check, Loader2, Sparkles, Wand2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

type Cat = {
  category: string;
  label: string;
  count: number;
  rec_gale_count: number | null;
  rec_gale_multiplier: number | null;
  rec_stake: number | null;
  rec_cycle_count: number | null;
  orientacoes: string[];
  selected: boolean;
};
type State = {
  mode: string;
  enabled: boolean;
  categories: string[];
  available: Cat[];
  user_config: { gale_count: number; gale_multiplier: number; stake: number; cycle_count: number };
  active_strategies: number;
};

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function SuperIACard({ mode, onChanged }: { mode: 'demo' | 'real'; onChanged?: () => void }) {
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await (supabase as any).rpc('get_super_ia_state', { p_mode: mode });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    setState(data as State);
  }, [mode]);

  useEffect(() => { setLoading(true); void load(); }, [load]);

  const commit = useCallback(async (enabled: boolean, categories: string[]) => {
    setSaving(true);
    // atualização otimista
    setState((s) => (s ? { ...s, enabled, categories, available: s.available.map((c) => ({ ...c, selected: categories.includes(c.category) })) } : s));
    const { error } = await (supabase as any).rpc('super_ia_set_for_user', { p_mode: mode, p_enabled: enabled, p_categories: categories });
    setSaving(false);
    if (error) { toast.error(error.message); void load(); return; }
    await load();
    onChanged?.();
  }, [load, mode, onChanged]);

  const toggleEnabled = (v: boolean) => { if (!state) return; void commit(v, state.categories); };
  const toggleCat = (cat: string) => {
    if (!state) return;
    const set = new Set(state.categories);
    set.has(cat) ? set.delete(cat) : set.add(cat);
    void commit(state.enabled, Array.from(set));
  };

  const applyRecommended = async () => {
    setApplying(true);
    const { error } = await (supabase as any).rpc('super_ia_apply_recommended', { p_mode: mode });
    setApplying(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Config recomendada aplicada à sua gestão.');
    await load();
    onChanged?.();
  };

  // aviso de proteção: categorias escolhidas que pedem gale maior que o do usuário
  const warnings = useMemo(() => {
    if (!state) return [] as { label: string; recGale: number; recMult: number | null }[];
    const ug = state.user_config.gale_count ?? 0;
    const um = state.user_config.gale_multiplier ?? 0;
    return state.available
      .filter((c) => c.selected)
      .filter((c) => (c.rec_gale_count != null && c.rec_gale_count > ug) || (c.rec_gale_multiplier != null && c.rec_gale_multiplier > um))
      .map((c) => ({ label: c.label, recGale: c.rec_gale_count ?? ug, recMult: c.rec_gale_multiplier }));
  }, [state]);

  if (loading) {
    return (
      <section className="rounded-[var(--radius-card)] bg-surface p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando Super I.A…</div>
      </section>
    );
  }
  if (!state || state.available.length === 0) return null; // nada publicado ainda

  return (
    <section className="overflow-hidden rounded-[var(--radius-card)] bg-surface">
      <div className="flex flex-col gap-4 p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-primary/15"><Sparkles className="h-4 w-4 text-primary" /></span>
              <h2 className="font-display text-lg font-semibold">Super I.A</h2>
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] uppercase text-muted-foreground">{mode === 'demo' ? 'Demo' : 'Real'}</span>
            </div>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Nossas melhores estratégias, curadas e prontas. Ative, escolha no que quer operar e a Super I.A cuida do resto
              com a sua gestão. {state.enabled && state.active_strategies > 0 && <span className="text-foreground">{state.active_strategies} modelo(s) em operação.</span>}
            </p>
          </div>
          <Switch checked={state.enabled} disabled={saving} onCheckedChange={toggleEnabled} aria-label="Ativar Super I.A" />
        </div>

        {state.enabled && (
          <>
            <div>
              <p className="mb-2 text-sm font-medium">Operar em</p>
              <div className="flex flex-wrap gap-2">
                {state.available.map((c) => (
                  <button key={c.category} type="button" disabled={saving} onClick={() => toggleCat(c.category)}
                    className={cn('inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                      c.selected ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface-muted/40 text-muted-foreground hover:text-foreground')}>
                    {c.selected && <Check className="h-3.5 w-3.5" />}{c.label}
                    <span className="text-[11px] opacity-70">{c.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {warnings.length > 0 && (
              <div className="rounded-xl border border-warning/40 bg-warning/10 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-warning"><AlertTriangle className="h-4 w-4" /> Atenção à proteção (gale)</div>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Categorias como dúzias e colunas pagam menos que cores. Com o gale atual ({state.user_config.gale_count}
                  {state.user_config.gale_multiplier ? ` × ${state.user_config.gale_multiplier}` : ''}) uma recuperação pode
                  terminar no negativo em: {warnings.map((w) => w.label).join(', ')}. Recomendado: gale {Math.max(...warnings.map((w) => w.recGale))}
                  {warnings.some((w) => w.recMult) ? ` e multiplicador ${Math.max(...warnings.filter((w) => w.recMult).map((w) => w.recMult as number))}` : ''}.
                </p>
              </div>
            )}

            {state.available.some((c) => c.selected && c.orientacoes.length > 0) && (
              <div className="space-y-2">
                {state.available.filter((c) => c.selected && c.orientacoes.length > 0).map((c) => (
                  <div key={c.category} className="rounded-xl bg-surface-muted/40 p-3.5 text-sm">
                    <p className="font-medium">{c.label}</p>
                    <ul className="mt-1 space-y-0.5 text-muted-foreground">
                      {c.orientacoes.map((o, i) => <li key={i}>• {o}</li>)}
                    </ul>
                    {(c.rec_gale_count != null || c.rec_stake != null) && (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Config sugerida:{c.rec_stake != null ? ` entrada ${brl(c.rec_stake)}` : ''}{c.rec_gale_count != null ? ` · gale ${c.rec_gale_count}` : ''}
                        {c.rec_gale_multiplier != null ? ` × ${c.rec_gale_multiplier}` : ''}{c.rec_cycle_count != null ? ` · ${c.rec_cycle_count} ciclo(s)` : ''}
                      </p>
                    )}
                  </div>
                ))}
                <Button variant="secondary" size="sm" disabled={applying} onClick={() => void applyRecommended()}>
                  {applying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} Aplicar config recomendada
                </Button>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              A gestão (entrada, gale, ciclo, stop win e stop loss) é a sua, configurada na aba Gestão. A Super I.A só decide a hora de entrar.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
