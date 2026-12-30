import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ConditionObservationCard, ConditionObservationGroup } from '@/components/roleta/ConditionObservationCard';
import { groupConditionObservations } from '@/lib/conditionObservationGroups';
import { groupAutomatoOperations, operationScoreboard, type OperationEvent } from '@/lib/automatoOperations';

afterEach(cleanup);

const roundId = 'f98750d9-bccf-437f-a0ad-3466812cd1e7';
const startedAt = '2026-11-06T17:33:49.068Z';
const settledAt = '2026-11-06T17:34:26.617Z';

function observation(strategy: string, number = 27): OperationEvent[] {
  return [
    {
      id: `${strategy}-start`, operation_id: strategy, strategy_id: strategy,
      strategy_name: strategy, table_name: 'Roulette_Azure',
      kind: 'condicao_inicio', message: 'Observação iniciada', created_at: startedAt,
      meta: { condition_observation: true, financial: false },
    },
    {
      id: `${strategy}-result`, operation_id: strategy, strategy_id: strategy,
      table_name: 'Roulette_Azure', kind: 'condicao_resultado',
      message: 'WIN simulado · sem movimentação de saldo.', created_at: settledAt,
      hit_number: number,
      meta: {
        condition_observation: true, financial: false, result_id: roundId,
        outcome: 'win', simulated_profit: 70, observation_finished: true,
      },
    },
  ];
}

describe('transparência das observações simultâneas', () => {
  it('reúne análises do mesmo giro em um bloco recolhido, com detalhes acessíveis', () => {
    const operations = groupAutomatoOperations([
      ...observation('Estratégia A'), ...observation('Estratégia B'),
    ]);
    const items = groupConditionObservations(operations);
    expect(items).toHaveLength(1);
    expect(items[0].kind).toBe('observations');
    render(<ConditionObservationGroup operations={operations} />);

    expect(screen.getByText('Análise de condições · sem aposta')).toBeInTheDocument();
    expect(screen.getByText(/2 estratégias observadas no mesmo giro/)).toBeInTheDocument();
    expect(screen.queryByText('Estratégia A')).not.toBeInTheDocument();
    expect(screen.queryByText('Estratégia B')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver estratégias observadas' }));
    expect(screen.getByText('Estratégia A')).toBeVisible();
    expect(screen.getByText('Estratégia B')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar estratégias observadas' }));
    expect(screen.queryByText('Estratégia A')).not.toBeInTheDocument();
  });

  it('não agrupa giros distintos, mesas diferentes ou análises sem referência pelo horário', () => {
    const events = [
      ...observation('Estratégia A'),
      ...observation('Estratégia B').map((event) => ({ ...event, table_name: 'Outra mesa' })),
      ...observation('Estratégia C').map((event) => ({
        ...event, meta: { ...event.meta, result_id: 'outro-giro' },
      })),
      ...observation('Estratégia D').map((event) => ({
        ...event, meta: { ...event.meta, result_id: null },
      })),
      ...observation('Estratégia E').map((event) => ({
        ...event, meta: { ...event.meta, result_id: null },
      })),
    ];
    expect(groupConditionObservations(groupAutomatoOperations(events))).toHaveLength(5);
  });

  it('identifica o mesmo giro nas duas estratégias sem apresentar dois ganhos financeiros', () => {
    const operations = groupAutomatoOperations([
      ...observation('Estratégia A'), ...observation('Estratégia B'),
    ]);
    render(<>{operations.map((operation) => <ConditionObservationCard key={operation.id} operation={operation} />)}</>);

    expect(screen.getAllByText('Acerto observado · sem aposta')).toHaveLength(2);
    expect(screen.getAllByText('número 27')).toHaveLength(2);
    expect(screen.getAllByText(roundId)).toHaveLength(2);
    expect(screen.getAllByText(/não representa entradas simultâneas nem ganhos na banca/)).toHaveLength(2);
    for (const badge of screen.getAllByText('Acerto observado · sem aposta')) {
      expect(badge).not.toHaveClass('text-success');
    }
    expect(operationScoreboard(operations, new Date(settledAt))).toEqual({
      operations: 0, wins: 0, hitRate: 0, result: 0,
    });
  });

  it('não omite o zero quando ele é o número observado', () => {
    const [operation] = groupAutomatoOperations(observation('Estratégia Zero', 0));
    render(<ConditionObservationCard operation={operation} />);
    expect(screen.getByText('número 0')).toBeInTheDocument();
  });

  it('preserva apenas a aposta no placar quando há várias observações do mesmo giro', () => {
    const operations = groupAutomatoOperations([
      ...observation('Estratégia A'), ...observation('Estratégia B'),
      {
        id: 'bet-start', operation_id: 'bet', strategy_id: 'bet-strategy',
        kind: 'entrada', message: 'Entrada efetuada', created_at: startedAt,
        meta: { financial: true },
      },
      {
        id: 'bet-result', operation_id: 'bet', strategy_id: 'bet-strategy',
        kind: 'green', message: 'WIN', created_at: settledAt, profit: 10,
        meta: { financial: true },
      },
    ]);
    const originalTimes = operations.map((operation) => operation.events.map((event) => event.created_at));
    const items = groupConditionObservations(operations);
    expect(items).toHaveLength(2);
    expect(items.filter((item) => item.kind === 'operation')).toHaveLength(1);
    const bet = items.find((item) => item.kind === 'operation');
    expect(bet?.kind === 'operation' && bet.operation.id).toBe('bet');
    expect(operations.map((operation) => operation.events.map((event) => event.created_at))).toEqual(originalTimes);
    expect(operationScoreboard(operations, new Date(settledAt))).toEqual({
      operations: 1, wins: 1, hitRate: 100, result: 10,
    });
  });
});
