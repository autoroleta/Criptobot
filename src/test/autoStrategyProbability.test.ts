import { describe, expect, it } from 'vitest';
import { AUTO_ROULETTE_REGIONS, rankRouletteRegions, scoreRouletteRegions } from '@/lib/autoStrategyProbability';

describe('probabilidade do gerador automático', () => {
  it('cobre todas as áreas e todos os números de 0 a 36 corretamente', () => {
    expect(new Set(AUTO_ROULETTE_REGIONS.map((region) => region.family))).toEqual(new Set(['cor', 'paridade', 'metade', 'duzia', 'coluna']));
    for (const number of Array.from({ length: 37 }, (_, index) => index)) {
      const matches = AUTO_ROULETTE_REGIONS.filter((region) => region.numbers.includes(number));
      expect(matches.filter((region) => region.family === 'cor')).toHaveLength(number === 0 ? 0 : 1);
      expect(matches.filter((region) => region.family === 'paridade')).toHaveLength(number === 0 ? 0 : 1);
      expect(matches.filter((region) => region.family === 'metade')).toHaveLength(number === 0 ? 0 : 1);
      expect(matches.filter((region) => region.family === 'duzia')).toHaveLength(number === 0 ? 0 : 1);
      expect(matches.filter((region) => region.family === 'coluna')).toHaveLength(number === 0 ? 0 : 1);
    }
  });

  it('usa as probabilidades-base europeias de 18/37 e 12/37', () => {
    const scores = scoreRouletteRegions(Array.from({ length: 370 }, (_, index) => index % 37));
    for (const score of scores) expect(score.baseRate).toBeCloseTo(score.numbers.length / 37, 10);
  });

  it('normaliza áreas de coberturas diferentes antes de ranquear', () => {
    const history = [...Array(100).fill(0), ...Array.from({ length: 400 }, (_, index) => (index % 36) + 1)];
    const ranked = rankRouletteRegions(history);
    expect(ranked).toHaveLength(12);
    expect(ranked.every((candidate) => Number.isFinite(candidate.normalizedDeviation))).toBe(true);
  });

  it('não depende da ordem alfabética para escolher a melhor evidência', () => {
    const history = [...Array(100).fill(2), ...Array(400).fill(1)];
    const ranked = rankRouletteRegions(history);
    expect(ranked[0].key).not.toBe([...ranked].sort((a, b) => a.key.localeCompare(b.key))[0].key);
  });
});