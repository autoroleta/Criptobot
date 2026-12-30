/**
 * Probabilidade matemática acumulada para as verificações históricas do
 * produto. Mantida separada da interface antiga porque possui regressões
 * próprias e ainda documenta os valores anteriormente apresentados.
 */
export function computeConfidence(covered: number, attempts = 3): number {
  const coveredNumbers = Math.min(36, Math.max(1, covered));
  const probability = (1 - Math.pow(1 - coveredNumbers / 37, attempts)) * 100;
  return Math.round(Math.min(99.1, Math.max(0.1, probability)) * 10) / 10;
}

/**
 * Janela de tentativas positivas em uma aposta plana de números (35:1).
 * Esta função não executa apostas e não participa do motor AutoRoleta.
 */
export function flatBetWindow(chips: number): {
  attempts: number;
  chance: number;
  linearChance: number;
} | null {
  const normalizedChips = Math.max(1, Math.floor(chips));
  const attempts = Math.floor(35 / normalizedChips);
  if (attempts < 1) return null;

  const probability = (1 - Math.pow(1 - normalizedChips / 37, attempts)) * 100;
  const chance = Math.round(Math.min(99.1, Math.max(0.1, probability)) * 10) / 10;
  const linearProbability = (normalizedChips / 37) * attempts * 100;
  const linearChance = Math.round(Math.min(99.1, Math.max(0.1, linearProbability)) * 10) / 10;

  return { attempts, chance, linearChance };
}