import { describe, it, expect } from 'vitest';
import { FIXED_CRASH_RANGES, inRange, matchesPattern, settleDemoSlot, slotOrders, validateSlots, validateRange } from '@/lib/crashBets';

const [lt2, r25, r510, gt10] = FIXED_CRASH_RANGES;

describe('faixas fixas', () => {
  it('limites: 2x entra em 2x a 5x, não em Abaixo de 2x', () => {
    expect(inRange(1.99, lt2)).toBe(true);
    expect(inRange(2, lt2)).toBe(false);
    expect(inRange(2, r25)).toBe(true);
    expect(inRange(5, r510)).toBe(true);
    expect(inRange(10, gt10)).toBe(true);
  });
  it('faixa personalizada inválida é recusada', () => {
    expect(validateRange({ min: 3, max: 1.5 })).not.toBeNull();
    expect(validateRange({ min: 1.5, max: 3 })).toBeNull();
  });
});

describe('padrão', () => {
  it('Abaixo de 2x → Abaixo de 2x → 2x a 5x casa só na ordem', () => {
    expect(matchesPattern([7, 1.2, 1.5, 3], [lt2, lt2, r25])).toBe(true);
    expect(matchesPattern([7, 3, 1.5, 1.2], [lt2, lt2, r25])).toBe(false);
  });
});

describe('slots dos jogos Crash', () => {
  it('dois slots: stake cheio em cada um, alvos individuais', () => {
    const o = slotOrders('lucky_jet', 5, [{ slot: 0, autoCashOut: 1.5 }, { slot: 1, autoCashOut: 3 }]);
    expect(o).toEqual([
      { game: 'lucky_jet', stake: 5, autoCashOut: 1.5, slotIndex: 0 },
      { game: 'lucky_jet', stake: 5, autoCashOut: 3, slotIndex: 1 },
    ]);
  });
  it('todos os jogos aceitam slot 0, slot 1 ou ambos', () => {
    for (const g of ['lucky_jet', 'rocket_queen', 'rocket_x', 'crash'] as const) {
      expect(validateSlots(g, [{ slot: 0, autoCashOut: 2 }, { slot: 1, autoCashOut: 3 }])).toBeNull();
      expect(validateSlots(g, [{ slot: 1, autoCashOut: 2 }])).toBeNull();
    }
    expect(slotOrders('rocket_x', 2, [{ slot: 1, autoCashOut: 4 }])).toEqual([{ game: 'rocket_x', stake: 2, autoCashOut: 4, slotIndex: 1 }]);
  });
  it('slots liquidam de forma independente', () => {
    expect(settleDemoSlot(5, 1.5, 2.1)).toEqual({ result: 'win', profit: 2.5 });
    expect(settleDemoSlot(5, 3, 2.1)).toEqual({ result: 'loss', profit: -5 });
  });
});

import { fromBetsvcGame } from '@/lib/crashBets';
describe('nomes do betsvc', () => {
  it('luckyjet, rocketqueen, rocketx e crash viram os jogos do módulo', () => {
    expect(fromBetsvcGame('luckyjet')).toBe('lucky_jet');
    expect(fromBetsvcGame('rocketqueen')).toBe('rocket_queen');
    expect(fromBetsvcGame('rocketx')).toBe('rocket_x');
    expect(fromBetsvcGame('crash')).toBe('crash');
    expect(fromBetsvcGame('aviator')).toBeNull();
  });
});
