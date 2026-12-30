import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { OperationEvent } from '@/lib/automatoOperations';

/** Read-only, independently paginated: analysis traffic cannot evict conditions. */
export function useConditionHistory(mode: 'demo' | 'real', from: string, to?: string, enabled = true) {
  const [userId, setUserId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ key: string; events: OperationEvent[]; loading: boolean; error: boolean }>({ key: '', events: [], loading: false, error: false });
  const key = `${userId}:${mode}:${from}:${to ?? 'live'}`;
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    let authChanged = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authChanged = true;
      if (active) setUserId(session?.user.id ?? null);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active && !authChanged) setUserId(data.session?.user.id ?? null);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!enabled || !userId) return;
    let cancelled = false;
    let busy = false;
    const load = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      setState((previous) => ({ key, events: previous.key === key ? previous.events : [], loading: true, error: false }));
      try {
        const events: OperationEvent[] = [];
        const upperBound = to ?? new Date().toISOString();
        for (let offset = 0; !cancelled; offset += 1000) {
          const { data, error } = await supabase.rpc('get_iautobet_condition_history', {
            p_mode: mode, p_from: from, p_to: upperBound, p_offset: offset,
          });
          if (error) throw error;
          const rows = Array.isArray(data) ? data as unknown as OperationEvent[] : [];
          events.push(...rows);
          if (rows.length < 1000) break;
        }
        if (!cancelled) setState({ key, events, loading: false, error: false });
      } catch {
        if (!cancelled) setState((previous) => ({ key, events: previous.key === key ? previous.events : [], loading: false, error: true }));
      } finally { busy = false; }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    const focus = () => void load();
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [enabled, userId, key, mode, from, to, revision]);

  const current = enabled && userId && state.key === key;
  return { events: current ? state.events : [], loading: enabled && !!userId && (!current || state.loading), error: current ? state.error : false, reload };
}
