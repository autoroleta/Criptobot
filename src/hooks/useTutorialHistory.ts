import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { AutomatoOperation } from '@/lib/automatoOperations';
import type { ChartSession } from '@/components/roleta/AutomatoBalanceChart';

export const TUTORIAL_USER_ID = '5582f640-3537-4de5-ada1-8406e4cffb07';

export type TutorialSession = ChartSession & { ending_balance: number; stop_reason: 'stop_win' | 'stop_loss'; stop_operation_id: string; source: 'synthetic_tutorial' };
export type TutorialHistory = { starting_balance: number; ending_balance: number; operations: AutomatoOperation[]; sessions: TutorialSession[] };

/** Isolated lesson fixtures: never consumed by dispatch, wallet, settlement or canonical audit. */
export function useTutorialHistory(userId: string | null | undefined, mode: 'demo' | 'real') {
  const [history, setHistory] = useState<TutorialHistory | null>(null);
  useEffect(() => {
    let active = true;
    setHistory(null);
    if (userId !== TUTORIAL_USER_ID) return () => { active = false; };
    void supabase.from('iautobet_tutorial_history').select('starting_balance,ending_balance,operations,sessions')
      .eq('user_id', userId).eq('mode', mode).maybeSingle().then(({ data, error }) => {
        if (active && !error && data) setHistory({
          starting_balance: Number(data.starting_balance), ending_balance: Number(data.ending_balance),
          operations: data.operations as unknown as AutomatoOperation[],
          sessions: data.sessions as unknown as TutorialSession[],
        });
      });
    return () => { active = false; };
  }, [userId, mode]);
  return history;
}