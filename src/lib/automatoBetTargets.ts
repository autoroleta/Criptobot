import type { BetTargetType, StrategyItem } from '@/hooks/useAutoStrategies';

export const betTargetLabel = (type: BetTargetType) => type === 'outside' ? 'Apostas externas' : type === 'mixed' ? 'Apostas mistas' : 'Números exatos';

export function isCompatibleBetItem(item: StrategyItem, type: BetTargetType) {
  if (type === 'mixed') return item.key.startsWith('number:') || (item.key.startsWith('choice:') && item.key !== 'choice:zero');
  return type === 'outside' ? item.key.startsWith('choice:') && item.key !== 'choice:zero' : item.key.startsWith('number:');
}

export function filterBetItems(items: StrategyItem[], type: BetTargetType) {
  return items.filter((item) => isCompatibleBetItem(item, type));
}

export function exactNumbersLabel(items: StrategyItem[]) {
  return [...new Set(items.flatMap((item) => item.numbers))].sort((a, b) => a - b).join(', ');
}

export function betItemsLabel(items: StrategyItem[], type: BetTargetType) {
  if (type === 'outside') return items.map((item) => item.label).join(', ');
  if (type === 'exact_numbers') return exactNumbersLabel(items);
  const outside = items.filter((item) => item.key.startsWith('choice:')).map((item) => item.label);
  const exact = exactNumbersLabel(items.filter((item) => item.key.startsWith('number:')));
  return [...outside, exact ? `Números ${exact}` : ''].filter(Boolean).join(', ');
}

export function betSummaryLabel(items: StrategyItem[], type: BetTargetType) {
  if (type === 'exact_numbers') {
    const numbers = exactNumbersLabel(items);
    const count = numbers ? numbers.split(', ').length : 0;
    return `${count} ${count === 1 ? 'número exato' : 'números exatos'}: ${numbers}`;
  }
  return `${items.length} ${items.length === 1 ? 'aposta' : 'apostas'}: ${betItemsLabel(items, type)}`;
}