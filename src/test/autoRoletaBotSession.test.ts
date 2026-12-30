import { describe, expect, it } from 'vitest';
import { botSessionLimits, type AutoRoletaBotSession } from '@/lib/autoRoletaBotSession';

const session: AutoRoletaBotSession = {
  mode: 'demo', enabled: true, startedAt: '2026-09-24T12:00:00Z', startingBalance: 1000,
  stopReason: null, stoppedAt: null, stoppedBalance: null,
};

describe('limites da sessão do Bot', () => {
  it('calcula os alvos a partir do saldo capturado ao ligar', () => {
    expect(botSessionLimits(session, 300, 500)).toMatchObject({ base: 1000, winTarget: 1300, lossFloor: 500 });
  });

  it('mantém limites ausentes desativados', () => {
    expect(botSessionLimits(session, 0, 0)).toMatchObject({ winTarget: null, lossFloor: null });
  });

  it('identifica uma parada persistida por limite', () => {
    expect(botSessionLimits({ ...session, enabled: false, stopReason: 'stop_loss' }, 300, 500).pausedByLimit).toBe(true);
  });

  it('não reaproveita a meta de uma sessão encerrada ao prever a próxima', () => {
    const stopped = { ...session, enabled: false, startingBalance: 20.73, stoppedBalance: 23.73, stopReason: 'stop_win' as const };
    expect(botSessionLimits(stopped, 3, 10, 23.73)).toMatchObject({ base: 23.73, winTarget: 26.73, lossFloor: 13.73, preview: true, pausedByLimit: true });
    expect(botSessionLimits(stopped, 3, 10)).toMatchObject({ base: null, winTarget: null, lossFloor: null });
    expect(botSessionLimits({ ...stopped, enabled: true, startingBalance: 23.73, stopReason: null }, 3, 10, 99)).toMatchObject({ base: 23.73, winTarget: 26.73, preview: false });
  });
});