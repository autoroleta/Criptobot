import { describe, expect, it } from 'vitest';
import type { AutoStrategy } from '@/hooks/useAutoStrategies';
import { countStrategyStates, filterStrategyLibrary, strategyTechnicalCode } from '@/lib/autoRoletaStrategyLibrary';

const strategy = (partial: Partial<AutoStrategy>): AutoStrategy => ({
  id: 'abcdef12-3456-7890-abcd-ef1234567890', name: 'Modelo IA ABCDEF', publicDescription: 'Modelo preditivo', mode: 'demo',
  readingMode: 'repetition', readingCount: 2, readingItems: [], betItems: [], betTargetType: 'outside',
  tableNames: ['french_roulette'], house: 'apostaonline', config: {} as AutoStrategy['config'], managementScope: 'global',
  initialBalance: 1000, currentBalance: 1000, sessionProfit: 0, active: false, ready: false, origin: 'automatic',
  lifecycle: 'active', generatorId: null, sourceDemoStrategyId: null, updatedAt: '2026-09-24T00:00:00Z', ...partial,
});

describe('biblioteca de estratégias', () => {
  it('busca por nome, código público e mesa sem acessar o padrão automático', () => {
    const item = { strategy: strategy({}), state: { id: 'generated', label: 'Gerada', detail: '', tone: 'neutral' as const } };
    expect(strategyTechnicalCode(item.strategy)).toBe('ABCDEF');
    expect(filterStrategyLibrary([item], { search: 'French', table: 'all', origin: 'all', state: 'all' })).toHaveLength(1);
    expect(filterStrategyLibrary([item], { search: 'ABCDEF', table: 'all', origin: 'all', state: 'all' })).toHaveLength(1);
  });

  it('separa disponíveis, geradas e efetivamente ativas', () => {
    const items = [
      { strategy: strategy({ ready: true }), state: { id: 'ready', label: 'Em uso', detail: '', tone: 'info' as const } },
      { strategy: strategy({ id: '2', ready: false }), state: { id: 'paused', label: 'Pausada', detail: '', tone: 'neutral' as const } },
      { strategy: strategy({ id: '3', origin: 'manual', ready: false }), state: { id: 'paused', label: 'Pausada', detail: '', tone: 'neutral' as const } },
    ];
    expect(countStrategyStates(items)).toMatchObject({ ready: 1, generated: 2, paused: 2, active: 0 });
  });

  it('filtra modelos em análise apenas quando efetivamente ativos', () => {
    const available = { strategy: strategy({ ready: true }), state: { id: 'ready', label: 'Disponível', detail: '', tone: 'info' as const } };
    const analyzing = { strategy: strategy({ id: '2', mode: 'real', ready: true, active: true }), state: { id: 'ready', label: 'Em análise', detail: '', tone: 'success' as const } };
    expect(filterStrategyLibrary([available, analyzing], { search: '', table: 'all', origin: 'all', state: 'active' })).toEqual([analyzing]);
  });
});