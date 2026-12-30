import { describe, expect, it } from 'vitest';
import {
  classifyStaleRealOperations, groupAutomatoOperations,
  isConditionObservation, operationScoreboard, sortOperationsNewestFirst, mergeConditionHistory, operationUpdatedAt, type OperationEvent,
} from '@/lib/automatoOperations';

const at = (seconds: number) => new Date(Date.UTC(2026, 10, 6, 12, 0, seconds)).toISOString();
const event = (kind: string, seconds: number, extra: Partial<OperationEvent> = {}): OperationEvent => ({
  id: `${kind}-${seconds}`, operation_id: 'observation', strategy_id: 'strategy',
  table_name: 'Auto_Roulette', kind, message: kind, created_at: at(seconds),
  meta: { condition_observation: true, financial: false }, ...extra,
});

describe('Histórico de observação da Condição de Entrada', () => {
  it('recupera a condição entre duas apostas mesmo depois de mais de 80 avisos', () => {
    const bets = groupAutomatoOperations([
      event('green', 10, { operation_id: 'first', profit: 20, meta: { financial: true } }),
      event('green', 50, { operation_id: 'second', profit: 10, meta: { financial: true } }),
      ...Array.from({ length: 100 }, (_, index) => event('analise', 100 + index, { operation_id: null })),
    ]);
    const merged = mergeConditionHistory(bets, [
      event('condicao_inicio', 20),
      event('condicao_resultado', 30, { meta: { outcome: 'loss' } }),
      event('condicao_progresso', 31, { meta: { allowed: true, progress: 1, target: 1 } }),
    ]);
    expect(merged.map((operation) => operation.id)).toEqual(['second', 'condition:observation', 'first']);
    expect(operationUpdatedAt(merged[1])).toBe(at(31));
    expect(operationScoreboard(merged, new Date(at(50)))).toEqual(operationScoreboard(bets, new Date(at(50))));
  });

  it('mescla as etapas ao vivo com a consulta dedicada sem duplicar a simulação', () => {
    const start = event('condicao_inicio', 0, { strategy_name: 'Minha estratégia' });
    const result = event('condicao_resultado', 20, { meta: { outcome: 'loss' } });
    const live = groupAutomatoOperations([start, result]);
    const merged = mergeConditionHistory(live, [result, event('condicao_progresso', 21, { meta: { allowed: true } })]);
    expect(merged).toHaveLength(1);
    expect(merged[0].strategyName).toBe('Minha estratégia');
    expect(merged[0].events).toHaveLength(3);
    expect(operationUpdatedAt(merged[0])).toBe(at(21));
    expect(live[0].events).toHaveLength(2);
  });

  it('intercala condições e apostas pela atualização mais recente, sem fixar condições no topo', () => {
    const grouped = groupAutomatoOperations([
      event('condicao_inicio', 0),
      event('condicao_resultado', 10, { meta: { outcome: 'loss' } }),
      event('sinal', 20, { operation_id: 'bet', meta: null }),
      event('green', 30, { operation_id: 'bet', profit: 10, meta: { financial: true } }),
      event('sinal', 40, { operation_id: 'pending', meta: null }),
    ]);
    const observation = grouped.find(isConditionObservation)!;
    const bet = grouped.find((operation) => operation.id === 'bet')!;
    const pending = grouped.find((operation) => operation.id === 'pending')!;
    const source = [observation, pending, bet];
    expect(sortOperationsNewestFirst(source).map((operation) => operation.id))
      .toEqual(['pending', 'bet', observation.id]);
    expect(source.map((operation) => operation.id)).toEqual([observation.id, 'pending', 'bet']);
  });

  it('usa o resultado recente, mesmo quando a observação começou antes ou continua em ciclos', () => {
    const operations = groupAutomatoOperations([
      event('condicao_inicio', 0),
      event('sinal', 10, { operation_id: 'bet', meta: null }),
      event('condicao_progresso', 30, { meta: { outcome: 'loss', observation_finished: false } }),
    ]);
    expect(isConditionObservation(sortOperationsNewestFirst(operations)[0])).toBe(true);
    const bet = operations.find((operation) => operation.id === 'bet')!;
    const finishedBet = { ...bet, status: 'won' as const, endedAt: at(40), events: [] };
    expect(sortOperationsNewestFirst([...operations.filter(isConditionObservation), finishedBet])[0].id).toBe('bet');
  });

  it('mantém tentativas e contagem juntas, fora do resultado financeiro', () => {
    const rows = [
      event('condicao_inicio', 0),
      event('condicao_tentativa', 10, { stage: 'entrada', meta: { outcome: 'loss', simulated_profit: -1 } }),
      event('condicao_tentativa', 20, { stage: 'gale1', meta: { outcome: 'win', simulated_profit: 2 } }),
      event('condicao_resultado', 21, { meta: { outcome: 'win' } }),
      event('condicao_progresso', 22, { meta: { outcome: 'win', progress: 1, target: 2 } }),
    ];
    const operations = groupAutomatoOperations(rows);
    expect(operations).toHaveLength(1);
    expect(isConditionObservation(operations[0])).toBe(true);
    expect(operations[0]).toMatchObject({ profit: 0, balance: null, endedAt: at(22) });
    expect(operations[0].events).toHaveLength(5);
    expect(operationScoreboard(operations, new Date(at(22)))).toEqual({ operations: 0, wins: 0, hitRate: 0, result: 0 });
  });

  it('não mistura bloqueio antigo com uma aposta do mesmo identificador', () => {
    const operations = groupAutomatoOperations([
      event('sinal', 0, { meta: null }),
      event('entrada_bloqueada', 1, { meta: { reason: 'Aguardando 0/2 Losses' } }),
    ]);
    expect(operations).toHaveLength(2);
    expect(operations.filter(isConditionObservation)).toHaveLength(1);
    expect(operations.find((op) => !isConditionObservation(op))?.events).toHaveLength(1);
  });

  it('exibe eventos de condição mesmo se a consulta não incluir seu início', () => {
    const [operation] = groupAutomatoOperations([
      event('condicao_resultado', 20, { meta: { outcome: 'loss' } }),
      event('condicao_progresso', 21, { meta: { outcome: 'loss', progress: 2, target: 2, allowed: true } }),
    ]);
    expect(isConditionObservation(operation)).toBe(true);
    expect(operation.events.at(-1)?.meta?.progress).toBe(2);
    expect(operation.endedAt).toBe(at(21));
  });

  it('uma observação mais nova não torna uma aposta real obsoleta', () => {
    const operations = groupAutomatoOperations([
      event('sinal', 0, { operation_id: 'real', meta: null }),
      event('condicao_inicio', 10),
    ]);
    const classified = classifyStaleRealOperations(operations, Date.parse(at(30)));
    expect(classified.find((op) => op.id === 'real')?.status).toBe('pending');
    expect(classified.find(isConditionObservation)?.status).toBe('running');
  });

  it('conta o LOSS de um ciclo sem encerrar a observação dos próximos ciclos', () => {
    const [operation] = groupAutomatoOperations([
      event('condicao_inicio', 0),
      event('condicao_tentativa', 10, { stage: 'entrada', meta: { cycle: 0, outcome: 'loss' } }),
      event('condicao_tentativa', 20, { stage: 'gale1', meta: { cycle: 0, outcome: 'loss' } }),
      event('condicao_resultado', 21, { meta: { cycle: 0, outcome: 'loss', observation_finished: false } }),
      event('condicao_progresso', 22, { meta: { cycle: 0, outcome: 'loss', progress: 1, target: 2, allowed: false, observation_finished: false } }),
    ]);
    expect(operation).toMatchObject({ status: 'running', endedAt: null, profit: 0, balance: null });
    expect(operation.events.filter((row) => row.kind === 'condicao_resultado')).toHaveLength(1);
    expect(operation.events.at(-1)?.meta?.progress).toBe(1);
    expect(operationScoreboard([operation], new Date(at(22))).operations).toBe(0);
  });

  it('preserva dois ciclos perdidos na mesma observação e encerra quando a condição é atingida', () => {
    const [operation] = groupAutomatoOperations([
      event('condicao_inicio', 0),
      event('condicao_resultado', 10, { meta: { cycle: 0, outcome: 'loss', observation_finished: false } }),
      event('condicao_progresso', 11, { meta: { cycle: 0, progress: 1, target: 2, allowed: false, observation_finished: false } }),
      event('condicao_inicio', 20, { meta: { cycle: 1 } }),
      event('condicao_resultado', 30, { meta: { cycle: 1, outcome: 'loss', observation_finished: false } }),
      event('condicao_progresso', 31, { meta: { cycle: 1, outcome: 'loss', progress: 2, target: 2, allowed: true, observation_finished: true } }),
    ]);
    expect(operation.events.filter((row) => row.kind === 'condicao_resultado')).toHaveLength(2);
    expect(operation.endedAt).toBe(at(31));
    expect(operation.events.at(-1)?.meta).toMatchObject({ progress: 2, target: 2, allowed: true });
    expect(operationScoreboard([operation], new Date(at(31)))).toEqual({ operations: 0, wins: 0, hitRate: 0, result: 0 });
  });

  it('interrupção da observação não inventa Win ou Loss', () => {
    const [operation] = groupAutomatoOperations([
      event('condicao_inicio', 0), event('condicao_cancelada', 5),
    ]);
    expect(operation.endedAt).toBe(at(5));
    expect(operation.profit).toBe(0);
    expect(operation.events.some((row) => row.kind === 'condicao_resultado')).toBe(false);
  });
});
