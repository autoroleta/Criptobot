import { describe, expect, it } from 'vitest';
import { detectBet, detectZeroBet, toggleBet } from '@/lib/advancedBetUi';
// col 0: 3(top) 2 1(bottom); col 1: 6 5 4
describe('advanced bet UI hit areas', () => {
  it('centre → number', () => expect(detectBet(0, 1, 0.5, 0.5)?.label).toBe('Número 2'));
  it('vertical border → split 2/5', () => expect(detectBet(0, 1, 0.95, 0.5)?.label).toBe('Dividida 2/5'));
  it('horizontal border → split 1/2', () => expect(detectBet(0, 2, 0.5, 0.05)?.label).toBe('Dividida 1/2'));
  it('crossing → corner 1/2/4/5', () => expect(detectBet(0, 1, 0.95, 0.95)?.label).toBe('Canto 1/2/4/5'));
  it('bottom end → street 1/2/3', () => expect(detectBet(0, 2, 0.5, 0.95)?.label).toBe('Rua 1/2/3'));
  it('bottom end between streets → line 1–6', () => expect(detectBet(0, 2, 0.95, 0.95)?.label).toBe('Linha 1–6'));
  it('click again removes', () => { const b = detectBet(0, 1, 0.5, 0.5)!; expect(toggleBet(toggleBet([], b), b)).toEqual([]); });
});

describe('zero bets (UI only)', () => {
  const z = (gy: number, fx: number) => detectZeroBet(gy, fx)?.label;
  it('zero cell centre → Número 0', () => expect(z(0.5, 0.3)).toBe('Número 0'));
  it('right strip top → Dividida 0/3', () => expect(z(0.15, 0.8)).toBe('Dividida 0/3'));
  it('right strip middle → Dividida 0/2', () => expect(z(0.5, 0.8)).toBe('Dividida 0/2'));
  it('right strip lower → Dividida 0/1', () => expect(z(0.78, 0.8)).toBe('Dividida 0/1'));
  it('2/3 border → Trio 0/2/3', () => expect(z(0.34, 0.8)).toBe('Trio 0/2/3'));
  it('1/2 border → Trio 0/1/2', () => expect(z(0.66, 0.8)).toBe('Trio 0/1/2'));
  it('bottom corner → Primeiros quatro', () => expect(z(0.97, 0.8)).toBe('Primeiros quatro 0/1/2/3'));
  it('left edge of number 3 → Dividida 0/3', () => expect(detectBet(0, 0, 0.05, 0.5)?.label).toBe('Dividida 0/3'));
  it('left edge between 1 and 2 → Trio 0/1/2', () => expect(detectBet(0, 2, 0.05, 0.02)?.label).toBe('Trio 0/1/2'));
  it('regular corner unaffected', () => expect(detectBet(0, 1, 0.95, 0.95)?.label).toBe('Canto 1/2/4/5'));
});
