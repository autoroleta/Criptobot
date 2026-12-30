import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { AutoRoletaStrategyLibrary } from '@/components/roleta/AutoRoletaStrategies';
import type { AutoStrategy } from '@/hooks/useAutoStrategies';
import type { AutomatoOperation } from '@/lib/automatoOperations';

vi.mock('@/components/roleta/EntryConditionBadge', () => ({ EntryConditionBadge: () => null }));
vi.mock('@/components/roleta/EntryKindPicker', () => ({ EntryKindPicker: () => null }));
afterEach(cleanup);

const strategy = (partial: Partial<AutoStrategy> = {}): AutoStrategy => ({
  id: 'strategy-1', name: 'Teste pós loss', publicDescription: '', mode: 'demo',
  readingMode: 'repetition', readingCount: 2, readingItems: [], betItems: [], betTargetType: 'outside',
  tableNames: ['french_roulette'], house: 'apostaonline', config: {} as AutoStrategy['config'],
  managementScope: 'global', initialBalance: 1000, currentBalance: 1200, sessionProfit: 200,
  active: false, ready: false, origin: 'manual', lifecycle: 'active', generatorId: null,
  updatedAt: '2026-11-06T17:16:43Z', ...partial,
});

const operation = (id: string, strategyId: string, profit: number): AutomatoOperation => ({
  id, strategyId, strategyName: 'Teste pós loss', tableName: 'French Roulette',
  betLabel: 'Par', betTargetType: 'outside', startedAt: '2026-11-06T17:00:00Z',
  endedAt: '2026-11-06T17:01:00Z', status: profit > 0 ? 'won' : 'lost',
  attempts: [], restarts: 0, profit, balance: null, events: [],
});

function show(strategies: AutoStrategy[], operations: AutomatoOperation[]) {
  return render(<AutoRoletaStrategyLibrary
    strategies={strategies} operations={operations} botEnabled={false}
    automaticStrategiesEnabled={false} automaticStrategiesBusy={false}
    selectedIds={new Set<string>()} deleting={false}
    onSelect={vi.fn()} onSelectAll={vi.fn()} onClearSelection={vi.fn()}
    onDeleteSelected={vi.fn()} onToggleAutomaticStrategies={vi.fn()}
    onToggleReady={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} onCreate={vi.fn()}
  />);
}

const summaryValue = () => screen.getByText('Melhor resultado da sessão').previousElementSibling;
const bestHighlight = () => within(screen.getByText('Melhor desempenho').closest('article')!);

describe('resultado financeiro da biblioteca de estratégias', () => {
  it.each(['demo', 'real'] as const)('usa a sessão positiva, não o recorte recente negativo, no %s', (mode) => {
    show([strategy({ mode })], [operation('loss', 'strategy-1', -300), operation('win', 'strategy-1', 100)]);
    expect(summaryValue()).toHaveTextContent(/\+R\$\s*200,00/);
    expect(summaryValue()).toHaveClass('text-success');
    expect(bestHighlight().getByText(/\+R\$\s*200,00/)).toHaveClass('text-success');
    expect(screen.getAllByText(/\+R\$\s*200,00/)).toHaveLength(3);
    expect(screen.queryByText(/−R\$\s*200,00/)).not.toBeInTheDocument();
    expect(bestHighlight().getByText('Operações recentes')).toBeInTheDocument();
    expect(bestHighlight().getByText('50%')).toBeInTheDocument();
  });

  it('classifica os destaques pelo resultado da sessão, sem favorecer o recorte parcial', () => {
    show([strategy(), strategy({ id: 'strategy-2', name: 'Outra estratégia', sessionProfit: 100 })], [
      operation('loss', 'strategy-1', -200), operation('win', 'strategy-2', 500),
    ]);
    expect(bestHighlight().getByText('Teste pós loss')).toBeInTheDocument();
    expect(summaryValue()).toHaveTextContent(/\+R\$\s*200,00/);
  });

  it('mantém o resultado da sessão mesmo quando suas operações não estão no recorte carregado', () => {
    show([strategy()], []);
    expect(summaryValue()).toHaveTextContent(/\+R\$\s*200,00/);
    expect(bestHighlight().getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('NaN%')).not.toBeInTheDocument();
  });

  it('preserva o sinal negativo quando a sessão realmente está no prejuízo', () => {
    show([strategy({ sessionProfit: -200, currentBalance: 800 })], [operation('win', 'strategy-1', 100)]);
    expect(summaryValue()).toHaveTextContent(/−R\$\s*200,00/);
    expect(summaryValue()).toHaveClass('text-destructive');
    expect(screen.getAllByText(/−R\$\s*200,00/)).toHaveLength(3);
  });
});
