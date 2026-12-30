import { describe, expect, it } from 'vitest';
import { auditVerdict, auditWarnings, type WagerAuditOperation } from '@/lib/wagerAudit';

const operation: WagerAuditOperation = {
  operation_id: 'operation-1', last_at: '2026-01-01T00:00:00Z', mode: 'real',
  strategy_id: null, strategy_name: 'Estratégia', strategy_origin: 'automatic', table_name: 'Roulette',
  target: 'Vermelho', target_area: 'cor', signal_id: 'signal-1', events: [],
};

describe('auditoria de apostas', () => {
  it('não converte aceite, saldo ou bloqueio em perda', () => {
    const pending: WagerAuditOperation = { ...operation, events: [{ at: operation.last_at, source: 'dispatch', kind: 'accepted', ack_status: 'accepted', bet_id: 'bet-1', balance_before: 15.23 }] };
    expect(auditVerdict(pending)).toBe('Aceite registrado · resultado pendente');
    expect(auditWarnings(pending)).toContain('Não há liquidação financeira confirmada para esta operação. Não classificar como vitória ou perda.');
    expect(auditVerdict({ ...pending, events: [...pending.events, { at: operation.last_at, source: 'lock', kind: 'blocked_unconfirmed' }] })).toContain('Bloqueada');
  });

  it('classifica liquidação somente pelo registro financeiro', () => {
    expect(auditVerdict({ ...operation, events: [{ at: operation.last_at, source: 'dispatch', kind: 'result_received', bookmaker_result: 'win' }] })).toContain('liquidação não registrada');
    expect(auditVerdict({ ...operation, events: [{ at: operation.last_at, source: 'settlement', kind: 'green', profit: 1, balance_source: '1win_balance_api' }] })).toBe('Liquidação registrada');
  });

  it('não mistura alerta de saldo 1win com Demo', () => {
    expect(auditWarnings({ ...operation, mode: 'demo', events: [] })).toEqual([]);
  });

  it('identifica interrupção por saldo insuficiente sem apagar perdas já liquidadas', () => {
    const interrupted: WagerAuditOperation = { ...operation, events: [
      { at: operation.last_at, source: 'settlement', kind: 'red', profit: -2, balance_source: '1win_balance_api' },
      { at: operation.last_at, source: 'settlement', kind: 'red', profit: -6, balance_source: '1win_balance_api' },
      { at: operation.last_at, source: 'dispatch', kind: 'acknowledged', stake: 18, ack_status: 'failed', ack_error: 'insufficient_balance' },
      { at: operation.last_at, source: 'strategy', kind: 'cancelada', reason: 'insufficient_balance', balance: 17.73 },
    ] };
    expect(auditVerdict(interrupted)).toBe('Interrompida · resultados anteriores registrados');
    expect(auditWarnings(interrupted)).not.toContain('Há erro de confirmação registrado pela integração.');
  });
});