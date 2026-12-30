export function automaticStrategyPublicName(id: string): string {
  const token = id.replace(/-/g, '').slice(0, 6).toUpperCase();
  return `Modelo IA ${token || 'ATIVO'}`;
}

export const AUTOMATIC_STRATEGY_PUBLIC_DESCRIPTION = 'Modelo privado de análise preditiva';