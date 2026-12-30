import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EntryKindPicker } from '@/components/roleta/EntryKindPicker';
import { LightAutomationDialog } from '@/components/roleta/light/LightAutomationDialog';

afterEach(cleanup);

const table = 'Roulette_Azure';

function setup({ restricted = false, initialTables = [] as string[], succeeds = true } = {}) {
  const onSave = vi.fn(async () => succeeds);
  const onClose = vi.fn();
  const onLockedKind = vi.fn();
  render(<LightAutomationDialog
    mode="demo"
    initialTables={initialTables}
    initialKinds={[]}
    validTables={(names) => names.filter((name) => name === table)}
    defaultKindsLabel={restricted ? '2 dúzias e 2 colunas' : 'Padrão da IA'}
    renderTables={(value, onChange) => <button type="button" aria-pressed={value.includes(table)} onClick={() => onChange([table])}>Escolher roleta</button>}
    renderKinds={(value, onChange) => <EntryKindPicker wizard value={value} onChange={onChange} allowedKinds={restricted ? ['two_dozens', 'two_columns'] : undefined} onLockedKind={onLockedKind} />}
    onSave={onSave}
    onClose={onClose}
  />);
  return { onSave, onClose, onLockedKind };
}

const next = () => fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

describe('Configurar IA no Light', () => {
  it('exige uma roleta e só salva as escolhas depois da revisão', async () => {
    const { onSave, onClose } = setup();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Escolher roleta' }));
    next();
    fireEvent.click(screen.getByRole('button', { name: /Cores/ }));
    next();
    expect(screen.getByRole('heading', { name: 'Confira sua configuração' })).toBeInTheDocument();
    expect(screen.getByText('Cores')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configuração' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenCalledWith([table], ['single_color']);
  });

  it('mostra os tipos bloqueados sem adicionar opções fora do acesso', async () => {
    const { onSave, onLockedKind } = setup({ restricted: true, initialTables: [table] });
    next();
    fireEvent.click(screen.getByRole('button', { name: /Bloqueado.*Cores/ }));
    const more = screen.getByText('Mais tipos de entrada');
    more.closest('details')!.open = true;
    fireEvent.click(screen.getByRole('button', { name: /Bloqueado.*Vizinhos do zero/ }));
    fireEvent.click(screen.getByRole('button', { name: /Bloqueado.*Seleção múltipla/ }));
    expect(onLockedKind.mock.calls).toEqual([['Cores'], ['Vizinhos do zero'], ['Seleção múltipla']]);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^2 dúzias/ }));
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configuração' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith([table], ['two_dozens']));
  });

  it('permite usar opções avançadas quando o acesso libera todos os tipos', async () => {
    const { onSave } = setup({ initialTables: [table] });
    next();
    screen.getByText('Mais tipos de entrada').closest('details')!.open = true;
    fireEvent.click(screen.getByRole('button', { name: /Tiers/ }));
    expect(screen.getByRole('combobox', { name: 'Tipo de seleção' })).toBeInTheDocument();
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configuração' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith([table], ['race_tiers']));
  });

  it('não salva o rascunho ao cancelar', () => {
    const { onSave, onClose } = setup({ restricted: true, initialTables: [table] });
    next();
    fireEvent.click(screen.getByRole('button', { name: /^2 dúzias/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('mantém a revisão aberta se não conseguir salvar', async () => {
    const { onSave, onClose } = setup({ initialTables: [table], succeeds: false });
    next();
    next();
    expect(screen.getByText('Padrão da IA')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configuração' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar configuração' })).toBeEnabled());
    expect(onSave).toHaveBeenCalledWith([table], []);
    expect(onClose).not.toHaveBeenCalled();
  });
});
