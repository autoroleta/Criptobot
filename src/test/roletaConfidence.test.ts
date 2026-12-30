import { describe, expect, it } from 'vitest';
import { computeConfidence } from '@/lib/roletaAnalysis';

describe('computeConfidence', () => {
  it('1 ficha em 1 entrada = 2,7% exato', () => {
    expect(computeConfidence(1, 1)).toBe(2.7);
  });

  it('2 fichas em 1 entrada = 5,4% exato', () => {
    expect(computeConfidence(2, 1)).toBe(5.4);
  });

  it('1 ficha em 3 tentativas = 7,9% exato', () => {
    expect(computeConfidence(1, 3)).toBe(7.9);
  });

  it('2 fichas em 3 tentativas = 15,4% exato', () => {
    expect(computeConfidence(2, 3)).toBe(15.4);
  });

  it('respeita o teto de 99,1%', () => {
    expect(computeConfidence(36, 3)).toBeLessThanOrEqual(99.1);
  });

  it('nunca retorna 0 ou negativo', () => {
    expect(computeConfidence(1, 1)).toBeGreaterThan(0);
  });
});
