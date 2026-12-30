import type { AutoStrategy } from '@/hooks/useAutoStrategies';
import type { UiState } from '@/lib/autoRoletaUiState';
import { friendlyTableName } from '@/lib/automatoFormat';

export type StrategyOriginFilter = 'all' | 'manual' | 'automatic' | 'ranking_import';
export type StrategyStateFilter = 'all' | 'ready' | 'active' | 'paused' | 'executing';

export type StrategyLibraryItem = {
  strategy: AutoStrategy;
  state: UiState;
};

export function strategyTechnicalCode(strategy: Pick<AutoStrategy, 'id'>) {
  return strategy.id.replace(/-/g, '').slice(0, 6).toUpperCase();
}

export function filterStrategyLibrary(
  items: StrategyLibraryItem[],
  filters: { search: string; table: string; origin: StrategyOriginFilter; state: StrategyStateFilter },
) {
  const query = filters.search.trim().toLocaleLowerCase('pt-BR');
  return items.filter(({ strategy, state }) => {
    const searchable = [
      strategy.name,
      strategyTechnicalCode(strategy),
      ...strategy.tableNames.map(friendlyTableName),
    ].join(' ').toLocaleLowerCase('pt-BR');
    return (!query || searchable.includes(query))
      && (filters.table === 'all' || strategy.tableNames.includes(filters.table))
      && (filters.origin === 'all' || (filters.origin === 'ranking_import' ? strategy.importedFromRanking === true : strategy.origin === filters.origin))
      && (filters.state === 'all' || (filters.state === 'active' ? strategy.active : filters.state === 'ready' ? state.id === 'ready' || state.id === 'executing' : state.id === filters.state));
  });
}

export function countStrategyStates(items: StrategyLibraryItem[]) {
  return items.reduce((counts, item) => {
    if (item.state.id === 'executing') counts.executing += 1;
    if (item.strategy.ready) counts.ready += 1;
    else counts.paused += 1;
    if (item.strategy.origin === 'automatic') counts.generated += 1;
    if (item.strategy.active) counts.active += 1;
    return counts;
  }, { ready: 0, generated: 0, paused: 0, executing: 0, active: 0 });
}