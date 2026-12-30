import { describe, expect, it } from 'vitest';
import { matchesOperationFilter, operationsForHistory } from '@/components/roleta/AutomatoOperationsFeed';
import { groupAutomatoOperations, operationScoreboard, type OperationEvent, type OperationStatus } from '@/lib/automatoOperations';

const statuses: OperationStatus[] = ['pending', 'running', 'won', 'drawn', 'lost', 'canceled', 'incomplete', 'blocked'];

describe('Filtros do histórico de operações', () => {
  it('mostra apostas e condições na visão completa, independentemente do resultado', () => {
    for (const status of statuses) {
      expect(matchesOperationFilter(status, 'all', false)).toBe(true);
      expect(matchesOperationFilter(status, 'all', true)).toBe(true);
    }
  });

  it('somente operações nunca inclui simulações da condição', () => {
    for (const status of statuses) {
      expect(matchesOperationFilter(status, 'bets', false)).toBe(true);
      expect(matchesOperationFilter(status, 'bets', true)).toBe(false);
    }
  });

  it('somente condições não inclui apostas', () => {
    for (const status of statuses) {
      expect(matchesOperationFilter(status, 'condition', true)).toBe(true);
      expect(matchesOperationFilter(status, 'condition', false)).toBe(false);
    }
  });

  it('ganhos e perdas continuam exclusivos das apostas', () => {
    expect(matchesOperationFilter('won', 'won', false)).toBe(true);
    expect(matchesOperationFilter('lost', 'lost', false)).toBe(true);
    expect(matchesOperationFilter('won', 'won', true)).toBe(false);
    expect(matchesOperationFilter('lost', 'lost', true)).toBe(false);
    expect(matchesOperationFilter('pending', 'running', false)).toBe(true);
  });

  it('no Demo exibe só a entrada simulada, sem observações simultâneas ou sinais não executados', () => {
    const created_at = '2026-11-06T17:34:26.617Z';
    const event = (id: string, kind: string, profit?: number): OperationEvent => ({
      id: `${id}-${kind}`, operation_id: id, strategy_id: id,
      strategy_name: id, table_name: 'Roulette_Azure',
      created_at, kind, message: kind, profit,
    });
    const operations = groupAutomatoOperations([
      event('observação A', 'condicao_inicio'),
      event('observação B', 'condicao_resultado'),
      event('bloqueada pela condição', 'entrada_bloqueada'),
      event('apenas sinal', 'sinal'),
      event('apenas preparada', 'entrada_preparada'),
      event('entrada simulada', 'entrada'),
      event('entrada simulada', 'green', 10),
    ]);
    const before = JSON.stringify(operations);
    const visible = operationsForHistory(operations, true);
    expect(visible.map((operation) => operation.id)).toEqual(['entrada simulada']);
    expect(visible[0].events.every((row) => row.created_at === created_at)).toBe(true);
    expect(operationScoreboard(visible, new Date(created_at))).toEqual({
      operations: 1, wins: 1, hitRate: 100, result: 10,
    });
    expect(JSON.stringify(operations)).toBe(before);
    expect(operationsForHistory(operations, false)).toBe(operations);
  });

  it('permite auditar apenas observações que chegaram a simular uma tentativa, sem misturar com a banca', () => {
    const created_at = '2026-11-06T17:34:26.617Z';
    const event = (id: string, kind: string): OperationEvent => ({
      id: `${id}-${kind}`, operation_id: id, strategy_id: id,
      created_at, kind, message: kind,
    });
    const operations = groupAutomatoOperations([
      event('apenas preparada', 'condicao_inicio'),
      event('loss observado', 'condicao_inicio'),
      event('loss observado', 'condicao_tentativa'),
      event('loss observado', 'condicao_resultado'),
      event('aposta demo', 'entrada'),
    ]);
    expect(operationsForHistory(operations, true).map((row) => row.id)).toEqual(['aposta demo']);
    const audit = operationsForHistory(operations, true, true);
    expect(audit.map((row) => row.id).sort()).toEqual(['aposta demo', 'loss observado']);
    expect(audit.filter((row) => matchesOperationFilter(row.status, 'condition', row.id === 'loss observado')).map((row) => row.id)).toEqual(['loss observado']);
    expect(operationScoreboard(audit, new Date(created_at))).toEqual({ operations: 0, wins: 0, hitRate: 0, result: 0 });
    expect(operationsForHistory(operations, false, true)).toBe(operations);
  });

  it('mantém a entrada Demo em andamento e resultados carregados pelo relatório', () => {
    const [running] = groupAutomatoOperations([{
      id: 'running-event', operation_id: 'running', created_at: '2026-11-06T17:34:26.617Z',
      kind: 'entrada', message: 'Entrada simulada',
    }]);
    const settled = {
      ...running, id: 'settled', status: 'won' as const, events: [],
      attempts: [{ stage: 'entrada', number: 1, result: 'won' as const, restart: 0 }],
    };
    expect(operationsForHistory([running, settled], true)).toEqual([running, settled]);
    expect(operationsForHistory([{ ...running, events: [], attempts: [] }], true)).toEqual([]);
  });
});
