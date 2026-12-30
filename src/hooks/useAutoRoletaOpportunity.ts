import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { AutoMode } from '@/hooks/useAutoStrategies';
import type { OpportunityConfig, OpportunityPhase, OpportunityPoint, OpportunitySnapshot, OpportunityState, OpportunityWindow } from '@/lib/autoRoletaOpportunity';

type RawPayload = {
  config?: { enabled?: boolean; take_profit?: number };
  state?: Record<string, unknown> | null;
  windows?: Record<string, unknown>[];
};

const numberOrNull = (value: unknown) => value == null ? null : Number(value);
const mapState = (value: Record<string, unknown> | null | undefined): OpportunityState | null => value ? {
  phase: String(value.phase ?? 'listening') as OpportunityPhase,
  analysisStartBalance: Number(value.analysis_start_balance ?? 0),
  analysisBalance: Number(value.analysis_balance ?? 0),
  previousLow: numberOrNull(value.previous_low),
  candidateLow: Number(value.candidate_low ?? 0),
  operationStartBalance: numberOrNull(value.operation_start_balance),
  operationCurrentBalance: numberOrNull(value.operation_current_balance),
  lastClosedStartBalance: numberOrNull(value.last_closed_start_balance),
  lastClosedBalance: numberOrNull(value.last_closed_balance),
  windowOpenedAt: typeof value.window_opened_at === 'string' ? value.window_opened_at : null,
  windowClosedAt: typeof value.window_closed_at === 'string' ? value.window_closed_at : null,
} : null;

const mapWindow = (value: Record<string, unknown>): OpportunityWindow => ({
  id: String(value.id), openedAt: String(value.opened_at), closedAt: typeof value.closed_at === 'string' ? value.closed_at : null,
  startingBalance: Number(value.starting_balance), endingBalance: numberOrNull(value.ending_balance),
  targetProfit: Number(value.target_profit), closeReason: typeof value.close_reason === 'string' ? value.close_reason : null,
});

export function useAutoRoletaOpportunity(userId: string | null | undefined, mode: AutoMode) {
  const [snapshot, setSnapshot] = useState<OpportunitySnapshot>({ mode, config: { enabled: false, takeProfit: 10 }, state: null, windows: [], points: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!userId) { setSnapshot({ mode, config: { enabled: false, takeProfit: 10 }, state: null, windows: [], points: [] }); setLoading(false); return; }
    const [snapshotResult, pointsResult] = await Promise.all([
      supabase.rpc('get_iautobet_opportunity', { p_mode: mode }),
      supabase.from('iautobet_opportunity_executions').select('id, created_at, balance_after, profit').eq('mode', mode).order('created_at', { ascending: false }).limit(200),
    ]);
    const { data, error } = snapshotResult;
    if (!error) {
      const raw = (data ?? {}) as RawPayload;
      const points = ((pointsResult.data ?? []) as { id: string; created_at: string; balance_after: number; profit: number }[]).map<OpportunityPoint>((point) => ({ id: point.id, createdAt: point.created_at, balance: Number(point.balance_after), profit: Number(point.profit) })).reverse();
      setSnapshot({ mode, config: { enabled: Boolean(raw.config?.enabled), takeProfit: Number(raw.config?.take_profit ?? 10) }, state: mapState(raw.state), windows: (raw.windows ?? []).map(mapWindow), points });
    }
    setLoading(false);
  }, [mode, userId]);

  useEffect(() => {
    void load();
    if (!userId) return;
    const channel = supabase.channel(`autoroleta-opportunity-${userId}-${mode}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'iautobet_opportunity_states', filter: `user_id=eq.${userId}` }, () => void load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'iautobet_opportunity_windows', filter: `user_id=eq.${userId}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load, mode, userId]);

  const save = useCallback(async (config: OpportunityConfig) => {
    if (!userId) return { ok: false as const, message: 'Entre na sua conta para continuar.' };
    setBusy(true);
    const { error } = await supabase.rpc('save_iautobet_opportunity', { p_mode: mode, p_enabled: config.enabled, p_take_profit: config.takeProfit });
    if (!error) await load();
    setBusy(false);
    return { ok: !error, message: error?.message ?? '' };
  }, [load, mode, userId]);

  return { ...snapshot, loading, busy, save, reload: load };
}