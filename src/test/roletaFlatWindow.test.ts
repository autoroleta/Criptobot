import { describe, expect, it } from 'vitest';
import { flatBetWindow } from '@/lib/roletaAnalysis';

describe('flatBetWindow', () => {
  it('1 ficha: 35 tentativas, chance real 61,7% e linear 94,6% exatos', () => {
    const w = flatBetWindow(1);
    expect(w).not.toBeNull();
    expect(w!.attempts).toBe(35);
    expect(w!.chance).toBe(61.7);
    expect(w!.linearChance).toBe(94.6);
  });

  it('2 fichas: 17 tentativas, linear 91,9% exato', () => {
    const w = flatBetWindow(2);
    expect(w!.attempts).toBe(17);
    expect(w!.linearChance).toBe(91.9);
  });

  it('4 fichas: 8 tentativas', () => {
    expect(flatBetWindow(4)!.attempts).toBe(8);
  });

  it('30 fichas (frios30): 1 tentativa, linear 81,1% exato', () => {
    const w = flatBetWindow(30);
    expect(w!.attempts).toBe(1);
    expect(w!.chance).toBe(81.1);
    expect(w!.linearChance).toBe(81.1);
  });

  it('linearChance respeita teto de 99,1%', () => {
    const w = flatBetWindow(1);
    expect(w!.linearChance).toBeLessThanOrEqual(99.1);
  });

  it('mais de 35 fichas: sem janela positiva (null)', () => {
    expect(flatBetWindow(36)).toBeNull();
  });
});
