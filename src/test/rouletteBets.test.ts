import { describe, expect, it } from 'vitest';
import {
  betChoiceWins,
  FIRST_COLUMN,
  FIRST_DOZEN,
  normalizeBetChoice,
  numbersForBetChoice,
  SECOND_COLUMN,
  SECOND_DOZEN,
  settleCanonicalBet,
  THIRD_COLUMN,
  THIRD_DOZEN,
} from '@/lib/rouletteBets';

const groups = [
  ['choice:1a_duzia', FIRST_DOZEN], ['choice:2a_duzia', SECOND_DOZEN], ['choice:3a_duzia', THIRD_DOZEN],
  ['choice:coluna_1', FIRST_COLUMN], ['choice:coluna_2', SECOND_COLUMN], ['choice:coluna_3', THIRD_COLUMN],
] as const;

describe('resolvedor canônico da roleta', () => {
  for (const number of Array.from({ length: 37 }, (_, index) => index)) {
    it(`resolve todas as dúzias e colunas para o número ${number}`, () => {
      for (const [choice, expectedNumbers] of groups) {
        expect(betChoiceWins(choice, number)).toBe(expectedNumbers.includes(number));
      }
      expect(groups.filter(([choice]) => choice.includes('duzia') && betChoiceWins(choice, number))).toHaveLength(number === 0 ? 0 : 1);
      expect(groups.filter(([choice]) => choice.includes('coluna') && betChoiceWins(choice, number))).toHaveLength(number === 0 ? 0 : 1);
    });
  }

  it('normaliza aliases históricos de todas as dúzias', () => {
    expect(['choice:1a_duzia', '1a_duzia', 'primeira_duzia', 'dozen_1', 'choice:duzia_1'].map(normalizeBetChoice)).toEqual(Array(5).fill('DOZEN_1'));
    expect(['choice:2a_duzia', '2a_duzia', 'segunda_duzia', 'dozen_2', 'choice:duzia_2'].map(normalizeBetChoice)).toEqual(Array(5).fill('DOZEN_2'));
    expect(['choice:3a_duzia', '3a_duzia', 'terceira_duzia', 'dozen_3', 'choice:duzia_3'].map(normalizeBetChoice)).toEqual(Array(5).fill('DOZEN_3'));
  });

  it('mantém zero fora de dúzias e colunas', () => {
    expect(groups.every(([choice]) => betChoiceWins(choice, 0) === false)).toBe(true);
    expect(numbersForBetChoice('choice:zero')).toEqual([0]);
  });

  it('reproduz a operação 8: 36 na terceira dúzia encerra com mais R$ 19', () => {
    expect(settleCanonicalBet('choice:3a_duzia', 10, 1, 36)).toEqual({
      ok: true,
      originalChoice: 'choice:3a_duzia',
      normalizedChoice: 'DOZEN_3',
      isWin: true,
      grossReturn: 30,
      netResult: 19,
    });
  });

  it('preserva a proteção zero e não converte chave desconhecida em perda', () => {
    expect(settleCanonicalBet('choice:1a_duzia', 10, 1, 0)).toMatchObject({ ok: true, isWin: false, grossReturn: 36, netResult: 25 });
    expect(settleCanonicalBet('choice:nao_existe', 10, 1, 20)).toEqual({ ok: false, originalChoice: 'choice:nao_existe', normalizedChoice: null, error: 'unknown_bet_choice' });
  });
});