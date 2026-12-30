import { describe, expect, it } from 'vitest';
import contract from '../../docs/contracts/contrato-apostas-operai.json';
import { combineSelections, itemsCost, splitSelections, uiBetToItem, itemToUiBet } from '@/lib/advancedStrategyItems';
import { buildRaceSelection, SECTORS } from '@/lib/raceBetUi';
import { makeBet, OUTSIDE_BETS } from '@/lib/advancedBetUi';
import { advancedNumbers, raceToLegs, validateAdvancedLegs } from '../../supabase/functions/_shared/advancedBets';

const c = contract as unknown as {
  mappings: { kind: string; selection: string; grossMultiplier: number }[];
  invalidLegs: { kind: string; selection: string; chips: number }[];
};

describe('Race overlap fixture (contract)', () => {
  const race = [buildRaceSelection('neighbors', 0, 2), buildRaceSelection('neighbors', 32, 2)];
  const items = combineSelections([], race);

  it('sums one chip per occurrence: 10 chips, 6 unique numbers, R$ 5,00', () => {
    const qty = Object.fromEntries(items.map((i) => [i.numbers[0], i.chips]));
    expect(qty).toEqual({ 0: 2, 3: 1, 15: 2, 19: 1, 26: 2, 32: 2 });
    expect(itemsCost(items, 0.5)).toEqual({ chips: 10, unique: 6, total: 5 });
  });

  it('keeps quantities after save → reopen → save (JSON round trip)', () => {
    const saved = JSON.parse(JSON.stringify(items));
    const reopened = splitSelections(saved);
    expect(reopened.race.map((s) => [s.center, s.k])).toEqual([[0, 2], [32, 2]]);
    expect(combineSelections(reopened.board, reopened.race)).toEqual(items);
  });

  it('editing (removing one selection) recomputes chips without losing the other', () => {
    const { board, race: r } = splitSelections(items);
    const edited = combineSelections(board, r.filter((s) => s.center !== 32));
    expect(itemsCost(edited, 0.5)).toEqual({ chips: 5, unique: 5, total: 2.5 });
  });

  it('a board number plus Race on the same number keeps both chips', () => {
    const mixed = combineSelections([makeBet('number', [0]), makeBet('split', [34, 35])], race);
    expect(mixed.find((i) => i.key === 'number:0')?.chips).toBe(3);
    const back = splitSelections(JSON.parse(JSON.stringify(mixed)));
    expect(back.board.map((b) => b.id).sort()).toEqual(['number-0', 'split-34-35']);
    expect(combineSelections(back.board, back.race)).toEqual(mixed);
  });

  it('server legs match the contract fixture', () => {
    const { legs, totalChips } = raceToLegs(race.map((s) => s.numbers));
    expect(totalChips).toBe(10);
    expect([...legs].sort((a, b) => Number(a.selection) - Number(b.selection))).toEqual([
      { kind: 'straight', selection: '0', chips: 2 }, { kind: 'straight', selection: '3', chips: 1 },
      { kind: 'straight', selection: '15', chips: 2 }, { kind: 'straight', selection: '19', chips: 1 },
      { kind: 'straight', selection: '26', chips: 2 }, { kind: 'straight', selection: '32', chips: 2 },
    ]);
  });

  it('sectors stay flat number lists (17/12/8/7 chips)', () => {
    const counts = (['voisins', 'tiers', 'orphelins', 'zero'] as const).map((s) => itemsCost(combineSelections([], [buildRaceSelection('sector', 0, 0, s)]), 1).chips);
    expect(counts).toEqual([17, 12, 8, 7]);
    expect(SECTORS.voisins.numbers).toHaveLength(17);
  });
});

describe('Mesa avançada → saved items (contract)', () => {
  const inside = c.mappings.filter((m) => ['split', 'street', 'corner', 'sixline', 'trio', 'firstfour'].includes(m.kind));

  it('all 108 inside combinations are valid and round-trip through the UI', () => {
    expect(inside).toHaveLength(108);
    for (const m of inside) {
      expect(advancedNumbers(m.kind, m.selection)).not.toBeNull();
      const ui = { split: 'split', street: 'street', corner: 'corner', sixline: 'line', trio: 'trio', firstfour: 'firstFour' }[m.kind] as 'split';
      const item = uiBetToItem(makeBet(ui, m.selection.split('_').map(Number)));
      expect(item.key).toBe(`choice:${m.kind}:${m.selection}`);
      expect(itemToUiBet(item)?.numbers.join('_')).toBe(m.selection);
    }
  });

  it('rejects every invalid leg from the contract', () => {
    for (const l of c.invalidLegs) expect(validateAdvancedLegs([l], 0.5, 5)).not.toBeNull();
  });

  it('outside bets keep the existing keys', () => {
    expect(OUTSIDE_BETS.map((b) => uiBetToItem(b).key)).toEqual([
      'choice:duzia_1', 'choice:duzia_2', 'choice:duzia_3', 'choice:coluna_1', 'choice:coluna_2', 'choice:coluna_3',
      'choice:baixo', 'choice:alto', 'choice:par', 'choice:impar', 'choice:vermelho', 'choice:preto',
    ]);
  });

  it('plain board selections keep the old item shape (no chips field)', () => {
    expect(combineSelections([makeBet('number', [7])], [])).toEqual([{ key: 'number:7', label: 'Número 7', numbers: [7] }]);
  });
});

import { consentBetSummary } from '@/lib/realConsent';
describe('Real consent shows type, numbers, chips, chip value and total', () => {
  it('Race fixture → 10 fichas × R$ 0,50 = R$ 5,00', () => {
    const items = combineSelections([makeBet('corner', [19, 20, 22, 23])], [buildRaceSelection('neighbors', 0, 2), buildRaceSelection('neighbors', 32, 2)]);
    const s = consentBetSummary(items, 0.5);
    expect(s.lines[0]).toEqual({ type: 'Canto', numbers: '19 · 20 · 22 · 23', chips: 1 });
    expect(s.lines.find((l) => l.numbers === '0')).toEqual({ type: 'Número', numbers: '0', chips: 2 });
    expect([s.chips, s.total]).toEqual([11, 5.5]);
  });
});
