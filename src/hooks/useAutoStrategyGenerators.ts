import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { AutomatoConfig } from '@/hooks/useAutomato';
import type { AutoMode, BetTargetType } from '@/hooks/useAutoStrategies';
import { explainRealModeError } from '@/lib/realModeErrors';

export interface AutoStrategyGenerator {
  id: string;
  tableName: string;
  demoSelected?: boolean;
  enabled: boolean;
  resultsSinceAnalysis: number;
  analysisInterval: number;
  maxActive: number;
  lastAnalyzedAt: string | null;
  status: string;
  statusMessage: string;
  betTargetType: BetTargetType;
  entryKinds?: string[];
  mode: AutoMode;
}

export function useAutoStrategyGenerators(userId: string | null | undefined, mode: AutoMode) {
  const [generators, setGenerators] = useState<AutoStrategyGenerator[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  // Never present a Real filter as a saved Demo filter (or another user's filter).
  // For an unconfigured mode keep a draft only until its first generator exists.
  const scope = `${userId ?? ''}:${mode}`;
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [loadedScope, setLoadedScope] = useState('');
  const loadRequest = useRef(0);
  const current = loadedScope === scope ? generators.filter(g => g.mode === mode) : [];
  const scopeLoaded = loadedScope === scope && !loading;
  const entryKinds = drafts[scope] ?? (current.find(g => g.enabled) ?? current[0])?.entryKinds ?? [];
  const setDraft = (kinds: string[]) => setDrafts(d => ({...d, [scope]: kinds}));

  const load = useCallback(async () => {
    const request = ++loadRequest.current;
    if (!userId) {
      setGenerators([]);
      setLoadedScope('');
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('iautobet_auto_generators')
      .select('*')
      .eq('user_id', userId)
      .eq('mode', mode)
      .order('updated_at', { ascending: false });

    if (request !== loadRequest.current) return;
    if (!error) {
      setLoadedScope(`${userId}:${mode}`);
      setGenerators((data ?? []).map((row) => ({
        id: row.id,
        tableName: row.table_name,
        enabled: row.enabled,
        demoSelected: (row as typeof row & { demo_selected?: boolean }).demo_selected === true,
        resultsSinceAnalysis: row.results_since_analysis,
        analysisInterval: row.analysis_interval,
        maxActive: row.max_active,
        lastAnalyzedAt: row.last_analyzed_at,
        status: row.status,
        statusMessage: row.status_message,
        betTargetType: row.bet_target_type === 'outside' || row.bet_target_type === 'mixed' ? row.bet_target_type : 'exact_numbers',
        entryKinds: (row as { entry_kinds?: string[] }).entry_kinds ?? [],
        mode: row.mode as AutoMode,
      })));
    }
    setLoading(false);
  }, [mode, userId]);

  useEffect(() => {
    void load();
    if (!userId) return;
    const channel = supabase
      .channel(`autoroleta-generators-${userId}-${mode}`)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'iautobet_auto_generators', 
        filter: `user_id=eq.${userId}` 
      }, (payload) => {
        const newRow = payload.new as any;
        if (newRow && newRow.mode === mode) {
          void load();
        } else if (payload.eventType === 'DELETE') {
          void load();
        }
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load, mode, userId]);

  const enableForTables = useCallback(async (tableNames: string[], initialBalance: number, config: AutomatoConfig, betTargetType: BetTargetType, entryKinds: string[] = []) => {
    if (!userId || tableNames.length === 0) return { ok: false as const, message: 'Escolha pelo menos uma roleta.' };
    setBusy(true);
    const selectedTables = [...new Set(tableNames)];
    const rows = selectedTables.map((tableName) => ({
      user_id: userId,
      table_name: tableName,
      mode,
      enabled: true,
      analysis_interval: 50,
      // Sem teto artificial: o sistema fica livre para manter quantos modelos
      // quiser rodando ao mesmo tempo (limitado só pelo pool real de padrões
      // prontos), em vez de descartar modelos bons só por causa da contagem.
      max_active: 1000,
      window_size: 500,
      initial_balance: initialBalance,
      strategy_config: { ...config, auto_enabled: true } as unknown as Json,
      bet_target_type: betTargetType,
      entry_kinds: entryKinds,
      status: 'waiting',
      status_message: 'Preparando a primeira análise',
      updated_at: new Date().toISOString(),
    }));
    
    const { data, error } = await supabase
      .from('iautobet_auto_generators')
      .upsert(rows, { onConflict: 'user_id,table_name,mode' })
      .select('id');

    if (error) {
      setBusy(false);
      const explained = explainRealModeError(error.message, 'Não foi possível ativar a criação automática.');
      return { ok: false as const, message: `${explained.message} ${explained.action}` };
    }

    const removedGenerators = generators.filter((generator) => !selectedTables.includes(generator.tableName));
    const removedGeneratorIds = removedGenerators.map((generator) => generator.id);
    if (removedGeneratorIds.length > 0) {
      const { error: pauseError } = await supabase
        .from('iautobet_auto_generators')
        .update({
          enabled: false,
          status: 'paused',
          status_message: 'Roleta removida da seleção',
          updated_at: new Date().toISOString(),
        })
        .in('id', removedGeneratorIds)
        .eq('user_id', userId)
        .eq('mode', mode);

      if (pauseError) {
        setBusy(false);
        return { ok: false as const, message: 'Não foi possível atualizar todas as roletas selecionadas.' };
      }

      await supabase.rpc('pause_iautobet_generated_strategies', { p_mode: mode, p_generator_ids: removedGeneratorIds });
    }

    await Promise.all((data ?? []).map((row) => 
      supabase.rpc('run_iautobet_auto_generator', { p_generator_id: row.id, p_reason: 'ativacao_manual' })
    ));
    
    await load();
    setBusy(false);
    return { ok: true as const };
  }, [generators, load, mode, userId]);

  const pauseAll = useCallback(async () => {
    if (!userId) return false;
    setBusy(true);
    const { error } = await supabase
      .from('iautobet_auto_generators')
      .update({ 
        enabled: false, 
        status: 'paused', 
        status_message: 'Geração automática pausada', 
        updated_at: new Date().toISOString() 
      })
      .eq('user_id', userId)
      .eq('mode', mode)
      .eq('enabled', true);

    if (!error) {
      await supabase.rpc('pause_iautobet_generated_strategies', { p_mode: mode });
      await load();
    }
    setBusy(false);
    return !error;
  }, [load, mode, userId]);

  // Mantém os geradores ligados usando os tipos escolhidos e reanalisa já (troca as que ficaram ruins).
  const syncEntryKinds = useCallback(async (entryKinds: string[]) => {
    if (!userId || !scopeLoaded) return false;
    setDraft(entryKinds);
    const { data, error } = await supabase.from('iautobet_auto_generators')
      .update({ entry_kinds: entryKinds, updated_at: new Date().toISOString() })
      .eq('user_id', userId).eq('mode', mode).select('id, enabled');
    if (!error) await Promise.all((data ?? []).filter((row) => row.enabled).map((row) => supabase.rpc('run_iautobet_auto_generator', { p_generator_id: row.id, p_reason: 'tipos_alterados' })));
    await load();
    // Em falha, mantém o rascunho: o fluxo automático não reenvia em loop e a
    // ação explícita continua recebendo false para apresentar o erro.
    if (!error && data?.length) setDrafts(d => {
      if (d[scope] !== entryKinds) return d;
      const next = {...d}; delete next[scope]; return next;
    });
    return !error;
  }, [load, mode, userId, scope, scopeLoaded]);

  return { generators: current, entryKinds, loading, scopeLoaded, busy, enableForTables, pauseAll, syncEntryKinds, reload: load };
}
