import { describe, expect, it } from 'vitest';
import { betItemsLabel, betTargetLabel, exactNumbersLabel, filterBetItems } from '@/lib/automatoBetTargets';

const items = [
  { key: 'number:7', label: 'Número 7', numbers: [7] },
  { key: 'choice:vermelho', label: 'Vermelho', numbers: [1, 3, 5, 7] },
  { key: 'choice:zero', label: 'Zero', numbers: [0] },
  { key: 'number:3', label: 'Número 3', numbers: [3] },
];

describe('tipos de alvo do AutoRoleta', () => {
  it('mantém somente áreas externas completas', () => {
    expect(filterBetItems(items, 'outside').map((item) => item.key)).toEqual(['choice:vermelho']);
  });

  it('mantém somente números exatos e ordena o resumo', () => {
    const exact = filterBetItems(items, 'exact_numbers');
    expect(exact.map((item) => item.key)).toEqual(['number:7', 'number:3']);
    expect(exactNumbersLabel(exact)).toBe('3, 7');
  });

  it('usa linguagem simples para os dois tipos', () => {
    expect(betTargetLabel('outside')).toBe('Apostas externas');
    expect(betTargetLabel('exact_numbers')).toBe('Números exatos');
  });

  it('permite misturar áreas externas e números exatos', () => {
    const mixed = filterBetItems(items, 'mixed');
    expect(mixed.map((item) => item.key)).toEqual(['number:7', 'choice:vermelho', 'number:3']);
    expect(betTargetLabel('mixed')).toBe('Apostas mistas');
    expect(betItemsLabel(mixed, 'mixed')).toBe('Vermelho, Números 3, 7');
  });
});