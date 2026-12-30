import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { AutoMode } from '@/hooks/useAutoStrategies';
import type { AutoRoletaBotSession } from '@/lib/autoRoletaBotSession';
import { explainRealModeError } from '@/lib/realModeErrors';

const wait = (milliseconds: number) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

const isTemporaryBackendError = (message: string) => /failed to fetch|fetch failed|timeout|timed out|connection|gateway|502|503|504|521/i.test(message);

export function useAutoBot(userId: string | null | undefined, mode: AutoMode) {
  const [enabled, setEnabled] = useState(false);
  // null = persisted value not loaded yet for this user/mode (never show a default as if it were saved).
  const [automaticStrategiesEnabled, setAutomaticStrategiesEnabledState] = useState<boolean | null>(null);
  const requestSeq = useRef(0);
  const scopeKey = `${userId ?? ''}:${mode}`;
  const scopeRef = useRef(scopeKey);
  scopeRef.current = scopeKey;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<AutoRoletaBotSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    const requestScope = `${userId ?? ''}:${mode}`;
    if (!userId) {
      setEnabled(false);
      setAutomaticStrategiesEnabledState(null);
      setSession(null);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('iautobet_bot_settings')
      .select('enabled, automatic_strategies_enabled, mode, session_started_at, starting_balance, stop_reason, stopped_at, stopped_balance')
      .eq('user_id', userId)
      .eq('mode', mode)
      .maybeSingle();
    // Drop late responses from an older request or from another mode/user.
    if (seq !== requestSeq.current || scopeRef.current !== requestScope) return;
    if (!error) {
      setEnabled(Boolean(data?.enabled));
      // No row yet = the column default (true) is what the server applies.
      setAutomaticStrategiesEnabledState(data ? data.automatic_strategies_enabled !== false : true);
      setSession(data ? {
        mode: data.mode as AutoMode,
        enabled: Boolean(data.enabled),
        startedAt: data.session_started_at,
        startingBalance: data.starting_balance == null ? null : Number(data.starting_balance),
        stopReason: data.stop_reason === 'stop_win' || data.stop_reason === 'stop_loss' || data.stop_reason === 'insufficient_balance' || data.stop_reason === 'safety_error' ? data.stop_reason : null,
        stoppedAt: data.stopped_at,
        stoppedBalance: data.stopped_balance == null ? null : Number(data.stopped_balance),
      } : null);
    }
    setLoading(false);
  }, [mode, userId]);

  useEffect(() => {
    // Mode/user changed: clear the previous scope's values before loading.
    setEnabled(false);
    setAutomaticStrategiesEnabledState(null);
    setSession(null);
    setLoading(true);
    void load();
    if (!userId) return;
    const channel = supabase
      .channel(`autoroleta-bot-${userId}-${mode}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'iautobet_bot_settings', filter: `user_id=eq.${userId}`,
      }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load, mode, userId]);

  const setBotEnabled = useCallback(async (nextEnabled: boolean) => {
    if (!userId) return { ok: false as const, message: 'Entre novamente na OperAI para continuar.' };
    setBusy(true);
    setError(null);
    let requestError: { message: string } | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const result = await supabase.rpc('set_iautobet_bot_enabled', {
        p_mode: mode,
        p_enabled: nextEnabled,
      });
      requestError = result.error;
      if (!requestError || !isTemporaryBackendError(requestError.message) || attempt === 2) break;
      await wait(1_500 * (attempt + 1));
    }
    if (!requestError) await load();
    setBusy(false);
    if (!requestError) return { ok: true as const };
    if (requestError.message.includes('trial_expired')) {
      window.dispatchEvent(new CustomEvent('operai-trial-expired'));
      const message = 'Seu teste grátis de 24 horas expirou. Assine para continuar usando.';
      setError(message);
      return { ok: false as const, message };
    }
    if (requestError.message.includes('onewin_id_required')) {
      const message = 'Integre sua conta 1win informando seu ID para ligar o sistema.';
      setError(message);
      return { ok: false as const, message };
    }
    if (isTemporaryBackendError(requestError.message)) {
      const message = `O serviço está se recuperando e ainda não conseguiu ${nextEnabled ? 'ligar' : 'desligar'} o sistema. Aguarde alguns instantes e tente novamente.`;
      setError(message);
      return { ok: false as const, message };
    }
    const explained = explainRealModeError(requestError.message, `Não foi possível ${nextEnabled ? 'ligar' : 'desligar'} o sistema.`);
    const message = `${explained.message} ${explained.action}`;
    setError(message);
    return { ok: false as const, message };
  }, [load, mode, userId]);

  const setAutomaticStrategiesEnabled = useCallback(async (nextEnabled: boolean) => {
    if (!userId) return { ok: false as const, message: 'Entre novamente na OperAI para continuar.' };
    setBusy(true);
    setError(null);
    const { data, error: requestError } = await supabase.rpc('set_iautobet_automatic_strategies_enabled', {
      p_mode: mode,
      p_enabled: nextEnabled,
    });
    if (!requestError && data === nextEnabled) await load();
    setBusy(false);
    if (!requestError && data === nextEnabled) return { ok: true as const };
    const message = requestError?.message ?? 'Não foi possível alterar o uso das estratégias automáticas.';
    setError(message);
    return { ok: false as const, message };
  }, [load, mode, userId]);

  return { enabled, automaticStrategiesEnabled, loading, busy, error, session, reload: load, setBotEnabled, setAutomaticStrategiesEnabled };
}