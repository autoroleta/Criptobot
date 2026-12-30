import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { AutomatoOperation, OperationScoreboard } from '@/lib/automatoOperations';
import { friendlyTableName } from '@/lib/automatoFormat';
import { resolveStrategyPayout } from '@/lib/masaniello';
import { itemChips, usesAdvancedItems } from '@/lib/advancedStrategyItems';

export interface DemoWallet {
  initialBalance: number;
  currentBalance: number;
  sessionProfit: number;
  resetAt: string;
}

type ReportAttempt = {
  id: string;
  created_at: string;
  stage: string;
  result: string;
  profit: number;
  stake: number;
  balance_before: number;
  balance_after: number;
  hit_number?: number | null;
  event_seq?: number | null;
  detail?: { cycle_level?: number; cycle_scope?: 'strategy' | 'global'; cycle_source?: string; zero_protection_stake?: number; bet_items?: unknown; return?: number; main_chip?: number; main_units?: number } | null;
};

type ReportOperation = {
  operation_id: string;
  strategy_id: string;
  strategy_name: string;
  table_name: string;
  friendly_table: string;
  started_at: string;
  ended_at: string;
  status: 'won' | 'drawn' | 'lost' | 'running' | 'canceled' | 'incomplete' | 'blocked';
  profit: number;
  balance_before: number;
  balance_after: number;
  bet_target_type: 'outside' | 'exact_numbers' | 'mixed';
  bet_items: { key: string; label: string; numbers: number[]; chips?: number }[];
  attempts: ReportAttempt[];
};

type ReportPayload = {
  wallet?: { initial_balance?: number; current_balance?: number; session_profit?: number; reset_at?: string };
  scoreboard?: { operations?: number; wins?: number; losses?: number; hit_rate?: number; result?: number };
  operations?: ReportOperation[];
};

const DEFAULT_WALLET: DemoWallet = { initialBalance: 1000, currentBalance: 1000, sessionProfit: 0, resetAt: new Date(0).toISOString() };
const DEFAULT_SCOREBOARD: OperationScoreboard = { operations: 0, wins: 0, hitRate: 0, result: 0 };

function operationFrom(row: ReportOperation): AutomatoOperation {
  // Prefer the bet actually used (snapshot saved in the execution); fall back to the current strategy.
  const snapshot = row.attempts?.find((a) => Array.isArray(a.detail?.bet_items))?.detail?.bet_items;
  const raw = Array.isArray(snapshot) ? snapshot : Array.isArray(row.bet_items) ? row.bet_items : [];
  const items = (raw as ReportOperation['bet_items']).filter((item) => item && typeof item === 'object' && typeof item.key === 'string' && Array.isArray(item.numbers));
  const advanced = usesAdvancedItems(items);
  const numbers = [...new Set(items.flatMap((item) => item.numbers ?? []))].sort((a, b) => a - b);
  const restarts = [...new Set((row.attempts ?? []).map((attempt) => Number(attempt.detail?.cycle_level ?? 0)))];
  const events = (row.attempts ?? []).map((attempt) => ({
    id: attempt.id,
    created_at: attempt.created_at,
    kind: attempt.result,
    message: `${attempt.result} · ${attempt.stage}`,
    table_name: row.table_name,
    strategy_id: row.strategy_id,
    strategy_name: row.strategy_name,
    stage: attempt.stage,
    profit: Number(attempt.profit),
    balance: Number(attempt.balance_after),
    stake: Number(attempt.stake),
    hit_number: attempt.hit_number,
    event_seq: attempt.event_seq,
    meta: {
      zero_protection_stake: Number(attempt.detail?.zero_protection_stake ?? 0),
      cycle_level: Number(attempt.detail?.cycle_level ?? 0),
      cycle_scope: attempt.detail?.cycle_scope ?? 'strategy',
      cycle_source: attempt.detail?.cycle_source,
      return: attempt.detail?.return != null ? Number(attempt.detail.return) : undefined,
      main_chip: attempt.detail?.main_chip != null ? Number(attempt.detail.main_chip) : undefined,
      chips: attempt.detail?.main_units != null ? Number(attempt.detail.main_units) : undefined,
    },
  }));
  return {
    id: row.operation_id,
    strategyId: row.strategy_id,
    strategyName: row.strategy_name,
    tableName: friendlyTableName(row.friendly_table || row.table_name),
    betLabel: advanced
      ? items.map((item) => itemChips(item) > 1 && !/ ×\d+$/.test(item.label) ? `${item.label} ×${itemChips(item)}` : item.label).join(', ')
      : row.bet_target_type === 'outside'
      ? items.map((item) => item.label).join(', ')
      : row.bet_target_type === 'mixed'
        ? [...items.filter((item) => item.key.startsWith('choice:')).map((item) => item.label), numbers.length ? `Números ${numbers.join(', ')}` : ''].filter(Boolean).join(', ')
        : numbers.join(', '),
    betTargetType: row.bet_target_type === 'outside' || row.bet_target_type === 'mixed' ? row.bet_target_type : 'exact_numbers',
    coverage: numbers.length,
    payout: advanced ? resolveStrategyPayout({ bet_items: items })?.gross : row.bet_target_type === 'mixed' ? undefined : items.some((item) => item.key.includes('duzia') || item.key.includes('coluna')) ? 3 : row.bet_target_type === 'outside' ? 2 : 36,
    startedAt: row.started_at,
    endedAt: row.status === 'running' ? null : row.ended_at,
    status: row.status,
    attempts: (row.attempts ?? []).map((attempt, index) => ({
      stage: attempt.stage,
      number: index + 1,
      result: attempt.result === 'green' ? 'won' : attempt.result === 'draw' ? 'drawn' : attempt.result === 'red' ? 'lost' : 'pending',
      restart: Number(attempt.detail?.cycle_level ?? 0),
    })),
    restarts: Math.max(0, restarts.length - 1),
    profit: Number(row.profit ?? 0),
    balanceBefore: Number(row.balance_before ?? 0),
    balance: Number(row.balance_after ?? 0),
    events,
  };
}

export function useDemoReport(userId: string | null | undefined) {
  const [wallet, setWallet] = useState(DEFAULT_WALLET);
  const [scoreboard, setScoreboard] = useState(DEFAULT_SCOREBOARD);
  const [operations, setOperations] = useState<AutomatoOperation[]>([]);
  const [chartOperations, setChartOperations] = useState<AutomatoOperation[]>([]);
  const [reportOperations, setReportOperations] = useState<AutomatoOperation[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [chartLimit, setChartLimit] = useState(80);
  const [loading, setLoading] = useState(true);
  const loadingRef = useRef(false);

  const pendingRef = useRef(false);
  const load = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    // A result arriving while a refresh is in flight must not be dropped: queue one more refresh.
    if (loadingRef.current) { pendingRef.current = true; return; }
    loadingRef.current = true;
    try {
      do {
        pendingRef.current = false;
        const { data, error } = await supabase.rpc('get_iautobet_demo_report', { p_limit: 2000 });
        if (!error) {
          const payload = (data ?? {}) as ReportPayload;
          setWallet({
            initialBalance: Number(payload.wallet?.initial_balance ?? 1000),
            currentBalance: Number(payload.wallet?.current_balance ?? 1000),
            sessionProfit: Number(payload.wallet?.session_profit ?? 0),
            resetAt: payload.wallet?.reset_at ?? new Date(0).toISOString(),
          });
          setScoreboard({
            operations: Number(payload.scoreboard?.operations ?? 0),
            wins: Number(payload.scoreboard?.wins ?? 0),
            hitRate: Number(payload.scoreboard?.hit_rate ?? 0),
            result: Number(payload.scoreboard?.result ?? 0),
          });
          const mappedOperations = (payload.operations ?? []).map(operationFrom);
          setOperations(mappedOperations.slice(0, 80));
          setChartOperations(mappedOperations);
        }
      } while (pendingRef.current);
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  }, [userId]);

  useEffect(() => {
    void load();
    if (!userId) return;
    const channel = supabase.channel(`autoroleta-demo-report-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'iautobet_demo_wallets', filter: `user_id=eq.${userId}` }, () => void load())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'iautobet_strategy_executions', filter: `user_id=eq.${userId}` }, () => void load())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'iautobet_strategy_activity', filter: `user_id=eq.${userId}` }, () => void load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'iautobet_strategy_states', filter: `user_id=eq.${userId}` }, () => void load())
      .subscribe();
    const refreshVisible = () => { if (document.visibilityState === 'visible') void load(); };
    const poll = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 15000);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      window.removeEventListener('focus', refreshVisible);
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', refreshVisible);
      void supabase.removeChannel(channel);
    };
  }, [load, userId]);

  const reset = useCallback(async (balance: number) => {
    const { error } = await supabase.rpc('reset_iautobet_demo_wallet', { p_balance: balance });
    if (!error) await load();
    return !error;
  }, [load]);

  const loadReport = useCallback(async () => {
    if (!userId) return;
    setReportLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_iautobet_demo_report', { p_limit: 2000 });
      if (!error) {
        const payload = (data ?? {}) as ReportPayload;
        setReportOperations((payload.operations ?? []).map(operationFrom));
      }
    } finally {
      setReportLoading(false);
    }
  }, [userId]);

  return { wallet, scoreboard, operations, chartOperations, reportOperations, reportLoading, loadReport, chartLimit, setChartLimit, loading, reload: load, reset };
}