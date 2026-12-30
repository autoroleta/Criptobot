import { describe, expect, it } from 'vitest';
import { classifyStaleRealOperations, groupAutomatoOperations, latestRobotStatus, operationCancellationReason, operationScoreboard, type OperationEvent } from '@/lib/automatoOperations';
import { buildBalanceCurve, operationsForChartSession } from '@/components/roleta/AutomatoBalanceChart';
import { matchesOperationFilter } from '@/components/roleta/AutomatoOperationsFeed';

const event = (id: string, kind: string, minute: number, extra: Partial<OperationEvent> = {}): OperationEvent => ({
  id, kind, created_at: `2026-09-21T12:${String(minute).padStart(2, '0')}:00Z`, message: kind,
  strategy_id: 's1', strategy_name: 'Vermelho 3x', table_name: 'Brazilian_Roulette', ...extra,
});

describe('groupAutomatoOperations', () => {
  it('encerra uma terceira tentativa recusada sem inventar loss e preserva as perdas anteriores', () => {
    const operations = groupAutomatoOperations([
      event('one', 'entrada_preparada', 1, { operation_id: 'provider-reject', stage: 'entrada' }),
      event('two', 'red', 2, { operation_id: 'provider-reject', stage: 'entrada', profit: -2 }),
      event('three', 'gale', 3, { operation_id: 'provider-reject', stage: 'gale1' }),
      event('four', 'red', 4, { operation_id: 'provider-reject', stage: 'gale1', profit: -6 }),
      event('five', 'entrada_preparada', 5, { operation_id: 'provider-reject', stage: 'gale2' }),
      event('six', 'cancelada', 6, { operation_id: 'provider-reject', stage: 'gale2', meta: { reason: 'provider_chip_limit', safety_stop: true } }),
    ]);
    expect(operations).toHaveLength(1);
    expect(operations[0]).toMatchObject({ status: 'incomplete', profit: -8 });
    expect(operations[0].attempts.filter((attempt) => attempt.result === 'lost')).toHaveLength(2);
    expect(operationCancellationReason(operations[0])).toBe('provider-chip-limit');
  });
  it('mantém a vitória comprovada na operação original após desligamento manual, sem duplicar o resultado', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada_preparada', 1, { operation_id: 'accepted' }),
      event('2', 'cancelada', 2, { operation_id: 'accepted' }),
      event('3', 'green', 3, { operation_id: 'accepted', profit: 1, balance: 104.23, meta: { financial: true, balance_confirmed: true } }),
    ]);
    expect(operations).toHaveLength(1);
    expect(operations[0]).toMatchObject({ id: 'accepted', status: 'won', profit: 1, balance: 104.23 });
    expect(operations[0]?.events.map((item) => item.kind)).toEqual(['entrada_preparada', 'cancelada', 'green']);
  });
  it('move somente sinais Real sem atualização para o relatório, mantendo perdas confirmadas e sem inventar resultado', () => {
    const first = groupAutomatoOperations([
      event('a', 'entrada_preparada', 1, { operation_id: 'old' }),
      event('b', 'red', 2, { operation_id: 'old', profit: -2, meta: { financial: true, balance_confirmed: true, balance_after: 21.73 } }),
      event('c', 'entrada_preparada', 3, { operation_id: 'fresh' }),
    ]);
    const classified = classifyStaleRealOperations(first, Date.parse('2026-09-21T12:12:00Z'));
    expect(classified.find((operation) => operation.id === 'old')).toMatchObject({ status: 'incomplete', stale: true, profit: -2 });
    expect(classified.find((operation) => operation.id === 'fresh')).toMatchObject({ status: 'pending', profit: 0 });
    expect(first.find((operation) => operation.id === 'old')?.status).toBe('running');
    const noResult = classifyStaleRealOperations(groupAutomatoOperations([event('d', 'entrada_preparada', 1)]), Date.parse('2026-09-21T12:12:00Z'))[0];
    expect(noResult).toMatchObject({ status: 'blocked', stale: true, profit: 0 });
    expect(noResult?.events).toHaveLength(1);
  });
  it('mantém somente a operação Real mais nova em andamento quando existe uma anterior órfã', () => {
    const classified = classifyStaleRealOperations(groupAutomatoOperations([
      event('1', 'entrada', 1, { operation_id: 'older', stake: 1 }),
      event('2', 'aguardando_resultado', 2, { operation_id: 'older' }),
      event('3', 'entrada_preparada', 4, { operation_id: 'newer', stake: 0.5 }),
    ]), Date.parse('2026-09-21T12:05:00Z'));
    expect(classified.find((operation) => operation.id === 'older')).toMatchObject({ status: 'blocked', stale: true });
    expect(classified.find((operation) => operation.id === 'newer')).toMatchObject({ status: 'pending' });
    expect(classified.find((operation) => operation.id === 'newer')?.stale).toBeUndefined();
    expect(classified.filter((operation) => operation.status === 'running' || operation.status === 'pending')).toHaveLength(1);
  });
  it('não mostra perda liquidada como em andamento depois que a operação seguinte já ganhou', () => {
    const classified = classifyStaleRealOperations(groupAutomatoOperations([
      event('1', 'entrada_preparada', 1, { operation_id: 'loss' }),
      event('2', 'red', 2, { operation_id: 'loss', profit: -1, meta: { financial: true, balance_confirmed: true } }),
      event('3', 'entrada_preparada', 3, { operation_id: 'win' }),
      event('4', 'green', 4, { operation_id: 'win', profit: 0.5, meta: { financial: true, balance_confirmed: true } }),
    ]), Date.parse('2026-09-21T12:05:00Z'));
    expect(classified.find((operation) => operation.id === 'loss')).toMatchObject({ status: 'incomplete', stale: true, profit: -1 });
    expect(classified.find((operation) => operation.id === 'win')).toMatchObject({ status: 'won', profit: 0.5 });
    expect(classified.some((operation) => operation.status === 'running' || operation.status === 'pending')).toBe(false);
  });
  it('mostra a estratégia Real em preparação e aceita no filtro Em andamento sem incluir encerradas', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada_preparada', 1, { operation_id: 'real-active', bet_label: 'Vermelho' }),
      event('2', 'confirmada', 2, { operation_id: 'real-active' }),
      event('3', 'entrada_preparada', 3, { operation_id: 'real-done' }),
      event('4', 'green', 4, { operation_id: 'real-done' }),
    ]);
    expect(operations.filter((operation) => matchesOperationFilter(operation.status, 'running')).map((operation) => operation.id)).toEqual(['real-active']);
    expect(operations.find((operation) => operation.id === 'real-active')).toMatchObject({ strategyName: 'Vermelho 3x', status: 'pending', betLabel: 'Vermelho' });
  });
  it('acompanha uma entrada Real preparada e aceita sem inventar resultado', () => {
    const operation = groupAutomatoOperations([
      event('1', 'entrada_preparada', 1, { operation_id: 'real-1', stake: 0.5 }),
      event('2', 'confirmada', 2, { operation_id: 'real-1' }),
    ])[0];
    expect(operation).toMatchObject({ id: 'real-1', status: 'pending', profit: 0 });
    expect(operation?.events).toHaveLength(2);
    expect(latestRobotStatus(operation?.events ?? [], true).text).toContain('Aguardando resultado');
  });
  it('distingue fila, resultado recebido e saldo consultado sem antecipar vitória ou derrota', () => {
    const operation = groupAutomatoOperations([
      event('1', 'entrada_preparada', 1, { operation_id: 'queued' }),
      event('2', 'provider_queued', 2, { operation_id: 'queued' }),
      event('3', 'provider_result', 3, { operation_id: 'queued' }),
      event('4', 'provider_balance', 4, { operation_id: 'queued' }),
    ])[0];
    expect(operation).toMatchObject({ status: 'pending', profit: 0 });
    expect(latestRobotStatus(operation.events.slice(0, 2), true).text).toContain('na fila');
    expect(latestRobotStatus(operation.events.slice(0, 3), true).text).toContain('Conferindo saldo');
    expect(latestRobotStatus(operation.events, true).text).toContain('Registrando resultado');
  });
  it('agrupa entrada, tentativas e vitória com lucro líquido', () => {
    const operations = groupAutomatoOperations([
      event('4', 'green', 4, { stage: 'gale1', profit: 10, balance: 104 }),
      event('1', 'entrada', 1, { stage: 'entrada' }), event('2', 'red', 2, { stage: 'entrada', profit: -6 }),
      event('3', 'gale', 3, { stage: 'gale1' }),
    ]);
    expect(operations).toHaveLength(1);
    expect(operations[0]).toMatchObject({ status: 'won', profit: 4, balance: 104 });
    expect(operations[0]?.attempts.map((attempt) => attempt.result)).toEqual(['lost', 'won']);
  });

  it('leva o alvo da aposta para o resumo da operação', () => {
    const explicit = groupAutomatoOperations([event('1', 'entrada', 1, { bet_label: '25, 27, 30, 32, 34, 36', bet_target_type: 'exact_numbers' })]);
    const extracted = groupAutomatoOperations([event('2', 'entrada', 2, { message: 'Entrada efetuada em Preto com ficha R$ 2,00 (total R$ 2,00) na mesa X.' })]);
    expect(explicit[0]?.betLabel).toBe('25, 27, 30, 32, 34, 36');
    expect(explicit[0]?.betTargetType).toBe('exact_numbers');
    expect(extracted[0]?.betLabel).toBe('Preto');
  });

  it('preserva o alvo original do sinal Real durante espera, bloqueio e resultado confirmado', () => {
    const signal = event('1', 'entrada_preparada', 1, {
      operation_id: 'op-real-target', bet_label: 'Alto · 19–36', bet_target_type: 'outside',
      message: 'Entrada enviada ao robô; aguardando confirmação.',
    });
    const blocked = groupAutomatoOperations([signal, event('2', 'blocked', 2, {
      operation_id: 'op-real-target', message: 'Aposta sem resultado confirmado pela 1win.',
    })])[0];
    const settled = groupAutomatoOperations([signal, event('3', 'green', 3, {
      operation_id: 'op-real-target', profit: 0.5, message: 'Resultado financeiro confirmado: operação ganhou.',
    })])[0];
    expect(blocked).toMatchObject({ status: 'blocked', betLabel: 'Alto · 19–36', betTargetType: 'outside' });
    expect(settled).toMatchObject({ status: 'won', betLabel: 'Alto · 19–36', betTargetType: 'outside' });
  });

  it('identifica uma aposta externa no relatório', () => {
    const operations = groupAutomatoOperations([event('1', 'entrada', 1, { bet_label: 'Vermelho', bet_target_type: 'outside' })]);
    expect(operations[0]).toMatchObject({ betLabel: 'Vermelho', betTargetType: 'outside' });
  });

  it('mantém uma aposta mista clara no relatório', () => {
    const operations = groupAutomatoOperations([event('1', 'entrada', 1, { bet_label: 'Vermelho + Números 3, 7', bet_target_type: 'mixed' })]);
    expect(operations[0]).toMatchObject({ betLabel: 'Vermelho + Números 3, 7', betTargetType: 'mixed' });
  });

  it('mantém recomeço na mesma operação e encerra no loss final', () => {
    const operations = groupAutomatoOperations([
      event('1', 'red', 1, { stage: 'entrada', profit: -1 }), event('2', 'loss_completo', 2, { profit: -1 }),
      event('3', 'ciclo', 3, { stage: 'ciclo1' }), event('4', 'red', 4, { stage: 'entrada', profit: -2 }),
      event('5', 'loss_completo', 5, { profit: -3 }), event('6', 'ciclo', 6, { stage: 'ciclos_esgotados' }),
    ]);
    expect(operations).toHaveLength(1);
    expect(operations[0]).toMatchObject({ status: 'lost', restarts: 1, profit: -3 });
    expect(operations[0]?.attempts).toHaveLength(2);
  });

  it('mantém operação sem resultado como em andamento e ignora eventos soltos', () => {
    const operations = groupAutomatoOperations([event('0', 'analise', 0), event('1', 'entrada', 1, { stage: 'entrada' }), event('2', 'confirmada', 2)]);
    expect(operations).toHaveLength(1);
    expect(operations[0]?.status).toBe('running');
    expect(operations[0]?.events.map((item) => item.id)).toEqual(['1', '2']);
  });

  it('abre a operação na confirmação e mantém entrada e espera no mesmo card', () => {
    const operations = groupAutomatoOperations([
      event('1', 'sinal', 1, { operation_id: 'op-1' }),
      event('2', 'entrada', 2, { operation_id: 'op-1', stage: 'entrada' }),
      event('3', 'aguardando_resultado', 3, { operation_id: 'op-1', stage: 'entrada' }),
    ]);
    expect(operations).toHaveLength(1);
    expect(operations[0]).toMatchObject({ id: 'op-1', status: 'running' });
    expect(operations[0]?.events.map((item) => item.kind)).toEqual(['sinal', 'entrada', 'aguardando_resultado']);
    expect(operations[0]?.attempts).toHaveLength(1);
  });

  it('simula entrada, perda, gale e vitória na mesma operação', () => {
    const operation = groupAutomatoOperations([
      event('1', 'sinal', 1, { operation_id: 'op-flow', event_seq: 1 }),
      event('2', 'entrada', 1, { operation_id: 'op-flow', event_seq: 2, stage: 'entrada', stake: 10 }),
      event('3', 'aguardando_resultado', 1, { operation_id: 'op-flow', event_seq: 3, stage: 'entrada' }),
      event('4', 'red', 2, { operation_id: 'op-flow', event_seq: 4, stage: 'entrada', hit_number: 2, profit: -10 }),
      event('5', 'gale', 2, { operation_id: 'op-flow', event_seq: 5, stage: 'gale1' }),
      event('6', 'entrada', 2, { operation_id: 'op-flow', event_seq: 6, stage: 'gale1', stake: 20 }),
      event('7', 'green', 3, { operation_id: 'op-flow', event_seq: 7, stage: 'gale1', hit_number: 14, profit: 20, balance: 1010 }),
    ])[0];
    expect(operation).toMatchObject({ id: 'op-flow', status: 'won', profit: 10, balance: 1010 });
    expect(operation?.attempts.map(({ result }) => result)).toEqual(['lost', 'won']);
    expect(operation?.events.map(({ id }) => id)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  });

  it('fecha as operações reais mostradas como em andamento quando os eventos finais chegam depois', () => {
    const operations = groupAutomatoOperations([
      event('1', 'sinal', 1, { operation_id: 'op-real-fresh', event_seq: 1 }),
      event('2', 'entrada', 2, { operation_id: 'op-real-fresh', event_seq: 2, stage: 'entrada' }),
      event('3', 'red', 3, { operation_id: 'op-real-fresh', event_seq: 3, stage: 'entrada', profit: -1 }),
      event('4', 'gale', 3, { operation_id: 'op-real-fresh', event_seq: 4, stage: 'gale1' }),
      event('5', 'entrada', 4, { operation_id: 'op-real-fresh', event_seq: 5, stage: 'gale1' }),
      event('6', 'green', 5, { operation_id: 'op-real-fresh', event_seq: 6, stage: 'gale1', profit: 2 }),
      event('7', 'green', 5, { operation_id: 'op-real-fresh', event_seq: 7, stage: 'gale1', profit: 2, message: 'Operação encerrada com ganho.' }),
    ]);
    expect(operations.every((operation) => operation.status === 'won')).toBe(true);
    expect(operations.some((operation) => operation.status === 'running' || operation.status === 'pending')).toBe(false);
  });

  it('simula todos os gales até a perda final', () => {
    const operation = groupAutomatoOperations([
      event('1', 'entrada', 1, { operation_id: 'op-loss', event_seq: 1, stage: 'entrada', stake: 10 }),
      event('2', 'red', 2, { operation_id: 'op-loss', event_seq: 2, stage: 'entrada', hit_number: 2, profit: -10 }),
      event('3', 'gale', 2, { operation_id: 'op-loss', event_seq: 3, stage: 'gale1' }),
      event('4', 'red', 3, { operation_id: 'op-loss', event_seq: 4, stage: 'gale1', hit_number: 4, profit: -20 }),
      event('5', 'loss_completo', 3, { operation_id: 'op-loss', event_seq: 5, stage: 'gale1', profit: -30, balance: 970 }),
    ])[0];
    expect(operation).toMatchObject({ status: 'lost', profit: -30, balance: 970 });
    expect(operation?.attempts.map(({ result }) => result)).toEqual(['lost', 'lost']);
  });

  it('encerra no descarte mesmo quando o evento terminal não traz operation_id', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada', 1, { operation_id: 'op-discard', stage: 'entrada' }),
      event('2', 'red', 2, { operation_id: 'op-discard', stage: 'entrada', profit: -10 }),
      event('3', 'loss_completo', 3, { operation_id: 'terminal-diferente', profit: -10 }),
      event('4', 'estrategia_descartada', 4, { operation_id: null }),
    ]);
    expect(operations).toHaveLength(1);
    expect(operations[0]).toMatchObject({ id: 'op-discard', status: 'lost', profit: -10 });
    expect(operations[0]?.events.map(({ kind }) => kind)).toEqual(['entrada', 'red', 'loss_completo', 'estrategia_descartada']);
  });

  it('encerra operação cancelada sem afetar acertos ou resultado', () => {
    const operations = groupAutomatoOperations([
      event('1', 'sinal', 1, { operation_id: 'op-stale', event_seq: 1 }),
      event('2', 'cancelada', 2, { operation_id: 'op-stale', event_seq: 2 }),
    ]);
    expect(operations[0]).toMatchObject({ status: 'canceled', profit: 0, balance: null });
    expect(operationScoreboard(operations, new Date('2026-09-21T20:00:00Z'))).toEqual({ operations: 0, wins: 0, hitRate: 0, result: 0 });
  });

  it('encerra imediatamente uma entrada recusada sem deixá-la em andamento', () => {
    const operations = groupAutomatoOperations([
      event('1', 'sinal', 1, { operation_id: 'op-refused', event_seq: 1 }),
      event('2', 'entrada', 2, { operation_id: 'op-refused', event_seq: 2, stage: 'entrada' }),
      event('3', 'aguardando_resultado', 3, { operation_id: 'op-refused', event_seq: 3, stage: 'entrada' }),
      event('4', 'recusada', 4, {
        operation_id: 'op-refused', event_seq: 4, stage: 'entrada', balance: 25,
        message: 'Entrada simulada recusada: saldo virtual insuficiente.',
      }),
    ]);
    expect(operations[0]).toMatchObject({ status: 'canceled', endedAt: '2026-09-21T12:04:00Z', profit: 0, balance: 25 });
    expect(operationScoreboard(operations, new Date('2026-09-21T20:00:00Z'))).toEqual({ operations: 0, wins: 0, hitRate: 0, result: 0 });
  });

  it('distingue cancelamento sem confirmação do robô de timeout da mesa', () => {
    const robot = groupAutomatoOperations([
      event('1', 'sinal', 1, { operation_id: 'op-real' }),
      event('2', 'cancelada', 2, { operation_id: 'op-real', message: 'Operação cancelada: nenhuma entrada foi confirmada pelo robô.', meta: { reason: 'real_unconfirmed', financial_impact: false } }),
    ])[0];
    const table = groupAutomatoOperations([
      event('3', 'sinal', 3, { operation_id: 'op-demo' }),
      event('4', 'cancelada', 4, { operation_id: 'op-demo', message: 'Operação cancelada — a mesa não enviou o próximo resultado dentro do prazo.' }),
    ])[0];
    expect(robot && operationCancellationReason(robot)).toBe('robot-unconfirmed');
    expect(table && operationCancellationReason(table)).toBe('table-timeout');
    expect(latestRobotStatus(robot?.events ?? [], true)).toEqual({ text: 'Entrada não confirmada. Verifique a conexão do robô.', error: true });
  });

  it('distingue interrupção por pausa explícita', () => {
    const operation = groupAutomatoOperations([
      event('1', 'sinal', 1, { operation_id: 'op-paused' }),
      event('2', 'cancelada', 2, { operation_id: 'op-paused', message: 'Operação cancelada — a estratégia foi pausada antes do próximo resultado.' }),
    ])[0];
    expect(operation && operationCancellationReason(operation)).toBe('paused');
  });

  it('identifica mesa sem integração Real como cancelamento definitivo sem aposta', () => {
    const operation = groupAutomatoOperations([
      event('1', 'sinal', 1, { operation_id: 'op-unmapped' }),
      event('2', 'cancelada', 2, {
        operation_id: 'op-unmapped',
        message: 'Mesa sem integração Real. Nenhuma entrada foi enviada.',
        meta: { reason: 'real_table_unmapped', financial_impact: false },
      }),
    ])[0];
    expect(operation).toMatchObject({ status: 'canceled', profit: 0, balance: null });
    expect(operation && operationCancellationReason(operation)).toBe('real-table-unmapped');
    expect(latestRobotStatus(operation?.events ?? [], true)).toEqual({ text: 'Mesa sem integração Real. Nenhuma entrada foi enviada.', error: true });
  });

  it('encerra empate sem contar como acerto ou perda', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada', 1, { operation_id: 'op-draw', stage: 'entrada', stake: 20 }),
      event('2', 'draw', 2, { operation_id: 'op-draw', stage: 'entrada', profit: 0, balance: 1000 }),
    ]);
    expect(operations[0]).toMatchObject({ status: 'drawn', profit: 0, balance: 1000 });
    expect(operations[0]?.attempts[0]?.result).toBe('drawn');
    expect(operationScoreboard(operations, new Date('2026-09-21T20:00:00Z'))).toEqual({ operations: 1, wins: 0, hitRate: 0, result: 0 });
  });

  it('não transforma uma perda isolada em perda definitiva', () => {
    const sameTime = '2026-09-21T12:01:00Z';
    const operations = groupAutomatoOperations([
      { ...event('3', 'red', 1, { stage: 'gale1', profit: -2 }), created_at: sameTime },
      { ...event('2', 'gale', 1, { stage: 'gale1' }), created_at: sameTime },
      { ...event('1', 'entrada', 1, { stage: 'entrada' }), created_at: sameTime },
    ].reverse());
    expect(operations).toHaveLength(1);
    expect(operations[0]?.status).toBe('running');
    expect(operations[0]?.attempts.map((attempt) => attempt.number)).toEqual([1, 2]);
  });

  it('classifica cancelamento após perda realizada como operação interrompida', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada', 1, { operation_id: 'op-incomplete', stage: 'entrada', stake: 11 }),
      event('2', 'red', 2, { operation_id: 'op-incomplete', stage: 'entrada', profit: -11, balance: 989 }),
      event('3', 'gale', 3, { operation_id: 'op-incomplete', stage: 'gale1' }),
      event('4', 'cancelada', 4, { operation_id: 'op-incomplete', stage: 'gale1' }),
    ]);
    expect(operations[0]).toMatchObject({ status: 'incomplete', profit: -11, balance: 989 });
    expect(operationScoreboard(operations, new Date('2026-09-21T20:00:00Z'))).toEqual({ operations: 0, wins: 0, hitRate: 0, result: -11 });
  });

  it('preserva duas perdas realizadas quando a terceira tentativa Real não cabe na banca', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada_preparada', 1, { operation_id: 'unfunded', stage: 'entrada' }),
      event('2', 'red', 2, { operation_id: 'unfunded', stage: 'entrada', profit: -2, balance: 23.73 }),
      event('3', 'gale', 3, { operation_id: 'unfunded', stage: 'gale1' }),
      event('4', 'red', 4, { operation_id: 'unfunded', stage: 'gale1', profit: -6, balance: 17.73 }),
      event('5', 'gale', 5, { operation_id: 'unfunded', stage: 'gale2' }),
      event('6', 'cancelada', 6, { operation_id: 'unfunded', stage: 'gale2', meta: { reason: 'insufficient_balance', required_stake: 18, confirmed_balance: 17.73 } }),
    ]);
    expect(operations[0]).toMatchObject({ status: 'incomplete', profit: -8, balance: 17.73 });
    expect(operationCancellationReason(operations[0])).toBe('insufficient-balance');
    expect(operationScoreboard(operations, new Date('2026-09-21T20:00:00Z'))).toEqual({ operations: 0, wins: 0, hitRate: 0, result: -8 });
    expect(latestRobotStatus(operations[0].events, true).text).toContain('Saldo insuficiente');
  });

  it('calcula o placar somente com operações do dia', () => {
    const operations = groupAutomatoOperations([
      event('1', 'green', 1, { stage: 'entrada', profit: 4 }),
      { ...event('2', 'red', 2, { stage: 'entrada', profit: -3 }), strategy_id: 's2' },
      { ...event('3', 'loss_completo', 3, { profit: -3 }), strategy_id: 's2' },
      { ...event('4', 'entrada', 4), strategy_id: 's3' },
    ]);
    expect(operationScoreboard(operations, new Date('2026-09-21T20:00:00Z'))).toEqual({ operations: 2, wins: 1, hitRate: 50, result: 1 });
    expect(operations[0]?.status).toBe('running');
  });

  it('mantém três tentativas perdidas em vermelho e soma seus valores', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada', 1, { stage: 'entrada' }),
      event('2', 'red', 2, { stage: 'entrada', profit: -80, balance: 920 }),
      event('3', 'gale', 3, { stage: 'gale1' }),
      event('4', 'red', 4, { stage: 'gale1', profit: -160, balance: 760 }),
      event('5', 'gale', 5, { stage: 'gale2' }),
      event('6', 'red', 6, { stage: 'gale2', profit: -320, balance: 440 }),
      event('7', 'loss_completo', 7, { stage: 'gale2' }),
    ]);
    expect(operations[0]?.attempts).toHaveLength(3);
    expect(operations[0]?.attempts.every((attempt) => attempt.result === 'lost')).toBe(true);
    expect(operations[0]).toMatchObject({ status: 'lost', profit: -560, balance: 440 });
  });
});

describe('buildBalanceCurve', () => {
  it('mostra apenas operações inteiras da sessão escolhida e inicia no saldo daquela sessão', () => {
    const operations = groupAutomatoOperations([
      event('1', 'green', 1, { operation_id: 'previous', balance: 101 }),
      event('2', 'green', 10, { operation_id: 'inside', balance: 105 }),
      event('3', 'entrada', 18, { operation_id: 'crossing' }),
      event('4', 'green', 21, { operation_id: 'crossing', balance: 110 }),
      event('5', 'green', 25, { operation_id: 'after', balance: 115 }),
    ]);
    const selected = operationsForChartSession(operations, { id: 'session-2', started_at: '2026-09-21T12:05:00Z', ended_at: '2026-09-21T12:20:00Z', starting_balance: 101 });
    expect(selected.map((operation) => operation.id)).toEqual(['inside']);
    expect(buildBalanceCurve(selected, 101, new Set(), new Set(), true).map((point) => point.balance)).toEqual([101, 105]);
    expect(operationsForChartSession(operations, undefined)).toEqual([]);
  });
  it('inclui a operação concluída exatamente no encerramento da sessão', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada', 10, { operation_id: 'last' }),
      event('2', 'green', 20, { operation_id: 'last', balance: 102 }),
    ]);
    const session = { id: 'session', started_at: '2026-09-21T12:05:00Z', ended_at: '2026-09-21T12:20:00Z', starting_balance: 100 };
    expect(operationsForChartSession(operations, session).map((operation) => operation.id)).toEqual(['last']);
    expect(buildBalanceCurve(operations, 100, new Set(), new Set(), true).map((point) => point.balance)).toEqual([100, 102]);
  });
  it('ordena operações e calcula a curva usando os saldos reais', () => {
    const operations = groupAutomatoOperations([
      event('1', 'green', 1, { profit: 20, balance: 1020 }),
      { ...event('2', 'red', 2, { profit: -30, balance: 990 }), strategy_id: 's2' },
      { ...event('3', 'loss_completo', 3, { profit: -30, balance: 990 }), strategy_id: 's2' },
    ]).map((operation, index) => ({ ...operation, balanceBefore: index === 0 ? 1020 : 1000 }));
    expect(buildBalanceCurve(operations, 1000).map((point) => point.balance)).toEqual([1000, 1020, 990]);
  });
  it('marca somente a operação cujo Stop Win foi registrado, sem inferir pelo lucro', () => {
    const operations = groupAutomatoOperations([
      event('1', 'green', 1, { operation_id: 'stop-1', profit: 3, balance: 23.73 }),
      event('2', 'green', 2, { operation_id: 'regular-2', profit: 3, balance: 26.73 }),
    ]);
    const curve = buildBalanceCurve(operations, 20.73, new Set(['stop-1']));
    expect(curve.filter((point) => point.stopWin).map((point) => [point.index, point.balance])).toEqual([[1, 23.73]]);
    expect(curve[2]?.stopWin).toBe(false);
  });
  it('marca Stop Loss amarelo somente na operação registrada, não em perdas comuns', () => {
    const operations = groupAutomatoOperations([
      event('1', 'entrada', 1, { operation_id: 'stop-loss-1' }),
      event('2', 'red', 2, { operation_id: 'stop-loss-1', profit: -3, balance: 17 }),
      event('3', 'loss_completo', 3, { operation_id: 'stop-loss-1', balance: 17 }),
      event('4', 'entrada', 4, { operation_id: 'ordinary-loss' }),
      event('5', 'red', 5, { operation_id: 'ordinary-loss', profit: -1, balance: 16 }),
      event('6', 'loss_completo', 6, { operation_id: 'ordinary-loss', balance: 16 }),
    ]);
    const curve = buildBalanceCurve(operations, 20, new Set(), new Set(['stop-loss-1']));
    expect(curve.filter((point) => point.stopLoss).map((point) => [point.index, point.balance])).toEqual([[1, 17]]);
    expect(curve[1]?.stopWin).toBe(false);
    expect(curve[2]?.stopLoss).toBe(false);
  });
});
describe('WIN estratégico com P&L negativo', () => {
  it('encerra a operação em vez de ficar em andamento', () => {
    const base = { strategy_id: 's1', table_name: 'Mega_Roulette', mode: 'real', operation_id: 'op1', stake: 2, balance: null, event_seq: null } as const;
    const events = [
      { ...base, id: 'e1', kind: 'entrada_preparada', message: '', stage: 'entrada', profit: null, meta: null, created_at: '2026-10-13T03:20:25Z' },
      { ...base, id: 'e2', kind: 'red', message: '', stage: 'entrada', profit: -0.5, meta: { strategic_result: 'win', financial_result: 'loss' }, created_at: '2026-10-13T03:21:50Z' },
    ] as unknown as OperationEvent[];
    const [op] = groupAutomatoOperations(events);
    expect(op.status).toBe('lost');
    expect(op.profit).toBe(-0.5);
  });
});
