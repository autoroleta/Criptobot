export const RESULT_WINDOW_MS = 150_000; // igual à espera do simulador ao vivo
export const STALE_MS = 3 * 60_000;      // depois da espera ao vivo (2,5 min), para não disputar com ela
type Row = { id: unknown; numero: unknown; round_id: unknown };
/** Só o PRIMEIRO resultado após a aposta vale; se ele for inválido, não há número confirmável (estorno). */
export function pickSettlementSpin(rows: Row[]) {
  const r = rows[0];
  if (!r || !Number.isInteger(r.numero) || (r.numero as number) < 0 || (r.numero as number) > 36) return null;
  const rid = typeof r.round_id === 'string' && /^[a-zA-Z0-9_:-]{1,100}$/.test(r.round_id) ? r.round_id : `sim:${r.id}`;
  return { numero: r.numero as number, roundId: rid };
}
