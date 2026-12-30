import { describe, it, expect } from 'vitest';
import { planStatusLabel } from '@/lib/planOutcome';
describe('rótulo do plano', () => {
  it('não mostra Meta batida quando a banca terminou abaixo do início', () => {
    expect(planStatusLabel({ status: 'completed', initial_bank: 100, current_bank: 41 })).toBe('Encerrado com prejuízo');
    expect(planStatusLabel({ status: 'completed', initial_bank: 1000, current_bank: 999 })).toBe('Encerrado com prejuízo');
    expect(planStatusLabel({ status: 'completed', initial_bank: 100, final_bank: 100 })).toBe('Encerrado sem lucro');
  });
  it('Meta batida só com lucro', () => {
    expect(planStatusLabel({ status: 'completed', initial_bank: 100, current_bank: 150 })).toBe('Meta batida');
  });
});
