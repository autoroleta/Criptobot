import { describe, expect, it } from 'vitest';
import { advanceDirectSequence, shouldCountAsDirectLoss, buildManagementPreview, type DirectLimits, type DirectSequenceState, type DirectSpin } from '@/lib/autoRoletaManagement';
import { consentConfigRows } from '@/lib/realConsent';
import { DEFAULT_CONFIG } from '@/hooks/useAutomato';

const start: DirectSequenceState = { rounds: 0, wins: 0, losses: 0, gale: 0, ended: null };
const run = (limits: DirectLimits, spins: DirectSpin[]) => spins.reduce((s, x) => advanceDirectSequence(s, limits, x), start);
const partial: DirectSpin = { strategic: 'win', pnl: -0.5 };
const realLoss: DirectSpin = { strategic: 'loss', pnl: -2 };
const win: DirectSpin = { strategic: 'win', pnl: 1 };

describe('Aposta Direta — WIN estratégico x P&L', () => {
  it('3 rodadas sem stops executa 1, 2 e 3', () => {
    const l = { rounds: 3, stopWins: 0, stopLosses: 0, galeCount: 0 };
    expect(run(l, [win, win]).ended).toBeNull();
    expect(run(l, [win, win, win])).toMatchObject({ rounds: 3, ended: 'rodadas' });
  });
  it('stop 1 loss + loss estratégico verdadeiro para', () => {
    expect(run({ rounds: 0, stopWins: 0, stopLosses: 1, galeCount: 0 }, [realLoss])).toMatchObject({ losses: 1, ended: 'losses' });
  });
  it('toggle OFF: WIN estratégico com -0,50 conta loss e para', () => {
    expect(run({ rounds: 0, stopWins: 0, stopLosses: 1, galeCount: 0 }, [partial])).toMatchObject({ losses: 1, ended: 'losses' });
  });
  it('toggle ON: WIN estratégico com -0,50 não conta loss e continua', () => {
    const r = run({ rounds: 0, stopWins: 0, stopLosses: 1, galeCount: 0, continueOnStrategicWinNegativePnl: true }, [partial]);
    expect(r).toMatchObject({ losses: 0, wins: 0, rounds: 1, ended: null });
  });
  it('toggle ON ainda conta loss estratégico verdadeiro', () => {
    expect(shouldCountAsDirectLoss('loss', -0.5, { continueOnStrategicWinNegativePnl: true })).toBe(true);
  });
  it('WIN com P&L positivo conta win; draw não conta loss', () => {
    expect(run({ rounds: 0, stopWins: 1, stopLosses: 0, galeCount: 0 }, [win])).toMatchObject({ wins: 1, ended: 'wins' });
    expect(shouldCountAsDirectLoss('loss', 0, {})).toBe(false);
    expect(run({ rounds: 0, stopWins: 0, stopLosses: 1, galeCount: 0 }, [{ strategic: 'loss', pnl: 0 }])).toMatchObject({ losses: 0, ended: null });
  });
  it('multiplicador fixo sem regressão', () => {
    const p = buildManagementPreview({ ...DEFAULT_CONFIG, stake: 1, gale_count: 2, gale_multiplier: 2, cycle_count: 0 }, 1);
    expect(p.rows.map((r) => r.mainStake)).toEqual([1, 2, 4]);
  });
  it('resumo do aceite Real mostra a nova opção', () => {
    const on = consentConfigRows({ direct_enabled: true, direct_stop_losses: 1, direct_continue_on_strategic_win_negative_pnl: true });
    const off = consentConfigRows({ direct_enabled: true, direct_stop_losses: 1 });
    expect(on.find((r) => r.label === 'WIN estratégico com P&L negativo')?.value).toBe('Sequência continua');
    expect(off.find((r) => r.label === 'WIN estratégico com P&L negativo')?.value).toBe('Conta como LOSS direto');
  });
});
