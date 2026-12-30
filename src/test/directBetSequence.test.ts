import { describe, expect, it } from 'vitest';
import { advanceDirectSequence, type DirectLimits, type DirectSequenceState } from '@/lib/autoRoletaManagement';

const start: DirectSequenceState = { rounds: 0, wins: 0, losses: 0, gale: 0, ended: null };
const run = (limits: DirectLimits, spins: boolean[]) => spins.reduce((s, won) => advanceDirectSequence(s, limits, won), start);

describe('Aposta Direta', () => {
  it('conta win em qualquer gale como 1 win e volta ao gale 0', () => {
    const limits = { rounds: 0, stopWins: 5, stopLosses: 0, galeCount: 2 };
    expect(run(limits, [true])).toMatchObject({ wins: 1, rounds: 1, gale: 0 });
    expect(run(limits, [false, true])).toMatchObject({ wins: 1, rounds: 1, gale: 0 });
    expect(run(limits, [false, false, true])).toMatchObject({ wins: 1, rounds: 1, gale: 0 });
  });
  it('só conta loss depois de perder todos os gales', () => {
    const limits = { rounds: 0, stopWins: 0, stopLosses: 1, galeCount: 2 };
    expect(run(limits, [false, false])).toMatchObject({ losses: 0, gale: 2, ended: null });
    expect(run(limits, [false, false, false])).toMatchObject({ losses: 1, rounds: 1, ended: 'losses' });
  });
  it('rodadas contam só ciclos completos', () => {
    const limits = { rounds: 2, stopWins: 0, stopLosses: 0, galeCount: 2 };
    expect(run(limits, [false, false, true]).ended).toBeNull();
    expect(run(limits, [false, false, true, true]).ended).toBe('rodadas');
  });
  it('o primeiro critério atingido encerra e nada avança depois', () => {
    const limits = { rounds: 5, stopWins: 2, stopLosses: 3, galeCount: 0 };
    const ended = run(limits, [true, false, true]);
    expect(ended).toMatchObject({ ended: 'wins', rounds: 3 });
    expect(advanceDirectSequence(ended, limits, true)).toBe(ended);
  });
  it('critérios em zero ficam desligados', () => {
    expect(run({ rounds: 0, stopWins: 0, stopLosses: 0, galeCount: 0 }, Array(20).fill(true)).ended).toBeNull();
  });
});
