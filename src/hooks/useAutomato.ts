// Estado do Automato (aposta automática): configuração, conta da casa e saldo.
// Módulo isolado — nada aqui interfere no fluxo normal do IA Roleta.
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { edgeErrorMessage } from '@/lib/edgeError';

export interface AutomatoConfig {
  stake: number;
  gale_count: number;
  gale_multiplier: number;
  cycle_count: number;
  cycle_multiplier: number;
  cycle_scope: 'strategy' | 'global';
  zero_protection: boolean;
  zero_stake: number | null;
  zero_gale_multiplier: number;
  zero_cycle_multiplier: number;
  stop_win: number;
  stop_loss: number;
  /** 'percent': stop_win/stop_loss são % da banca no início da sessão (global) ou ao ativar a estratégia (individual). */
  stop_limit_unit?: 'value' | 'percent';
  max_per_round: number;
  auto_enabled: boolean;
  /** Aposta Direta: continua apostando rodada após rodada após o padrão. */
  direct_enabled?: boolean;
  direct_rounds?: number;
  direct_stop_wins?: number;
  direct_stop_losses?: number;
  /** WIN estratégico com P&L negativo não conta como loss direto (padrão: desligado). */
  direct_continue_on_strategic_win_negative_pnl?: boolean;
  /** Recuperação por Prejuízo Real (opcional; padrão: multiplicador fixo). */
  management_mode?: 'fixed_multiplier' | 'real_loss_recovery';
  recovery_target_profit?: number;
  /** Em quantas vitórias futuras dividir a recuperação do prejuízo real (padrão 1 = recupera tudo numa única vitória). */
  recovery_installments?: number;
  /** Parcelas iguais: ignora a meta de lucro e a ficha configurada — divide o prejuízo em partes iguais pelo payout da aposta. */
  recovery_equal_split?: boolean;
  /** Multiplicador automático do gale dentro da operação: calculado a partir do payout da aposta em vez do gale_multiplier configurado. */
  recovery_auto_multiplier?: boolean;
  /** Ao perder de novo enquanto já existe prejuízo em recuperação: 'somar' (padrão) acumula a nova derrota
   * ao prejuízo pendente; 'manter' ignora o valor desta derrota e preserva o prejuízo/parcelas de antes. */
  recovery_loss_mode?: 'somar' | 'manter';
  /** Gale e ciclo específicos para quando a recuperação por prejuízo real está ativa (carry negativo ou parcela pendente).
   * Se não preenchidos, as entradas em recuperação usam o gale_count/cycle_count normais da estratégia. */
  recovery_gale_count?: number | null;
  recovery_gale_multiplier?: number | null;
  recovery_cycle_count?: number | null;
  recovery_cycle_multiplier?: number | null;
  status?: string;
  /** Somente leitura: ciclo atual e ficha da próxima entrada (definidos pelo servidor). */
  cycle_level?: number;
  cycle_base_stake?: number | null;
  cycle_zero_base_stake?: number | null;
}

export const DEFAULT_CONFIG: AutomatoConfig = {
  stake: 1,
  gale_count: 0,
  gale_multiplier: 2,
  cycle_count: 1,
  cycle_multiplier: 2,
  cycle_scope: 'strategy',
  zero_protection: false,
  zero_stake: null,
  zero_gale_multiplier: 2,
  zero_cycle_multiplier: 2,
  stop_win: 0,
  stop_loss: 0,
  max_per_round: 0,
  auto_enabled: false,
};

const EDGE_TIMEOUT_MS = 15_000;

async function invokeAuthenticated<T = unknown>(functionName: string, body: Record<string, unknown>) {
  let { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    const refreshed = await supabase.auth.refreshSession();
    session = refreshed.data.session;
  }
  if (!session?.access_token) throw new Error('auth_required');
  const invocation = supabase.functions.invoke<T>(functionName, {
      body,
      headers: { Authorization: `Bearer ${session.access_token}` },
  });
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new Error('config_temporarily_unavailable')), EDGE_TIMEOUT_MS); });
  try { return await Promise.race([invocation, timeout]); }
  finally { if (timer !== undefined) window.clearTimeout(timer); }
}

type AutomatoSnapshot = {
  config?: Partial<AutomatoConfig> | null;
  temporarily_unavailable?: boolean;
  error?: string;
  message?: string;
};

const snapshotRequests = new Map<string, Promise<AutomatoSnapshot>>();

function loadSnapshot(userId: string): Promise<AutomatoSnapshot> {
  const running = snapshotRequests.get(userId);
  if (running) return running;

  const request = invokeAuthenticated<AutomatoSnapshot>('iautobet-config', { action: 'get' })
    .then(({ data, error }) => {
      if (error) throw error;
      return data ?? {};
    })
    .finally(() => snapshotRequests.delete(userId));
  snapshotRequests.set(userId, request);
  return request;
}

export function useAutomato(userId?: string | null) {
  const [config, setConfigState] = useState<AutomatoConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Uma edição ainda não salva (ex.: ligou a Recuperação por Prejuízo Real mas ainda
  // não clicou em Salvar) não pode ser apagada pela atualização automática de fundo
  // (cycle_level, saldo, etc.) nem pelo "get" que o "save" roda em seguida. Sem isso,
  // bastava o usuário demorar >60s entre ligar o switch e salvar para a tela buscar
  // o valor antigo do servidor e desligar o switch sozinha.
  const dirtyRef = useRef(false);

  const setConfig = useCallback((next: AutomatoConfig | ((prev: AutomatoConfig) => AutomatoConfig)) => {
    dirtyRef.current = true;
    setConfigState(next);
  }, []);

  const apply = useCallback((data: AutomatoSnapshot) => {
    if (data.temporarily_unavailable) return;
    if (data.config) setConfigState({ ...DEFAULT_CONFIG, ...data.config });
  }, []);

  const load = useCallback(async (background = false) => {
    if (!userId) {
      setConfigState(DEFAULT_CONFIG);
      setError(null);
      setLoading(userId === undefined);
      return;
    }
    if (!background) setLoading(true);
    try {
      const data = await loadSnapshot(userId);
      if (data.temporarily_unavailable) {
        setError(data.message ?? 'A configuração está demorando para responder. Tentaremos novamente automaticamente.');
        return;
      }
      if (!background || !dirtyRef.current) apply(data);
      setError(null);

    } catch (err) {
      const raw = await edgeErrorMessage(err, 'Não foi possível carregar a configuração.');
      setError(raw);
    } finally {
      if (!background) setLoading(false);
    }
  }, [apply, userId]);

  useEffect(() => {
    void load();
    if (!userId) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [load]);

  /** Grava somente a configuração analítica. */
  const save = useCallback(
    async (next: AutomatoConfig) => {
      if (!userId) return { ok: false as const, message: 'Entre na sua conta para continuar.' };
      setBusy(true);
      setError(null);
      try {
        const { data, error: err } = await invokeAuthenticated<{ config?: Partial<AutomatoConfig> | null }>('iautobet-config', { action: 'save', ...next });
        if (err) throw err;
        // Gale/ciclo exclusivos da recuperação (+ recovery_loss_mode): gravados à parte via RPC
        // direta (não pela edge function) porque uma versão antiga publicada da função ainda não
        // persiste campos novos — sem isso, o valor mudado aqui volta ao padrão ao salvar.
        // Regra geral: toda vez que um campo novo for adicionado ao gerenciamento Real, ele
        // precisa entrar aqui (RPC) também, nunca só na edge function — edge functions deployam
        // separado do resto e esse deploy não acontece junto com o commit/push do código.
        const { data: recoveryData, error: recoveryErr } = await supabase.rpc('save_iautobet_real_recovery_overrides', {
          p_gale_count: next.recovery_gale_count ?? null,
          p_gale_multiplier: next.recovery_gale_multiplier ?? null,
          p_cycle_count: next.recovery_cycle_count ?? null,
          p_cycle_multiplier: next.recovery_cycle_multiplier ?? null,
          p_loss_mode: next.recovery_loss_mode === 'manter' ? 'manter' : 'somar',
        });
        const recoveryRow = Array.isArray(recoveryData) ? recoveryData[0] : recoveryData;
        const merged: AutomatoSnapshot = recoveryErr || !recoveryRow
          ? (data as AutomatoSnapshot)
          : { ...(data as AutomatoSnapshot), config: { ...(data as AutomatoSnapshot)?.config, ...(recoveryRow as Partial<AutomatoConfig>) } };
        dirtyRef.current = false;
        apply(merged);
        return { ok: true as const, balance: null };
      } catch (err) {
        const raw = await edgeErrorMessage(err, 'Não foi possível concluir.');
        const message = raw;
        setError(message);
        return { ok: false as const, message };
      } finally {
        setBusy(false);
      }
    },
    [apply, userId],
  );

  return { 
    config, setConfig, loading, busy, error, save, reload: load
  };
}
