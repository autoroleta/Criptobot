export type RouletteFamily = 'cor' | 'paridade' | 'metade' | 'duzia' | 'coluna';
export type AutomaticPattern = 'absence' | 'repetition' | 'alternation' | 'combination';

export type RouletteRegion = {
  family: RouletteFamily;
  key: string;
  label: string;
  numbers: number[];
};

export const AUTO_ROULETTE_REGIONS: RouletteRegion[] = [
  { family: 'cor', key: 'vermelho', label: 'Vermelho', numbers: [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36] },
  { family: 'cor', key: 'preto', label: 'Preto', numbers: [2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35] },
  { family: 'paridade', key: 'par', label: 'Par', numbers: Array.from({ length: 18 }, (_, index) => (index + 1) * 2) },
  { family: 'paridade', key: 'impar', label: 'Ímpar', numbers: Array.from({ length: 18 }, (_, index) => index * 2 + 1) },
  { family: 'metade', key: 'baixo', label: 'Baixo · 1–18', numbers: Array.from({ length: 18 }, (_, index) => index + 1) },
  { family: 'metade', key: 'alto', label: 'Alto · 19–36', numbers: Array.from({ length: 18 }, (_, index) => index + 19) },
  { family: 'duzia', key: '1a_duzia', label: '1ª dúzia', numbers: Array.from({ length: 12 }, (_, index) => index + 1) },
  { family: 'duzia', key: '2a_duzia', label: '2ª dúzia', numbers: Array.from({ length: 12 }, (_, index) => index + 13) },
  { family: 'duzia', key: '3a_duzia', label: '3ª dúzia', numbers: Array.from({ length: 12 }, (_, index) => index + 25) },
  { family: 'coluna', key: 'coluna_1', label: '1ª coluna', numbers: Array.from({ length: 12 }, (_, index) => index * 3 + 1) },
  { family: 'coluna', key: 'coluna_2', label: '2ª coluna', numbers: Array.from({ length: 12 }, (_, index) => index * 3 + 2) },
  { family: 'coluna', key: 'coluna_3', label: '3ª coluna', numbers: Array.from({ length: 12 }, (_, index) => index * 3 + 3) },
];

export type RegionProbability = RouletteRegion & {
  baseRate: number;
  observedRate: number;
  validationRate: number;
  normalizedDeviation: number;
};

export function scoreRouletteRegions(history: number[], validationSize = 100): RegionProbability[] {
  const clean = history.filter((number) => Number.isInteger(number) && number >= 0 && number <= 36);
  const split = Math.min(validationSize, Math.max(0, clean.length - 1));
  const validation = clean.slice(0, split);
  const analysis = clean.slice(split);
  return AUTO_ROULETTE_REGIONS.map((region) => {
    const baseRate = region.numbers.length / 37;
    const hits = analysis.filter((number) => region.numbers.includes(number)).length;
    const expected = analysis.length * baseRate;
    const deviation = analysis.length ? (expected - hits) / Math.sqrt(analysis.length * baseRate * (1 - baseRate)) : 0;
    return {
      ...region,
      baseRate,
      observedRate: analysis.length ? hits / analysis.length : 0,
      validationRate: validation.length ? validation.filter((number) => region.numbers.includes(number)).length / validation.length : 0,
      normalizedDeviation: deviation,
    };
  });
}

export function rankRouletteRegions(history: number[], validationSize = 100) {
  return scoreRouletteRegions(history, validationSize).sort((left, right) => {
    const leftStability = Math.abs(left.validationRate - left.baseRate);
    const rightStability = Math.abs(right.validationRate - right.baseRate);
    return right.normalizedDeviation - left.normalizedDeviation || leftStability - rightStability || left.key.localeCompare(right.key);
  });
}