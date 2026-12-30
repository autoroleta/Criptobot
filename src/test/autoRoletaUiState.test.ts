import { describe, expect, it } from 'vitest';
import { deriveBotState, deriveGeneratorState, deriveRobotConnection, deriveStrategyState } from '@/lib/autoRoletaUiState';
import type { AutoStrategyGenerator } from '@/hooks/useAutoStrategyGenerators';

describe('AutoRoleta visible states', () => {
  it('shows the retired financial connection as disabled', () => {
    const state = deriveRobotConnection();
    expect(state.label).toBe('Sem integração');
    expect(state.online).toBe(false);
  });

  it('does not call a ready strategy running while the bot is off', () => {
    const state = deriveStrategyState({ id: 's', name: 'S', publicDescription: '', mode: 'demo', readingMode: 'absence', readingCount: 1, readingItems: [], betItems: [], betTargetType: 'outside', tableNames: [], house: '', config: {} as never, managementScope: 'global', initialBalance: 1, currentBalance: 1, sessionProfit: 0, active: true, ready: true, origin: 'automatic', lifecycle: 'active', generatorId: null, updatedAt: '' }, false, null);
    expect(state.label).toBe('Disponível');
  });

  it('does not call an inactive strategy analyzing while the bot is on', () => {
    const state = deriveStrategyState({ id: 's', name: 'S', publicDescription: '', mode: 'real', readingMode: 'repetition', readingCount: 2, readingItems: [], betItems: [], betTargetType: 'outside', tableNames: [], house: '', config: {} as never, managementScope: 'global', initialBalance: 1, currentBalance: 1, sessionProfit: 0, active: false, ready: true, origin: 'manual', lifecycle: 'active', generatorId: null, updatedAt: '' }, true, null);
    expect(state.label).toBe('Reserva');
    expect(state.tone).toBe('info');
  });

  it('shows Real analyzing ready strategies only when enabled', () => {
    const connection = deriveRobotConnection();
    const state = deriveBotState({ mode: 'real', enabled: true, readyCount: 2, realAccess: true, connection });
    expect(state.label).toBe('Analisando estratégias');
    expect(state.detail).toContain('confirmação do padrão');
  });

  it('waits for a generated strategy without claiming an operation', () => {
    const connection = deriveRobotConnection();
    const state = deriveBotState({ mode: 'real', enabled: true, readyCount: 0, realAccess: true, connection });
    expect(state.label).toBe('Aguardando estratégia');
  });

  it('does not warn while ready strategies are still being switched on', () => {
    const connection = deriveRobotConnection();
    const state = deriveBotState({ mode: 'demo', enabled: true, readyCount: 2, activeCount: 0, monitoringCount: 0, realAccess: true, connection });
    expect(state.id).toBe('waiting-pattern');
  });

  it('warns when active strategies have no verified table with recent results', () => {
    const connection = deriveRobotConnection();
    const state = deriveBotState({ mode: 'real', enabled: true, readyCount: 2, activeCount: 2, monitoringCount: 0, realAccess: true, connection });
    expect(state.id).toBe('no-monitored-tables');
    expect(state.detail).toContain('recebendo resultados');
  });

  it('shows the persisted global Stop Loss reason before the off state', () => {
    const connection = deriveRobotConnection();
    const state = deriveBotState({ mode: 'demo', enabled: false, readyCount: 2, realAccess: true, connection, limitPaused: true, limitReason: 'stop_loss' });
    expect(state.id).toBe('limit-paused');
    expect(state.detail).toContain('abaixo');
  });

  it('celebrates Stop Win without changing the Stop Loss presentation', () => {
    const connection = deriveRobotConnection();
    const state = deriveBotState({ mode: 'demo', enabled: false, readyCount: 2, realAccess: true, connection, limitPaused: true, limitReason: 'stop_win' });
    expect(state.id).toBe('stop-win-reached');
    expect(state.label).toBe('Meta de ganho atingida!');
    expect(state.tone).toBe('success');
  });

  it('clearly reports a server-side safety shutdown', () => {
    const connection = deriveRobotConnection();
    const state = deriveBotState({ mode: 'real', enabled: false, readyCount: 2, realAccess: true, connection, limitPaused: true, limitReason: 'insufficient_balance' });
    expect(state.id).toBe('safety-stop-insufficient-balance');
    expect(state.label).toBe('Sistema desativado por segurança');
    expect(state.detail).toContain('saldo confirmado');
  });

  it('reports a blocking operation error as a safety shutdown', () => {
    const connection = deriveRobotConnection();
    const state = deriveBotState({ mode: 'real', enabled: false, readyCount: 2, realAccess: true, connection, limitPaused: true, limitReason: 'safety_error' });
    expect(state.id).toBe('safety-stop-error');
    expect(state.label).toBe('Sistema desativado por segurança');
  });

  it('does not show a Real integration wait as a generator error', () => {
    const generator = { id: 'g', tableName: 'Mesa Real', enabled: true, resultsSinceAnalysis: 0, analysisInterval: 50, maxActive: 3, lastAnalyzedAt: null, status: 'unavailable', statusMessage: 'Mesa aguardando confirmação da integração Real', betTargetType: 'outside', mode: 'real' } satisfies AutoStrategyGenerator;
    const state = deriveGeneratorState([generator]);
    expect(state.id).toBe('waiting-table');
    expect(state.label).toBe('Aguardando mesa disponível');
    expect(state.tone).toBe('warning');
  });

  it('distinguishes a Demo training wait from a generator failure', () => {
    const generator = {
      id: 'demo', tableName: 'Auto Roulette', enabled: true, resultsSinceAnalysis: 0,
      analysisInterval: 50, maxActive: 3, lastAnalyzedAt: null, status: 'waiting',
      statusMessage: 'Rede GRU: aguardando treino atualizado para os tipos escolhidos',
      betTargetType: 'outside', mode: 'demo',
    } satisfies AutoStrategyGenerator;
    expect(deriveGeneratorState([generator]).id).toBe('waiting-neural-training');
    expect(deriveGeneratorState([generator, { ...generator, id: 'failed', status: 'error' }]).id).toBe('error');
  });

  it('keeps generating on available Real tables when another table is unavailable', () => {
    const generators = [
      { id: 'ready', tableName: 'Auto Roulette', enabled: true, resultsSinceAnalysis: 0, analysisInterval: 50, maxActive: 3, lastAnalyzedAt: null, status: 'active', statusMessage: 'Modelos validados', betTargetType: 'outside', mode: 'real' },
      { id: 'waiting', tableName: 'Mega Roulette', enabled: true, resultsSinceAnalysis: 0, analysisInterval: 50, maxActive: 3, lastAnalyzedAt: null, status: 'unavailable', statusMessage: 'Mesa aguardando confirmação', betTargetType: 'outside', mode: 'real' },
    ] satisfies AutoStrategyGenerator[];
    const state = deriveGeneratorState(generators);
    expect(state.id).toBe('creating');
    expect(state.detail).toContain('1 mesa disponível');
    expect(state.tableNames).toEqual(['Auto Roulette']);
  });
});