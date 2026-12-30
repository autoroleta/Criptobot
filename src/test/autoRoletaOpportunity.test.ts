import { describe, expect, it } from 'vitest';
import { advanceLowDetection, opportunityPhaseLabel, type LowDetectionState } from '@/lib/autoRoletaOpportunity';

const start = (balance = 1000): LowDetectionState => ({ previousLow: null, candidateLow: balance, lastBalance: balance, descending: false });

function run(values: number[]) {
  let state = start();
  const confirmations: boolean[] = [];
  for (const value of values) {
    const next = advanceLowDetection(state, value);
    state = next.state;
    confirmations.push(next.higherLowConfirmed);
  }
  return { state, confirmations };
}

describe('detecção de fundo ascendente', () => {
  it('não antecipa o fundo antes de uma subida', () => expect(run([900, 800]).confirmations).toEqual([false, false]));
  it('registra a primeira mínima sem liberar oportunidade', () => expect(run([900, 800, 850]).confirmations.at(-1)).toBe(false));
  it('confirma oportunidade quando a nova mínima é maior', () => expect(run([900, 800, 850, 825, 875]).confirmations.at(-1)).toBe(true));
  it('não confirma quando a nova mínima é igual ou menor', () => {
    expect(run([900, 800, 850, 800, 875]).confirmations.at(-1)).toBe(false);
    expect(run([900, 800, 850, 790, 875]).confirmations.at(-1)).toBe(false);
  });
  it('mantém saldo estável sem criar fundo falso', () => expect(run([1000, 1000, 1000]).state.previousLow).toBeNull());
  it('traduz todos os estados persistidos', () => expect(opportunityPhaseLabel('opportunity')).toBe('Oportunidade confirmada'));
});