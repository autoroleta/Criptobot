import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { classifyStaleRealOperations, groupAutomatoOperations, operationScoreboard, type OperationEvent } from '@/lib/automatoOperations';
import type { AutoStrategy } from '@/hooks/useAutoStrategies';

/** Read-only Real audit. Demo wallets and their reports never enter this view. */
export function useRealReport(userId: string | null | undefined, enabled: boolean, strategies: AutoStrategy[]) {
  const [events, setEvents] = useState<OperationEvent[]>([]);
  const [reportEvents, setReportEvents] = useState<OperationEvent[]>([]);
  const [milestones, setMilestones] = useState<OperationEvent[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [chartLimit, setChartLimit] = useState(80);
  const [now, setNow] = useState(() => Date.now());

  const fetchEvents = useCallback(async (limit: number) => {
    const { data, error } = await supabase.rpc('get_iautobet_user_operation_activity', { p_mode: 'real', p_limit: limit });
    return !error && Array.isArray(data) ? data as unknown as OperationEvent[] : null;
  }, []);

  const loadMilestones = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from('iautobet_signal_queue')
      .select('id,operation_id,strategy_id,roulette,stage,gateway_request_id,gateway_ack_at,gateway_provider_result_at,gateway_balance_checked_at,gateway_result,acked_at')
      .eq('user_id', userId).not('gateway_request_id', 'is', null)
      .order('created_at', { ascending: false }).limit(150);
    if (error || !data) return;
    const rows: OperationEvent[] = [];
    for (const row of data) {
      if (!row.operation_id) continue;
      const result = row.gateway_result && typeof row.gateway_result === 'object' && !Array.isArray(row.gateway_result)
        ? row.gateway_result as Record<string, unknown> : {};
      const timing = result.timing && typeof result.timing === 'object' && !Array.isArray(result.timing)
        ? result.timing as Record<string, unknown> : {};
      const base = { operation_id: row.operation_id, strategy_id: row.strategy_id, table_name: row.roulette, stage: row.stage,
        meta: { bet_id: row.gateway_request_id } };
      const add = (kind: string, at: string | null | undefined) => {
        if (at) rows.push({ ...base, id: `${row.id}:${kind}`, kind, created_at: at, message: kind });
      };
      if (result.accepted === true) add(result.queued === true ? 'provider_queued' : 'provider_accepted', row.gateway_ack_at ?? (typeof timing.acceptedAt === 'string' ? timing.acceptedAt : null));
      add('provider_result', row.gateway_provider_result_at ?? (typeof timing.resultAt === 'string' ? timing.resultAt : null));
      add('provider_balance', row.gateway_balance_checked_at ?? (typeof timing.balanceAt === 'string' ? timing.balanceAt : null));
    }
    setMilestones(rows);
  }, [userId]);

  const load = useCallback(async () => {
    if (!userId || !enabled) return;
    const rows = await fetchEvents(1000);
    if (rows) setEvents(rows);
    await loadMilestones();
  }, [enabled, fetchEvents, loadMilestones, userId]);

  const loadReport = useCallback(async () => {
    if (!userId || !enabled) return;
    setReportLoading(true);
    try {
      const rows = await fetchEvents(1000);
      await loadMilestones();
      if (rows) setReportEvents(rows);
    } finally { setReportLoading(false); }
  }, [enabled, fetchEvents, loadMilestones, userId]);

  useEffect(() => {
    if (!enabled || !userId) return;
    void load();
    const channel = supabase.channel(`autoroleta-real-report-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'iautobet_strategy_activity', filter: `user_id=eq.${userId}` }, () => void load())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'iautobet_strategy_executions', filter: `user_id=eq.${userId}` }, () => void load())
      .subscribe();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') { setNow(Date.now()); void load(); } }, 5_000);
    return () => { window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [enabled, load, userId]);

  const nameEvents = useCallback((rows: OperationEvent[]) => rows.map((row) => ({
    ...row,
    strategy_name: strategies.find((strategy) => strategy.id === row.strategy_id)?.name ?? 'Estratégia ativa',
  })), [strategies]);
   const visibleEvents = useMemo(() => enabled ? nameEvents([...events, ...milestones.filter((row) => events.some((event) => event.operation_id === row.operation_id))]) : [], [enabled, events, milestones, nameEvents]);
  const operations = useMemo(() => classifyStaleRealOperations(groupAutomatoOperations(visibleEvents), now), [visibleEvents, now]);
   const reportOperations = useMemo(() => classifyStaleRealOperations(groupAutomatoOperations(nameEvents([...reportEvents, ...milestones.filter((row) => reportEvents.some((event) => event.operation_id === row.operation_id))])), now), [nameEvents, reportEvents, milestones, now]);
  const financialOperations = useMemo(() => operations.flatMap((operation) => {
    if (!['won', 'drawn', 'lost', 'incomplete'].includes(operation.status)) return [];
    const results = operation.events.filter((event) => ['green', 'red', 'draw'].includes(event.kind));
    if (!results.length || results.some((event) => event.meta?.financial !== true || event.meta?.balance_confirmed !== true)) return [];
    const last = results[results.length - 1];
    const balance = Number(last.meta?.balance_after ?? last.balance);
    if (!Number.isFinite(balance)) return [];
    return [{ ...operation, balance, balanceBefore: results[0].meta?.balance_before ?? null, profit: results.reduce((sum, event) => sum + Number(event.profit ?? 0), 0) }];
  }), [operations]);
  const chartOperations = financialOperations;
  const firstConfirmed = financialOperations.length ? [...financialOperations].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))[0] : null;
  // The Real audit may omit balance_before. Anchor at the first balance actually
  // returned by 1win; never reverse-calculate it from profit or use Demo funds.
  const initialBalance = firstConfirmed?.balanceBefore ?? firstConfirmed?.balance ?? null;

  return { events: visibleEvents, operations, reportOperations, reportLoading, loadReport, financialOperations, chartOperations, chartLimit, setChartLimit, initialBalance, scoreboard: operationScoreboard(financialOperations) };
}