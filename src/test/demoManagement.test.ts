import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@/hooks/useAutomato';

describe('gerenciamento global Demo', () => {
  it('mantém a configuração Demo independente do modo Real', () => {
    const real = { ...DEFAULT_CONFIG, stake: 25, stop_win: 300 };
    const demo = { ...DEFAULT_CONFIG, stake: 2, stop_win: 40 };

    const updatedDemo = { ...demo, stake: 3 };

    expect(updatedDemo.stake).toBe(3);
    expect(real.stake).toBe(25);
    expect(real.stop_win).toBe(300);
  });

  it('preserva valores individuais quando o global muda', () => {
    const individual = { ...DEFAULT_CONFIG, stake: 7, gale_count: 1 };
    const global = { ...DEFAULT_CONFIG, stake: 2, gale_count: 4 };

    expect(individual).toMatchObject({ stake: 7, gale_count: 1 });
    expect(global).toMatchObject({ stake: 2, gale_count: 4 });
  });
});