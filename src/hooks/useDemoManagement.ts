import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { DEFAULT_CONFIG, type AutomatoConfig } from '@/hooks/useAutomato';
import type { Json } from '@/integrations/supabase/types';

const asConfig = (value: Json | null): AutomatoConfig => ({
  ...DEFAULT_CONFIG,
  ...((value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Partial<AutomatoConfig>),
  auto_enabled: false,
  max_per_round: 0,
});

export function useDemoManagement(userId?: string | null) {
  const [config, setConfig] = useState<AutomatoConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!userId) {
      setConfig(DEFAULT_CONFIG);
      setLoading(userId === undefined);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.rpc('get_iautobet_demo_management');
    if (!error) setConfig(asConfig(data));
    setLoading(false);
  }, [userId]);

  useEffect(() => { void load(); }, [load]);

  const save = useCallback(async (next: AutomatoConfig) => {
    if (!userId) return { ok: false as const, message: 'Entre na sua conta para continuar.' };
    setBusy(true);
    const payload = { ...next, auto_enabled: false, max_per_round: 0 } as unknown as Json;
    const { data, error } = await supabase.rpc('save_iautobet_demo_management', { p_config: payload });
    setBusy(false);
    if (error) {
      return {
        ok: false as const,
        message: error.message.includes('demo_bot_must_be_off')
          ? 'Desligue o Bot Demo antes de alterar o gerenciamento.'
          : error.message,
      };
    }
    setConfig(asConfig(data));
    return { ok: true as const };
  }, [userId]);

  return { config, setConfig, loading, busy, save, reload: load };
}