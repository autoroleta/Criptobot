export interface WagerAuditEvent {
  at: string;
  source: 'strategy' | 'dispatch' | 'settlement' | 'lock';
  kind: string;
  stage?: string | null;
  message?: string | null;
  record_id?: string | null;
  signal_id?: string | null;
  bet_id?: string | null;
  round_id?: string | null;
  result_id?: string | null;
  table_name?: string | null;
  target?: string | null;
  target_area?: string | null;
  target_numbers?: number[] | null;
  chip?: number | null;
  stake?: number | null;
  profit?: number | null;
  balance?: number | null;
  balance_before?: number | null;
  balance_after?: number | null;
  balance_source?: string | null;
  bookmaker_result?: string | null;
  bookmaker_payout?: number | string | null;
  hit_number?: number | string | null;
  ack_status?: string | null;
  ack_error?: string | null;
  ack_note?: string | null;
  provider_state?: string | null;
  reason?: string | null;
  legs?: unknown;
  active?: boolean;
}

export interface WagerAuditOperation {
  operation_id: string;
  last_at: string;
  mode: 'real' | 'demo';
  strategy_id: string | null;
  strategy_name: string | null;
  strategy_origin: string | null;
  table_name: string | null;
  target: string | null;
  target_area: string | null;
  signal_id: string | null;
  events: WagerAuditEvent[];
}

/** A gateway acknowledgement or result frame is not a financial settlement. */
export function auditVerdict(operation: WagerAuditOperation) {
  const settled = operation.events.some((event) => event.source === 'settlement' && ['green', 'red', 'draw'].includes(event.kind));
  if (operation.events.some((event) => event.reason === 'insufficient_balance' || event.ack_error === 'insufficient_balance'))
    return settled ? 'Interrompida · resultados anteriores registrados' : 'Interrompida · saldo insuficiente';
  if (settled) return 'Liquidação registrada';
  if (operation.events.some((event) => event.kind === 'blocked' || event.kind === 'blocked_unconfirmed')) return 'Bloqueada · resultado não confirmado';
  if (operation.events.some((event) => event.source === 'dispatch' && event.kind === 'result_received')) return 'Resposta recebida · liquidação não registrada';
  if (operation.events.some((event) => event.source === 'dispatch' && event.kind === 'accepted' && ['accepted', 'queued'].includes(event.ack_status ?? ''))) return 'Aceite registrado · resultado pendente';
  if (operation.events.some((event) => event.kind === 'recusada' || event.kind === 'cancelada' || event.ack_status === 'rejected' || event.ack_status === 'failed')) return 'Interrompida / recusada';
  return 'Em andamento ou sem confirmação';
}

export function auditWarnings(operation: WagerAuditOperation): string[] {
  const events = operation.events;
  const warnings: string[] = [];
  if (operation.mode === 'real' && events.some((event) => event.bet_id) && !events.some((event) => event.source === 'settlement')) warnings.push('Não há liquidação financeira confirmada para esta operação. Não classificar como vitória ou perda.');
  if (events.some((event) => event.source === 'settlement' && event.balance_source !== '1win_balance_api')) warnings.push('Saldo após a aposta não confirmado pela consulta à 1win.');
  const dispatched = events.filter((event) => event.source === 'dispatch' && event.kind === 'signal_created');
  if (operation.mode === 'real' && dispatched.some((event) => !event.target && !operation.target)) warnings.push('Alvo original ausente no registro deste sinal.');
  if (events.some((event) => event.ack_error && event.ack_error !== 'insufficient_balance')) warnings.push('Há erro de confirmação registrado pela integração.');
  return warnings;
}