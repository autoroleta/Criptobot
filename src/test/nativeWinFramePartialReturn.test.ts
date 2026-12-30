import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { advanceDirectSequence, shouldCountAsDirectLoss } from '@/lib/autoRoletaManagement';

const sql = readFileSync('docs/migrations/0190_native_win_frame_partial_return.sql', 'utf8');
const [router, lossPath] = sql.split('CREATE OR REPLACE FUNCTION').slice(1);

describe('1win WIN frame com retorno parcial negativo (3ª entrada da Aposta Direta)', () => {
  it('o roteador envia win + payout negativo para o caminho de retorno parcial', () => {
    expect(router).toContain("public.recover_iautobet_native_real_bet");
    expect(router).toMatch(/e->>'result'='win' AND e->>'payout' ~ '\^-/);
    expect(router).toContain('recover_iautobet_native_loss_without_number(p_signal_id)');
  });
  it('win com payout positivo continua no caminho de WIN (sem regressão)', () => {
    expect(router).toContain("ELSIF e->>'result'='win' AND e->>'crash' IS NULL THEN RETURN public.recover_iautobet_native_win_without_number");
  });
  it('o caminho de retorno parcial só aceita win com payout negativo e maior que -stake', () => {
    expect(lossPath).toContain("e->>'result' NOT IN ('loss','win')");
    expect(lossPath).toContain("(e->>'payout')::numeric>=0 OR (e->>'payout')::numeric<=-q.total_stake");
    expect(lossPath).toContain('partial_return_not_feasible');
    expect(lossPath).toContain("'bookmaker_result',e->>'result'");
  });
  it('mantém lock, idempotência, rodada e continuação da Aposta Direta', () => {
    expect(lossPath).toContain("value->>'id'=q.gateway_request_id::text");
    expect(lossPath).toContain("f->>'roundId' IS DISTINCT FROM e->>'roundId'");
    expect(lossPath).toContain('duplicate_financial_record');
    expect(lossPath).toContain("'ok',true,'duplicate',true");
    expect(lossPath).toContain("l.phase NOT IN ('accepted','reconciliation_required')");
    expect(lossPath).toContain('iautobet_direct_real_continue_safe');
    expect(lossPath).toContain("iautobet_direct_advance(st.id,'stop_limite')");
  });
  it('contagem: opção ON continua, OFF conta loss direto; -0,50 nunca muda', () => {
    expect(shouldCountAsDirectLoss('win', -0.5, { continueOnStrategicWinNegativePnl: true })).toBe(false);
    expect(shouldCountAsDirectLoss('win', -0.5, {})).toBe(true);
    const on = advanceDirectSequence({ rounds: 2, wins: 2, losses: 0, gale: 0, ended: null },
      { rounds: 0, stopWins: 0, stopLosses: 1, galeCount: 0, continueOnStrategicWinNegativePnl: true }, { strategic: 'win', pnl: -0.5 });
    expect(on).toMatchObject({ rounds: 3, losses: 0, ended: null });
    const limit = advanceDirectSequence({ rounds: 2, wins: 2, losses: 0, gale: 0, ended: null },
      { rounds: 3, stopWins: 0, stopLosses: 0, galeCount: 0 }, { strategic: 'win', pnl: 1 });
    expect(limit).toMatchObject({ rounds: 3, ended: 'rodadas' });
    expect(advanceDirectSequence(limit, { rounds: 3, stopWins: 0, stopLosses: 0, galeCount: 0 }, true)).toBe(limit);
  });
});
