type BlockEvent = { kind?: string; message?: string | null; meta?: Record<string, unknown> | null };

export type BlockedReason = 'management-plan' | 'result-unconfirmed' | 'table-limit' | 'other';

export function blockedReason(events: BlockEvent[]): BlockedReason {
  for (const e of events) {
    const r = e.meta?.reason;
    if (r === 'masaniello_blocked' || (e.message ?? '').startsWith('Masaniello:')) return 'management-plan';
  }
  if (events.some((e) => e.meta?.reason === 'bet_above_table_limit')) return 'table-limit';
  if (events.some((e) => e.meta?.reason === 'result_unconfirmed')) return 'result-unconfirmed';
  return 'other';
}

/** Short badge title shown to the customer. */
export function blockedTitle(reason: BlockedReason): string {
  if (reason === 'management-plan') return 'Pausada pelo seu gerenciamento';
  if (reason === 'result-unconfirmed') return 'Aguardando confirmação da 1win';
  if (reason === 'table-limit') return 'Limite Excedido';
  return 'Bloqueada';
}

/** Plain-language explanation of why the entry didn't happen and what to do. */
export function blockedExplanation(reason: BlockedReason): string {
  if (reason === 'management-plan')
    return 'Seu plano de gerenciamento (Masaniello) chegou ao fim ou está pausado, então a entrada não foi feita para proteger sua banca. Nada foi apostado. Para voltar a operar, inicie um novo plano ou troque o gerenciamento em Gestão.';
  if (reason === 'result-unconfirmed')
    return 'A aposta foi enviada, mas a 1win não confirmou o resultado. Ela não conta como ganho nem perda. Confira no histórico de apostas da 1win e verifique se há saldo na conta.';
  if (reason === 'table-limit')
    return 'A sua gestão (gale) precisou de um valor acima do limite que a 1win aceita para esse tipo de aposta, então a entrada não foi feita e a operação foi encerrada no prejuízo acumulado. Nada a mais foi apostado. Reduza o gale ou o valor base para caber no limite da mesa.';
  return 'Esta entrada não foi feita por segurança. Nada foi apostado.';
}
