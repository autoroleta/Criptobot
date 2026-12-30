import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Info } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { DEFAULT_ENTRY_CONDITION, MANUAL_MISSING_MESSAGE, buildManualGrid, manualMaxCost, mergeManualSteps, missingManualSteps, type ManualStep, hasEntryRules, rowToConfig, validateEntryCondition, type EntryConditionConfig, type StakeMode } from '@/lib/entryConditions';
import type { AutoMode } from '@/hooks/useAutoStrategies';
import { formatBRL as brl } from '@/lib/automatoFormat';

type Scope = 'global' | 'strategy';
const FIELDS = Object.keys(DEFAULT_ENTRY_CONDITION) as (keyof EntryConditionConfig)[];
const pick = (row: Record<string, unknown> | null) => (row ? rowToConfig(Object.fromEntries(FIELDS.map((k) => [k, row[k]])) as Partial<EntryConditionConfig>) : null);

type StrategyInfo = { id: string; name: string; chips: number; ownManagement: boolean; gales: number; cycles: number; betItems?: unknown[] };
const errorMessage = (error: unknown) => {
  const code = (error as { code?: string } | null)?.code;
  if (code === '42501') return 'Seu acesso não permitiu esta alteração. Entre novamente e tente salvar; se continuar, fale com o suporte.';
  if (code === 'PGRST301' || code === 'PGRST302' || code === 'PGRST303') return 'Sua sessão expirou. Entre novamente para continuar.';
  if (code === '23505') return 'A configuração foi alterada em outra sessão. Reabra esta tela antes de tentar novamente.';
  if (code === '23503') return 'A estratégia não está mais disponível. Atualize a página e escolha outra estratégia.';
  if (code === '23514') return 'Confira os valores e limites da configuração antes de tentar novamente.';
  if (code === '57014') return 'O servidor demorou para responder. Aguarde alguns segundos e tente novamente.';
  return 'Verifique sua conexão e tente novamente. Se o problema continuar, fale com o suporte.';
};

export function EntryConditionsPanel({ userId, mode, strategies, globalCounts }: { userId: string; mode: AutoMode; strategies: StrategyInfo[]; globalCounts: { gales: number; cycles: number } }) {
  const [savedSteps, setSavedSteps] = useState<ManualStep[]>([]);
  const [edits, setEdits] = useState<Record<string, number | null>>({});
  const [scope, setScope] = useState<Scope>('global');
  const [strategyId, setStrategyId] = useState<string>('');
  const [cfg, setCfg] = useState<EntryConditionConfig>(DEFAULT_ENTRY_CONDITION);
  const [globalCfg, setGlobalCfg] = useState<EntryConditionConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [reload, setReload] = useState(0);
  const contextKey = `${userId}:${mode}:${scope}:${strategyId}:${reload}`;
  const currentContext = useRef(contextKey);
  currentContext.current = contextKey;
  const [loadState, setLoadState] = useState<{ key: string; status: 'loading' | 'ready' | 'error'; message?: string }>({ key: '', status: 'loading' });
  const ready = loadState.key === contextKey && loadState.status === 'ready';
  const loadError = loadState.key === contextKey && loadState.status === 'error' ? loadState.message : null;

  useEffect(() => {
    if (scope === 'strategy' && !strategyId && strategies[0]) setStrategyId(strategies[0].id);
  }, [scope, strategyId, strategies]);

  useEffect(() => {
    let off = false;
    setLoadState({ key: contextKey, status: 'loading' });
    setEdits({});
    setSavedSteps([]);
    setCfg(DEFAULT_ENTRY_CONDITION);
    setGlobalCfg(null);
    void (async () => {
      try {
        const { data: g, error: globalError } = await supabase.from('iautobet_entry_conditions').select('*').eq('user_id', userId).eq('mode', mode).eq('scope', 'global').maybeSingle();
        if (globalError) throw globalError;
        if (off) return;
        let row = scope === 'global' ? g : null;
        if (scope === 'strategy' && strategyId) {
          const { data, error } = await supabase.from('iautobet_entry_conditions').select('*').eq('user_id', userId).eq('scope', 'strategy').eq('strategy_id', strategyId).maybeSingle();
          if (error) throw error;
          if (off) return;
          row = data;
        }
        const steps: ManualStep[] = [];
        if (row) {
          // Up to 51 series × 51 attempts: paginate below the API row limit.
          for (let offset = 0; ; offset += 500) {
            const { data, error } = await supabase.from('iautobet_manual_progression_steps')
              .select('cycle_index, step_index, step_type, value').eq('condition_id', row.id)
              .order('cycle_index').order('step_index').range(offset, offset + 499);
            if (error) throw error;
            if (off) return;
            steps.push(...(data ?? []).map((r) => ({ cycle: r.cycle_index, step: r.step_index, type: r.step_type as ManualStep['type'], value: Number(r.value) })));
            if (!data || data.length < 500) break;
          }
        }
        if (off) return;
        setGlobalCfg(pick(g as Record<string, unknown> | null));
        setCfg(pick(row as Record<string, unknown> | null) ?? DEFAULT_ENTRY_CONDITION);
        setSavedSteps(steps);
        setLoadState({ key: contextKey, status: 'ready' });
      } catch (error) {
        if (!off) setLoadState({ key: contextKey, status: 'error', message: `Não foi possível carregar a configuração completa. ${errorMessage(error)}` });
      }
    })();
    return () => { off = true; };
  }, [userId, mode, scope, strategyId, contextKey]);

  const target = scope === 'strategy' ? strategies.find((x) => x.id === strategyId) : null;
  const scopeStrategies = scope === 'strategy' ? (target ? [target] : []) : strategies.filter((x) => !x.ownManagement);
  const counts = target && target.ownManagement ? { gales: target.gales, cycles: target.cycles } : globalCounts;
  const maxChips = Math.max(1, ...scopeStrategies.map((x) => x.chips));

  // The engine uses level 0 for the initial series, then up to 50 restarts.
  const manualCycleCount = Math.max(0, counts.cycles) + 1;
  const grid = buildManualGrid(manualCycleCount, counts.gales, savedSteps).map((g) => (`${g.cycle}:${g.step}` in edits ? { ...g, value: edits[`${g.cycle}:${g.step}`] } : g));

  const manual = cfg.stake_management_mode === 'manual';
  const missing = manual ? missingManualSteps(grid) : [];
  const maxCost = manual ? manualMaxCost(grid, maxChips) : null;

  const set = (k: keyof EntryConditionConfig, v: EntryConditionConfig[keyof EntryConditionConfig]) => {
    if (ready && !savingRef.current && (scope === 'global' || target)) setCfg((c) => ({ ...c, [k]: v }));
  };
  const errors = [...validateEntryCondition(cfg), ...(cfg.enabled && missing.length ? [MANUAL_MISSING_MESSAGE] : [])];
  const overriding = scope === 'strategy' && (hasEntryRules(cfg) || (cfg.enabled && cfg.stake_management_mode !== 'default'));

  const save = async () => {
    if (savingRef.current || !ready || (scope === 'strategy' && !target)) return;
    if (errors.length) { toast.error(errors[0]); return; }
    savingRef.current = true;
    setSaving(true);
    let conditionSaved = false;
    try {
      const payload = { ...cfg, after_green: false, after_red: false, user_id: userId, mode, scope, strategy_id: scope === 'strategy' ? strategyId : null };
      let existing = supabase.from('iautobet_entry_conditions').select('id').eq('user_id', userId).eq('scope', scope);
      existing = scope === 'global' ? existing.eq('mode', mode) : existing.eq('strategy_id', strategyId);
      const { data: row, error: lookupError } = await existing.maybeSingle();
      if (lookupError) throw lookupError;
      if (currentContext.current !== contextKey) return;
      const res = row
        ? await supabase.from('iautobet_entry_conditions').update(payload).eq('id', row.id).eq('user_id', userId).select('id').single()
        : await supabase.from('iautobet_entry_conditions').insert(payload).select('id').single();
      if (res.error) throw res.error;
      if (!res.data) throw new Error('A gravação não retornou a configuração.');
      conditionSaved = true;
      if (manual) {
        const conditionId = res.data.id;
        const rows = grid.filter((g) => g.value != null).map((g) => ({ condition_id: conditionId, user_id: userId, cycle_index: g.cycle, step_index: g.step, step_type: g.type, value: g.value as number }));
        if (rows.length) {
          const { error } = await supabase.from('iautobet_manual_progression_steps').upsert(rows, { onConflict: 'condition_id,cycle_index,step_index' });
          if (error) throw error;
        }
      }
      if (currentContext.current === contextKey) {
        if (manual) { setSavedSteps(mergeManualSteps(savedSteps, grid)); setEdits({}); }
        if (scope === 'global') setGlobalCfg(cfg);
      }
      toast.success(`Condição de Entrada salva (${mode === 'demo' ? 'Demo' : 'Real'}).`);
    } catch (error) {
      const prefix = conditionSaved ? 'A condição foi salva, mas a Progressão Manual não foi concluída. Tente salvar novamente.' : 'Não foi possível salvar a Condição de Entrada.';
      toast.error(`${prefix} ${errorMessage(error)}`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const Toggle = ({ k, label, children }: { k: keyof EntryConditionConfig; label: string; children?: React.ReactNode }) => (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/50 px-4 py-3">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-3">{children}<Switch checked={Boolean(cfg[k])} onCheckedChange={(v) => set(k, v as never)} /></div>
    </div>
  );

  const stakeOptions: { id: StakeMode; label: string; desc: string }[] = [
    { id: 'default', label: 'Gestão padrão atual', desc: 'Usa a gestão global ou individual já configurada.' },
    { id: 'manual', label: 'Progressão Manual', desc: 'Você define o valor de cada entrada e gale, por ciclo.' },
  ];

  return <section className="mx-auto max-w-4xl space-y-6 pb-28">
    <div>
      <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Condição de Entrada</h1>
      <p className="mt-1 text-sm text-muted-foreground">Defina quando uma estratégia pode operar e como o valor de cada entrada será calculado.</p>
    </div>

    <fieldset disabled={saving} className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex rounded-full bg-surface-muted p-1 w-fit">
        {(['global', 'strategy'] as Scope[]).map((s) => <Button key={s} size="sm" variant={scope === s ? 'default' : 'ghost'} className="h-8 rounded-full px-4" onClick={() => setScope(s)}>{s === 'global' ? 'Global' : 'Por Estratégia'}</Button>)}
      </div>
      {scope === 'strategy' && <Select value={strategyId} disabled={saving} onValueChange={setStrategyId}>
        <SelectTrigger className="w-full sm:w-72"><SelectValue placeholder="Escolha a estratégia" /></SelectTrigger>
        <SelectContent>{strategies.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
      </Select>}
    </fieldset>

    {loadError ? <div role="alert" className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
      <p>{loadError}</p>
      <Button variant="outline" size="sm" onClick={() => setReload((value) => value + 1)}>Tentar carregar novamente</Button>
    </div> : !ready && <p role="status" className="text-sm text-muted-foreground">Carregando configuração e etapas…</p>}
    {scope === 'strategy' && !target && <p className="text-sm text-muted-foreground">Escolha uma estratégia disponível para configurar.</p>}

    <fieldset disabled={!ready || saving || (scope === 'strategy' && !target)} aria-busy={!ready && !loadError} className={cn('min-w-0 space-y-6', (!ready || saving) && 'opacity-60')}>
    {scope === 'strategy' && (overriding
      ? <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm"><Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />Esta estratégia possui configuração própria e não está usando a configuração global.</div>
      : <div className="flex items-start gap-2 rounded-xl border border-border bg-surface-muted/40 p-3 text-sm text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0" />{hasEntryRules(globalCfg) ? 'Esta estratégia está usando a configuração global.' : 'Sem configuração ativa: a estratégia funciona como hoje.'}</div>)}

    <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4">
      <div><p className="font-medium">Ativar configuração</p><p className="text-xs text-muted-foreground">Desligado, tudo continua funcionando como hoje.</p></div>
      <Switch checked={cfg.enabled} onCheckedChange={(v) => set('enabled', v)} />
    </div>

    <div className={cn('space-y-6', !cfg.enabled && 'pointer-events-none opacity-50')}>
      <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Condições de Entrada</h2>
        <Toggle k="after_x_greens_enabled" label="Entrar após Greens"><Input type="number" min={1} max={50} className="h-8 w-20" value={cfg.after_x_greens} onChange={(e) => set('after_x_greens', Math.min(50, Math.max(1, Math.round(Number(e.target.value) || 1))))} /></Toggle>
        <Toggle k="after_x_losses_enabled" label="Entrar após Reds"><Input type="number" min={1} max={50} className="h-8 w-20" value={cfg.after_x_losses} onChange={(e) => set('after_x_losses', Math.min(50, Math.max(1, Math.round(Number(e.target.value) || 1))))} /></Toggle>
      </div>

      <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Filtro de Assertividade</h2><Switch checked={cfg.accuracy_filter_enabled} onCheckedChange={(v) => set('accuracy_filter_enabled', v)} /></div>
        <div className={cn('grid gap-3 sm:grid-cols-3', !cfg.accuracy_filter_enabled && 'opacity-50')}>
          <div><Label>Ação</Label><Select value={cfg.accuracy_action} onValueChange={(v) => set('accuracy_action', v as never)}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="activate">Ativar entradas</SelectItem><SelectItem value="deactivate">Desativar entradas</SelectItem></SelectContent></Select></div>
          <div><Label>Condição</Label><Select value={cfg.accuracy_operator} onValueChange={(v) => set('accuracy_operator', v as never)}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="above">Acima de</SelectItem><SelectItem value="below">Abaixo de</SelectItem></SelectContent></Select></div>
          <div><Label>Percentual (%)</Label><Input type="number" min={0} max={100} className="mt-1" value={cfg.accuracy_threshold} onChange={(e) => set('accuracy_threshold', Number(e.target.value))} /></div>
        </div>
        <p className="text-xs text-muted-foreground">{cfg.accuracy_action === 'activate' ? 'Ativar' : 'Desativar'} entradas quando assertividade estiver {cfg.accuracy_operator === 'above' ? 'acima' : 'abaixo'} de {cfg.accuracy_threshold}%.</p>
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Gerenciamento de Valores</h2>
        <p className="text-xs text-muted-foreground">Masaniello e Progressão Manual mudam somente o valor da entrada. Stops, gales, ciclos e apostas continuam iguais.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {stakeOptions.map((o) => <button key={o.id} type="button" onClick={() => set('stake_management_mode', o.id)} className={cn('rounded-xl border p-4 text-left transition-colors', cfg.stake_management_mode === o.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-surface-muted/50')}><p className="text-sm font-medium">{o.label}</p><p className="mt-1 text-xs text-muted-foreground">{o.desc}</p></button>)}
        </div>
        {manual && <div className="space-y-4 pt-2">
          <p className="text-xs text-muted-foreground">Série inicial + {counts.cycles} recomeço(s) e {counts.gales} gale(s) por série, conforme a gestão {target?.ownManagement ? 'da estratégia' : 'global'}. O valor é por ficha: apostas com várias fichas mantêm suas quantidades.</p>
          {Array.from({ length: manualCycleCount }, (_, ci) => ci + 1).map((cycle) => <div key={cycle} className="rounded-xl bg-surface-muted/40 p-3">
            <p className="mb-2 text-sm font-medium">Ciclo {cycle}</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {grid.filter((g) => g.cycle === cycle).map((g) => <div key={g.step}>
                <Label className="text-xs">{g.step === 0 ? 'Entrada inicial' : `Gale ${g.step}`} (R$)</Label>
                <Input type="number" min={0.1} step={0.1} inputMode="decimal" className={cn('mt-1', g.value == null && 'border-warning/60')} value={g.value ?? ''}
                  onChange={(e) => { const v = e.target.value === '' ? null : Number(e.target.value); setEdits((cur) => ({ ...cur, [`${g.cycle}:${g.step}`]: v })); }} />
              </div>)}
            </div>
          </div>)}
          <p className="text-sm">Custo máximo potencial da sequência: <span className="font-semibold">{maxCost == null ? '—' : brl(maxCost)}</span>{maxChips > 1 && <span className="text-xs text-muted-foreground"> ({maxChips} fichas por entrada)</span>}</p>
          {missing.length > 0 && <p className="text-xs text-warning">{MANUAL_MISSING_MESSAGE}</p>}
        </div>}
      </div>
    </div>

    {ready && errors.length > 0 && <ul className="space-y-1 text-sm text-destructive">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
    </fieldset>
    <div className="flex justify-end pr-20 sm:pr-32"><Button onClick={() => void save()} disabled={!ready || saving || errors.length > 0 || (scope === 'strategy' && !target)}>{saving ? 'Salvando…' : 'Salvar'}</Button></div>
  </section>;
}
