import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EntryConditionsPanel } from '@/components/roleta/EntryConditionsPanel';
import { DEFAULT_ENTRY_CONDITION } from '@/lib/entryConditions';

const mocks = vi.hoisted(() => ({ from: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('sonner', () => ({ toast: { success: mocks.success, error: mocks.error } }));
type Reply = { data: unknown; error: unknown };
const ok = (data: unknown = null): Reply => ({ data, error: null });
const denied: Reply = { data: null, error: { code: '42501' } };
let replies: Array<Reply | (() => Promise<Reply>)>;
let writes: Array<{ method: string; payload: Record<string, unknown> }>;
const props = { userId: 'user-1', mode: 'demo' as const, globalCounts: { gales: 0, cycles: 0 }, strategies: [{ id: 'strategy-1', name: 'Minha estratégia', chips: 1, ownManagement: false, gales: 0, cycles: 0 }] };
const saveButton = () => screen.getByRole('button', { name: 'Salvar' });
const ready = () => waitFor(() => expect(saveButton()).toBeEnabled());

beforeEach(() => {
  vi.clearAllMocks();
  replies = [];
  writes = [];
  mocks.from.mockImplementation(() => {
    const reply = replies.shift() ?? ok();
    const finish = () => typeof reply === 'function' ? reply() : Promise.resolve(reply);
    const query: Record<string, unknown> = {};
    for (const method of ['select', 'eq', 'order']) query[method] = vi.fn(() => query);
    for (const method of ['insert', 'update', 'upsert']) query[method] = vi.fn((payload: Record<string, unknown>) => { writes.push({ method, payload }); return query; });
    for (const method of ['maybeSingle', 'single', 'range']) query[method] = vi.fn(finish);
    query.then = (resolve: (value: Reply) => unknown, reject: (error: unknown) => unknown) => finish().then(resolve, reject);
    return query;
  });
});
afterEach(cleanup);

describe('salvamento da Condição de Entrada', () => {
  it('bloqueia o formulário durante o carregamento e permite tentar novamente após falha', async () => {
    replies.push(denied);
    render(<EntryConditionsPanel {...props} />);
    expect(saveButton()).toBeDisabled();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
    fireEvent.click(saveButton());
    expect(writes).toHaveLength(0);
    replies.push(ok());
    fireEvent.click(screen.getByRole('button', { name: 'Tentar carregar novamente' }));
    await ready();
  });

  it.each(['demo', 'real'] as const)('salva e recarrega a configuração global em %s', async (mode) => {
    render(<EntryConditionsPanel {...props} mode={mode} />);
    await ready();
    fireEvent.click(screen.getAllByRole('switch')[0]);
    replies.push(ok(), ok({ id: 'condition-1' }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(writes[0]).toMatchObject({ method: 'insert', payload: { enabled: true, user_id: 'user-1', mode, scope: 'global', strategy_id: null } });
    cleanup();
    replies.push(ok({ ...DEFAULT_ENTRY_CONDITION, id: 'condition-1', enabled: true }), ok([]));
    render(<EntryConditionsPanel {...props} mode={mode} />);
    await ready();
    expect(screen.getAllByRole('switch')[0]).toBeChecked();
    replies.push(ok({ id: 'condition-1' }), ok({ id: 'condition-1' }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(writes[1]?.method).toBe('update'));
    await ready();
  });

  it('não insere se a consulta antes da gravação falhar', async () => {
    render(<EntryConditionsPanel {...props} />);
    await ready();
    replies.push(denied);
    fireEvent.click(saveButton());
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('Seu acesso')));
    await ready();
    expect(writes).toHaveLength(0);
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it('sai de Salvando mesmo quando ocorre uma exceção de rede', async () => {
    render(<EntryConditionsPanel {...props} />);
    await ready();
    replies.push(ok(), () => Promise.reject(new Error('network')));
    fireEvent.click(saveButton());
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('Verifique sua conexão')));
    await ready();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it('não permite salvar sobre etapas que não carregaram', async () => {
    replies.push(ok({ ...DEFAULT_ENTRY_CONDITION, id: 'condition-1', enabled: true, stake_management_mode: 'manual' }), denied);
    render(<EntryConditionsPanel {...props} />);
    await screen.findByRole('alert');
    expect(saveButton()).toBeDisabled();
    expect(writes).toHaveLength(0);
  });

  it('salva a condição da estratégia selecionada', async () => {
    render(<EntryConditionsPanel {...props} />);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Por Estratégia' }));
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('Minha estratégia'));
    await ready();
    replies.push(ok(), ok({ id: 'condition-2' }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(writes[0].payload).toMatchObject({ scope: 'strategy', strategy_id: 'strategy-1', user_id: 'user-1' });
  });
});
