// Label for a Masaniello / Gerenci.App plan status that never contradicts the money.
// A plan can finish by reaching its target number of wins while the bank is below
// where it started; that must never read as "Meta batida".
export type PlanLike = { status: string; initial_bank: number | string; current_bank?: number | string | null; final_bank?: number | string | null };

const BASE: Record<string, string> = { active: 'Ativo', paused: 'Pausado', failed: 'Meta perdida', infeasible: 'Inviável', ended: 'Encerrada' };

export function planResult(p: PlanLike): number {
  const end = Number(p.final_bank ?? p.current_bank ?? p.initial_bank);
  return Math.round((end - Number(p.initial_bank)) * 100) / 100;
}

export function planStatusLabel(p: PlanLike): string {
  if (p.status !== 'completed') return BASE[p.status] ?? p.status;
  const r = planResult(p);
  if (r > 0) return 'Meta batida';
  if (r === 0) return 'Encerrado sem lucro';
  return 'Encerrado com prejuízo';
}

/** Tone for the badge: success only when the plan actually made money. */
export function planStatusTone(p: PlanLike): 'success' | 'destructive' | 'muted' {
  if (p.status === 'completed') return planResult(p) > 0 ? 'success' : 'destructive';
  if (p.status === 'failed' || p.status === 'infeasible') return 'destructive';
  return 'muted';
}
