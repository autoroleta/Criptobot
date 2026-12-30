import type { CrashRange } from './crashBets';

export type ValueDir = 'gte' | 'lt';

/** Vela livre digitada: "a partir de X" (≥) ou "abaixo de X" (<). Mínimo 1.00x. */
export function parseCrashValue(raw: string): number | null {
  const n = Number(raw.trim().replace(/x$/i, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.round(n * 100) / 100;
}

export function valueStep(v: number, dir: ValueDir): CrashRange {
  const t = v.toFixed(2);
  return dir === 'gte'
    ? { id: `gte-${t}`, label: `${t}x ou mais`, min: v, max: null }
    : { id: `lt-${t}`, label: `Abaixo de ${t}x`, min: null, max: v };
}

/** Alvo de saída: decimal a partir de 1.01x. */
export function parseCashOut(raw: string): number | null {
  const n = parseCrashValue(raw);
  return n != null && n >= 1.01 ? n : null;
}

export const patternLabel = (p: CrashRange[]) => p.map((r) => r.label).join(' → ');

type SigInput = { game: string; pattern: { min: number | null; max: number | null }[]; slots: { slot: number; autoCashOut: number }[]; stake: number; gales: number; gale_multiplier: number };
/** Mesma configuração = mesma estratégia (espelha a checagem do servidor). */
export const crashStrategySig = (s: SigInput) => [
  s.game, s.pattern.map((r) => `${r.min ?? ''}~${r.max ?? ''}`).join(','),
  [...s.slots].sort((a, b) => a.slot - b.slot).map((x) => `${x.slot}@${Number(x.autoCashOut)}`).join(','),
  Number(s.stake).toFixed(2), s.gales, Number(s.gale_multiplier).toFixed(4),
].join('|');

/** Entre as que confirmaram na mesma vela, entra só a de maior assertividade (desempate: lucro, mais antiga). */
export function pickBestCrashCandidate<T extends { id: string; stats_entries?: number; stats_wins?: number; stats_profit?: number; created_at?: string }>(c: T[]): T | null {
  const acc = (s: T) => (s.stats_entries ? (s.stats_wins ?? 0) / s.stats_entries : 0);
  return [...c].sort((a, b) => acc(b) - acc(a) || (b.stats_profit ?? 0) - (a.stats_profit ?? 0) || String(a.created_at).localeCompare(String(b.created_at)) || a.id.localeCompare(b.id))[0] ?? null;
}
