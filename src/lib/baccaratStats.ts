/** Cálculos de leitura do Baccarat Demo (valores em centavos vindos da VPS). */
export type BacOperation = { id: string; status: string; result: string | null; pnl: number | null; side: string; stage: number; cycle: number; created: number; strategy_id: string | null; base?: number };
export type BacExecution = { id: string; operation_id: string; round_id: string; stage: number; status: string; legs: Record<string, number>; pnl: number | null; winner: string | null; created: number; settled: number | null };

export const isGreen = (r: string | null | undefined) => r === 'green' || r === 'win';
export const isLoss = (r: string | null | undefined) => r === 'loss' || r === 'red';

/** Só operações encerradas contam; empate devolvido (push) não conta como green nem loss. */
export function sessionStats(ops: BacOperation[], since = 0) {
  const done = ops.filter((o) => o.status === 'settled' && o.created >= since);
  const greens = done.filter((o) => isGreen(o.result)).length;
  const losses = done.filter((o) => isLoss(o.result)).length;
  const counted = greens + losses;
  return { operations: done.length, greens, losses, accuracy: counted ? greens / counted : null, pnlCents: done.reduce((a, o) => a + (o.pnl ?? 0), 0) };
}

export const legsTotal = (legs: Record<string, number> | null | undefined) => Object.values(legs ?? {}).reduce((a, v) => a + (Number(v) || 0), 0);
