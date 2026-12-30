import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { deriveBotState, deriveRobotConnection } from '@/lib/autoRoletaUiState';

type Row = { enabled: boolean; automatic_strategies_enabled: boolean; mode: string };
const db: Record<string, Row | null> = {};
const delays: Record<string, number> = {};
const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
    from: () => {
      let mode = '';
      const q = {
        select: () => q,
        eq: (col: string, v: string) => { if (col === 'mode') mode = v; return q; },
        maybeSingle: () => new Promise((resolve) => setTimeout(() => resolve({ data: db[mode] ?? null, error: null }), delays[mode] ?? 0)),
      };
      return q;
    },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel: async () => {},
  },
}));
import { useAutoBot } from '@/hooks/useAutoBot';

const connection = deriveRobotConnection();

describe('opção de estratégias automáticas por modo', () => {
  beforeEach(() => { db.demo = { enabled: false, automatic_strategies_enabled: true, mode: 'demo' }; db.real = { enabled: true, automatic_strategies_enabled: false, mode: 'real' }; delays.demo = 0; delays.real = 0; rpc.mockReset(); });

  it('não mostra valor padrão antes de carregar e mostra o valor salvo de cada modo', async () => {
    const { result, rerender } = renderHook(({ mode }) => useAutoBot('u1', mode), { initialProps: { mode: 'demo' as 'demo' | 'real' } });
    expect(result.current.automaticStrategiesEnabled).toBeNull();
    await waitFor(() => expect(result.current.automaticStrategiesEnabled).toBe(true));
    rerender({ mode: 'real' });
    expect(result.current.automaticStrategiesEnabled).toBeNull();
    await waitFor(() => expect(result.current.automaticStrategiesEnabled).toBe(false));
    expect(result.current.enabled).toBe(true);
  });

  it('resposta atrasada do modo anterior não sobrescreve o modo atual', async () => {
    delays.demo = 60;
    const { result, rerender } = renderHook(({ mode }) => useAutoBot('u1', mode), { initialProps: { mode: 'demo' as 'demo' | 'real' } });
    rerender({ mode: 'real' });
    await waitFor(() => expect(result.current.automaticStrategiesEnabled).toBe(false));
    await new Promise((r) => setTimeout(r, 90));
    expect(result.current.automaticStrategiesEnabled).toBe(false);
    expect(result.current.enabled).toBe(true);
  });

  it('não chama nenhum comando ao carregar ou trocar de modo', async () => {
    const { result, rerender } = renderHook(({ mode }) => useAutoBot('u1', mode), { initialProps: { mode: 'real' as 'demo' | 'real' } });
    await waitFor(() => expect(result.current.loading).toBe(false));
    rerender({ mode: 'demo' });
    await waitFor(() => expect(result.current.automaticStrategiesEnabled).toBe(true));
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('estado do sistema ligado sem estratégias em uso', () => {
  it('Real ligado com automáticas desligadas: pausado com o motivo real', () => {
    const s = deriveBotState({ mode: 'real', enabled: true, readyCount: 0, activeCount: 0, realAccess: true, connection, automaticStrategiesEnabled: false, automaticReadyCount: 39 });
    expect(s.id).toBe('no-active-strategies');
    expect(s.detail).toContain('Usar estratégias automáticas');
  });
  it('opção ainda não carregada não inventa motivo', () => {
    const s = deriveBotState({ mode: 'real', enabled: true, readyCount: 0, realAccess: true, connection, automaticStrategiesEnabled: null, automaticReadyCount: 39 });
    expect(s.id).toBe('waiting-strategy');
  });
  it('parada por limite continua tendo prioridade', () => {
    const s = deriveBotState({ mode: 'real', enabled: false, readyCount: 0, realAccess: true, connection, limitPaused: true, limitReason: 'stop_loss', automaticStrategiesEnabled: false, automaticReadyCount: 5 });
    expect(s.id).toBe('limit-paused');
  });
});
