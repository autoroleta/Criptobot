import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { AutomatoConfig } from '@/hooks/useAutomato';
import { AUTOMATIC_STRATEGY_PUBLIC_DESCRIPTION, automaticStrategyPublicName } from '@/lib/autoStrategyPublicIdentity';

export type AutoMode = 'demo' | 'real';
export type ReadingMode = 'repetition' | 'absence' | 'sequence';
export type BetTargetType = 'outside' | 'exact_numbers' | 'mixed';
export type ManagementScope = 'global' | 'individual';
export type StrategyItem = { key: string; label: string; numbers: number[] };

export interface AutoStrategy {
  id: string;
  name: string;
  publicDescription: string;
  mode: AutoMode;
  readingMode: ReadingMode;
  readingCount: number;
  readingItems: StrategyItem[];
  betItems: StrategyItem[];
  betTargetType: BetTargetType;
  tableNames: string[];
  house: string;
  config: AutomatoConfig;
  managementScope: ManagementScope;
  initialBalance: number;
  currentBalance: number;
  sessionProfit: number;
  active: boolean;
  ready: boolean;
  origin: 'manual' | 'automatic';
  lifecycle: 'active' | 'retired' | 'archived';
  generatorId: string | null;
  sourceDemoStrategyId?: string | null;
  /** Real only: blocked because its type is not allowed by the Real engine of its table. */
  kindBlocked?: boolean;
  /** True when this strategy was created by clicking "Usar esta estratégia" in the community live ranking. */
  importedFromRanking?: boolean;
  updatedAt: string;
}

export interface StrategyActivity {
  id: string;
  operation_id: string | null;
  strategy_id: string;
  table_name: string;
  mode: AutoMode;
  kind: string;
  message: string;
  stage: string | null;
  stake: number | null;
  profit: number | null;
  balance: number | null;
  event_seq: number | null;
  hit_number?: number | null;
  meta?: { zero_protection_stake?: number | null; cycle_level?: number; cycle_scope?: 'strategy' | 'global'; cycle_source?: string; audit_source?: string; financial?: boolean; balance_before?: number | null; balance_after?: number | null; balance_confirmed?: boolean; financial_inconsistency?: boolean; result_id?: string | null; signal_id?: string | null } | null;
  created_at: string;
}

type StrategyDraft = Omit<AutoStrategy, 'id' | 'publicDescription' | 'currentBalance' | 'sessionProfit' | 'updatedAt' | 'origin' | 'lifecycle' | 'generatorId' | 'sourceDemoStrategyId' | 'kindBlocked' | 'ready'> & { id?: string; ready?: boolean };

const asItems = (value: Json): StrategyItem[] => Array.isArray(value)
  ? value.filter((item): item is StrategyItem => Boolean(item && typeof item === 'object' && !Array.isArray(item) && typeof item.key === 'string' && typeof item.label === 'string' && Array.isArray(item.numbers)))
  : [];

const asConfig = (value: Json): AutomatoConfig => value as unknown as AutomatoConfig;

const asRows = <T,>(value: Json | null): T[] => Array.isArray(value) ? value as T[] : [];

type PublicStrategyRow = {
  id: string; name: string; public_description?: string; mode: string; reading_mode?: string | null; reading_count?: number | null;
  reading_items: Json; bet_items: Json; bet_target_type: string; table_names: string[]; house: string; config: Json;
  management_scope: string; initial_balance: number; current_balance: number; session_profit: number; active: boolean; ready: boolean;
  origin: string; lifecycle: string; generator_id: string | null; source_demo_strategy_id?: string | null; kind_blocked?: boolean; ranking_import_signature?: string | null; updated_at: string;
};

export function useAutoStrategies(userId: string | null | undefined, mode: AutoMode) {
  const [strategies, setStrategies] = useState<AutoStrategy[]>([]);
  const [activity, setActivity] = useState<StrategyActivity[]>([]);
  const [reportActivity, setReportActivity] = useState<StrategyActivity[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const activityLoadingRef = useRef(false);
  const activityLimit = mode === 'real' ? 300 : 80;

  const fetchActivity = useCallback(() => mode === 'real'
    ? supabase.rpc('get_iautobet_user_operation_activity', { p_mode: mode, p_limit: activityLimit })
    : supabase.rpc('get_iautobet_user_activity', { p_mode: mode, p_limit: activityLimit, p_offset: 0 }), [activityLimit, mode]);

  const loadActivity = useCallback(async () => {
    if (!userId || activityLoadingRef.current) return;
    activityLoadingRef.current = true;
    try {
      const { data, error } = await fetchActivity();
      if (!error) setActivity(asRows<StrategyActivity>(data));
    } finally {
      activityLoadingRef.current = false;
    }
  }, [fetchActivity, userId]);

  const load = useCallback(async () => {
    if (!userId) { setStrategies([]); setActivity([]); setLoading(false); return; }
    const [strategyResult, activityResult] = await Promise.all([
      supabase.rpc('get_iautobet_user_strategies', { p_mode: mode }),
      fetchActivity(),
    ]);
    if (!strategyResult.error) {
      setStrategies(asRows<PublicStrategyRow>(strategyResult.data).map((row) => {
        const automatic = row.origin === 'automatic';
        return {
        id: row.id,
        name: automatic ? automaticStrategyPublicName(row.id) : row.name,
        publicDescription: automatic ? AUTOMATIC_STRATEGY_PUBLIC_DESCRIPTION : row.public_description ?? '', mode: row.mode as AutoMode,
        readingMode: (row.reading_mode ?? 'repetition') as ReadingMode, readingCount: row.reading_count ?? 1,
        readingItems: asItems(row.reading_items), betItems: asItems(row.bet_items),
        betTargetType: row.bet_target_type === 'outside' || row.bet_target_type === 'mixed' ? row.bet_target_type : 'exact_numbers',
        tableNames: row.table_names, house: row.house, config: asConfig(row.config),
        managementScope: row.management_scope === 'global' ? 'global' : 'individual',
        initialBalance: Number(row.initial_balance), currentBalance: Number(row.current_balance),
        sessionProfit: Number(row.session_profit), active: row.active, ready: row.ready,
        origin: row.origin as 'manual' | 'automatic', lifecycle: row.lifecycle as 'active' | 'retired' | 'archived',
        generatorId: row.generator_id, sourceDemoStrategyId: row.source_demo_strategy_id ?? null, kindBlocked: row.kind_blocked === true, importedFromRanking: Boolean(row.ranking_import_signature), updatedAt: row.updated_at,
      };
      }));
    }
    if (!activityResult.error) setActivity(asRows<StrategyActivity>(activityResult.data));
    setLoading(false);
  }, [fetchActivity, mode, userId]);

  useEffect(() => {
    void load();
    if (!userId) return;
    const refresh = () => void load();
    const onVisibility = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibility);
    const channel = supabase
      .channel(`autoroleta-strategies-${userId}-${mode}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'iautobet_strategies', filter: `user_id=eq.${userId}` }, () => void load())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'iautobet_strategy_activity', filter: `user_id=eq.${userId}` }, () => void load())
      .subscribe();
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibility);
      void supabase.removeChannel(channel);
    };
  }, [load, userId]);

  useEffect(() => {
    if (!userId) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void loadActivity();
    };
    const timer = window.setInterval(refresh, 5_000);
    return () => window.clearInterval(timer);
  }, [loadActivity, mode, userId]);

  const saveStrategy = useCallback(async (draft: StrategyDraft) => {
    if (!userId) return { ok: false as const, message: 'Entre na sua conta para salvar.' };
    const payload = {
      id: draft.id, name: draft.name, mode: draft.mode, reading_mode: draft.readingMode,
      reading_count: draft.readingCount, reading_items: draft.readingItems as unknown as Json,
      bet_items: draft.betItems as unknown as Json, bet_target_type: draft.betTargetType, table_names: draft.tableNames,
      house: draft.house, config: draft.config as unknown as Json, initial_balance: draft.initialBalance,
      management_scope: draft.managementScope,
      active: draft.active, ready: draft.ready ?? true,
    };
    const result = await supabase.rpc('save_iautobet_manual_strategy', { p_strategy: payload as unknown as Json });
    if (result.error) return { ok: false as const, message: result.error.message };
    // Keep the same strategy available in the other mode (inactive there).
    if (result.data) await supabase.rpc('mirror_iautobet_manual_strategy', { p_strategy_id: result.data as string });
    await load();
    return { ok: true as const, id: result.data };
  }, [load, userId]);

  const removeStrategy = useCallback(async (id: string) => {
    const { error } = await supabase.rpc('delete_iautobet_strategies', { p_strategy_ids: [id] });
    if (!error) await load();
    if (error?.message?.includes('strategy_has_open_real_bet')) return 'open_bet' as const;
    return !error;
  }, [load]);

  const removeStrategies = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return true;
    let ok: boolean | 'open_bet' = true;
    for (let i = 0; i < ids.length; i += 50) {
      const { error } = await supabase.rpc('delete_iautobet_strategies', { p_strategy_ids: ids.slice(i, i + 50) });
      if (error) { ok = error.message?.includes('strategy_has_open_real_bet') ? 'open_bet' as const : false; break; }
    }
    await load();
    return ok;
  }, [load]);

  const setActive = useCallback(async (id: string, active: boolean) => {
    const { error } = await supabase.rpc('set_iautobet_strategy_active', { p_strategy_id: id, p_active: active });
    if (!error) await load();
    if (error?.message?.includes('strategy_has_open_real_bet')) return 'open_bet' as const;
    return !error;
  }, [load]);

  const setReady = useCallback(async (id: string, ready: boolean) => {
    const { data, error } = await supabase.rpc('set_iautobet_strategy_ready', { p_strategy_id: id, p_ready: ready });
    if (!error) await load();
    return !error && Boolean(data);
  }, [load]);

  const useInReal = useCallback(async (id: string) => {
    const { error } = await supabase.rpc('use_iautobet_demo_strategy_in_real', { p_strategy_id: id });
    if (!error) await load();
    return { ok: !error, message: error?.message ?? '' };
  }, [load]);

  const loadReport = useCallback(async () => {
    if (!userId) return;
    setReportLoading(true);
    try {
      if (mode === 'real') {
        const { data, error } = await supabase.rpc('get_iautobet_user_operation_activity', { p_mode: mode, p_limit: 1000 });
        if (!error) setReportActivity(asRows<StrategyActivity>(data));
        return;
      }
      const pageSize = 1000;
      const allRows: StrategyActivity[] = [];
      for (let offset = 0; offset < 5000; offset += pageSize) {
        const { data, error } = await supabase.rpc('get_iautobet_user_activity', { p_mode: mode, p_limit: pageSize, p_offset: offset });
        if (error) break;
        const rows = asRows<StrategyActivity>(data);
        allRows.push(...rows);
        if (rows.length < pageSize) break;
      }
      setReportActivity(allRows);
    } finally {
      setReportLoading(false);
    }
  }, [mode, userId]);

  return { strategies, activity, reportActivity, reportLoading, loadReport, loading, reload: load, saveStrategy, removeStrategy, removeStrategies, setActive, setReady, useInReal };
}