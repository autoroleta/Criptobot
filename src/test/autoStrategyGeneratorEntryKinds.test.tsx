import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoMode } from '@/hooks/useAutoStrategies';

const FREE_ENTRY_KINDS = ['two_dozens', 'two_columns'];

type GeneratorRow = {
  id: string;
  user_id: string;
  table_name: string;
  enabled: boolean;
  results_since_analysis: number;
  analysis_interval: number;
  max_active: number;
  last_analyzed_at: string | null;
  status: string;
  status_message: string;
  bet_target_type: string;
  entry_kinds: string[];
  mode: AutoMode;
};

const mocks = vi.hoisted(() => ({
  rows: [] as GeneratorRow[],
  delays: { demo: 0, real: 0 } as Record<AutoMode, number>,
  updateError: null as { message: string } | null,
  load: vi.fn(),
  update: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      let userId = '';
      let mode: AutoMode = 'demo';
      let updatePayload: { entry_kinds: string[] } | null = null;
      const query = {
        select: () => query,
        eq: (column: string, value: string) => {
          if (column === 'user_id') userId = value;
          if (column === 'mode') mode = value as AutoMode;
          return query;
        },
        order: () => new Promise((resolve) => {
          setTimeout(() => {
            mocks.load({ userId, mode });
            resolve({ data: mocks.rows.filter((row) => row.user_id === userId && row.mode === mode), error: null });
          }, mocks.delays[mode]);
        }),
        update: (payload: { entry_kinds: string[] }) => {
          updatePayload = payload;
          return query;
        },
        then: (onFulfilled: (value: unknown) => unknown, onRejected: (reason: unknown) => unknown) => Promise.resolve().then(() => {
          if (!updatePayload) throw new Error('Consulta inesperada sem update');
          mocks.update({ userId, mode, entryKinds: updatePayload.entry_kinds });
          if (mocks.updateError) return { data: null, error: mocks.updateError };
          const changed = mocks.rows.filter((row) => row.user_id === userId && row.mode === mode);
          changed.forEach((row) => { row.entry_kinds = updatePayload.entry_kinds; });
          return { data: changed.map((row) => ({ id: row.id, enabled: row.enabled })), error: null };
        }).then(onFulfilled, onRejected),
      };
      return query;
    },
    rpc: (...args: unknown[]) => mocks.rpc(...args),
    channel: () => {
      const channel = { on: () => channel, subscribe: () => channel };
      return channel;
    },
    removeChannel: async () => undefined,
  },
}));

import { useAutoStrategyGenerators } from '@/hooks/useAutoStrategyGenerators';

function generator(mode: AutoMode, entryKinds: string[]): GeneratorRow {
  return {
    id: `generator-${mode}`,
    user_id: 'u1',
    table_name: `Mesa ${mode}`,
    enabled: true,
    results_since_analysis: 0,
    analysis_interval: 50,
    max_active: 3,
    last_analyzed_at: null,
    status: 'active',
    status_message: 'Pronto',
    bet_target_type: 'outside',
    entry_kinds: entryKinds,
    mode,
  };
}

type HookProps = { userId: string | null; mode: AutoMode };
const renderGenerators = (initialProps: HookProps) => renderHook(
  ({ userId, mode }: HookProps) => useAutoStrategyGenerators(userId, mode),
  { initialProps },
);

describe('tipos dos geradores: login e escopo por modo', () => {
  beforeEach(() => {
    mocks.rows.splice(0, mocks.rows.length);
    mocks.delays.demo = 0;
    mocks.delays.real = 0;
    mocks.updateError = null;
    mocks.load.mockReset();
    mocks.update.mockReset();
    mocks.rpc.mockReset();
    mocks.rpc.mockResolvedValue({ data: null, error: null });
  });

  it('não salva sem usuário e não grava nada durante o login antes do escopo carregar', async () => {
    const { result, rerender } = renderGenerators({ userId: null, mode: 'demo' });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.scopeLoaded).toBe(false);

    let resultWithoutUser: boolean | undefined;
    await act(async () => { resultWithoutUser = await result.current.syncEntryKinds(FREE_ENTRY_KINDS); });
    expect(resultWithoutUser).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();

    mocks.rows.push(generator('demo', ['single_color']));
    rerender({ userId: 'u1', mode: 'demo' });
    expect(result.current.scopeLoaded).toBe(false);
    expect(result.current.entryKinds).toEqual([]);
    await waitFor(() => expect(result.current.scopeLoaded).toBe(true));
    expect(result.current.entryKinds).toEqual(['single_color']);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('bloqueia a seleção antiga na troca de modo e mantém Demo e Real separados', async () => {
    mocks.rows.push(generator('demo', FREE_ENTRY_KINDS), generator('real', ['single_color']));
    const { result, rerender } = renderGenerators({ userId: 'u1', mode: 'demo' });
    await waitFor(() => expect(result.current.entryKinds).toEqual(FREE_ENTRY_KINDS));

    rerender({ userId: 'u1', mode: 'real' });
    expect(result.current.scopeLoaded).toBe(false);
    expect(result.current.entryKinds).toEqual([]);
    expect(result.current.generators).toEqual([]);

    await waitFor(() => expect(result.current.scopeLoaded).toBe(true));
    expect(result.current.entryKinds).toEqual(['single_color']);
    expect(result.current.generators.map((item) => item.mode)).toEqual(['real']);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('uma resposta atrasada do modo anterior não reabre nem sobrescreve o escopo atual', async () => {
    mocks.delays.demo = 50;
    mocks.rows.push(generator('demo', FREE_ENTRY_KINDS), generator('real', ['single_color']));
    const { result, rerender } = renderGenerators({ userId: 'u1', mode: 'demo' });
    rerender({ userId: 'u1', mode: 'real' });
    await waitFor(() => expect(result.current.entryKinds).toEqual(['single_color']));
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(result.current.scopeLoaded).toBe(true);
    expect(result.current.entryKinds).toEqual(['single_color']);
    expect(result.current.generators.map((item) => item.mode)).toEqual(['real']);
  });

  it('mantém o rascunho após falha, evita reenvio automático e permite tentativa manual explícita', async () => {
    mocks.rows.push(generator('demo', ['single_color']));
    mocks.updateError = { message: 'falha temporária' };
    const { result, rerender } = renderGenerators({ userId: 'u1', mode: 'demo' });
    await waitFor(() => expect(result.current.scopeLoaded).toBe(true));

    let saved: boolean | undefined;
    await act(async () => { saved = await result.current.syncEntryKinds(FREE_ENTRY_KINDS); });
    expect(saved).toBe(false);
    expect(result.current.entryKinds).toEqual(FREE_ENTRY_KINDS);
    expect(mocks.update).toHaveBeenCalledTimes(1);

    rerender({ userId: 'u1', mode: 'demo' });
    expect(result.current.entryKinds).toEqual(FREE_ENTRY_KINDS);
    expect(mocks.update).toHaveBeenCalledTimes(1);

    await act(async () => { saved = await result.current.syncEntryKinds(FREE_ENTRY_KINDS); });
    expect(saved).toBe(false);
    expect(mocks.update).toHaveBeenCalledTimes(2);
  });
});
