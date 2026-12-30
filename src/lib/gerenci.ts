/**
 * Gerenci.App stake engine (pure). Mirrors SQL `crash_gerenci_calc` — keep both in sync.
 * Order: main formula → progressive → rounding → protections → final limits → minimum one chip.
 */
export type GerenciProfile = 'conservador' | 'moderado' | 'agressivo' | 'personalizado';
export type GerenciRounding = 'up' | 'down' | 'nearest';
export type GerenciState = {
  initial_bank: number; current_bank: number; operations_remaining: number; wins_remaining: number;
  payout: number; chip: number; max_stake: number | null; stop_win: number; stop_loss: number;
  profile: GerenciProfile; custom_cap_pct: number | null; rounding: GerenciRounding;
  safe_mode: boolean; protect_primary: boolean; protect_secondary: boolean; progressive: boolean; ai_mode: boolean;
  prev_stake: number | null; last_won: boolean | null; win_streak: number;
};
export type GerenciResult = { stake: number | null; status: 'active' | 'completed' | 'failed' | 'infeasible'; reason: string | null; pre_stop_loss: boolean };

const BUFFER: Record<GerenciProfile, number> = { conservador: 0, moderado: 0.02, agressivo: 0.05, personalizado: 0 };
const CAP: Record<GerenciProfile, number> = { conservador: 1, moderado: 2, agressivo: 3, personalizado: 2 };
const c2 = (v: number) => Math.round(v * 100) / 100;
const roundChip = (v: number, chip: number, mode: GerenciRounding) => {
  const n = v / chip; const k = mode === 'up' ? Math.ceil(n - 1e-9) : mode === 'down' ? Math.floor(n + 1e-9) : Math.round(n);
  return c2(k * chip);
};
const floorChip = (v: number, chip: number) => c2(Math.floor(v / chip + 1e-9) * chip);

export function gerenciStake(s: GerenciState, qNow?: number | null): GerenciResult {
  const q = qNow && qNow > 1 ? qNow : s.payout;
  const profit = s.current_bank - s.initial_bank;
  const slRem = c2(s.stop_loss + profit); // quanto ainda pode perder antes do Stop Loss
  if (profit >= s.stop_win - 1e-9 || s.wins_remaining <= 0) return { stake: null, status: 'completed', reason: null, pre_stop_loss: false };
  if (slRem <= 0 || s.operations_remaining <= 0 || s.current_bank <= 0) return { stake: null, status: 'failed', reason: 'Stop Loss atingido ou entradas esgotadas.', pre_stop_loss: false };
  if (!(q > 1) || !(s.chip > 0)) return { stake: null, status: 'infeasible', reason: 'Payout ou ficha inválidos.', pre_stop_loss: false };
  const missing = s.stop_win * (1 + BUFFER[s.profile]) - profit;
  let stake: number;
  if (s.ai_mode) {
    stake = missing / (s.wins_remaining * (q - 1));
    const ratio = s.wins_remaining / s.operations_remaining;
    if (ratio > 0.5) stake *= 0.8; else if (ratio < 0.3) stake *= 1.3;
    stake = Math.min(stake, slRem, s.current_bank * 0.25);
    stake = roundChip(stake, s.chip, s.rounding);
  } else {
    stake = missing / s.wins_remaining / (q - 1);
    if (s.progressive && s.win_streak >= 2) stake += (missing / s.wins_remaining) * Math.min(1.5, 1 + 0.1 * s.win_streak) / (q - 1);
    stake = roundChip(stake, s.chip, s.rounding);
    const prot = s.safe_mode || s.protect_primary || s.protect_secondary;
    if (s.safe_mode || s.protect_primary) stake = Math.min(stake, slRem / s.operations_remaining);
    if ((s.safe_mode || s.protect_secondary) && s.last_won === false && s.prev_stake && s.prev_stake > 0) {
      const avail = slRem / s.stop_loss;
      if (avail > 0.5) stake = Math.min(stake, s.prev_stake * 1.3);
      else if (avail > 0.3) stake = Math.min(stake, s.prev_stake * 1.15);
      else stake = s.prev_stake * (0.5 + Math.max(0, avail) * 1); // 0%→50% do anterior, 30%→80%
    }
    if (prot) {
      const pct = s.profile === 'personalizado' ? (s.custom_cap_pct ?? CAP.personalizado) : CAP[s.profile];
      stake = Math.min(stake, (s.current_bank * pct) / 100);
    }
  }
  if (s.max_stake != null) stake = Math.min(stake, s.max_stake);
  stake = Math.min(stake, slRem, floorChip(s.current_bank, s.chip));
  stake = floorChip(stake, s.chip);
  if (stake < s.chip) stake = s.chip;
  if (stake > slRem + 1e-9 || stake > s.current_bank + 1e-9 || (s.max_stake != null && stake > s.max_stake + 1e-9))
    return { stake: null, status: 'infeasible', reason: 'Não há banca ou Stop Loss suficiente para uma ficha.', pre_stop_loss: false };
  return { stake, status: 'active', reason: null, pre_stop_loss: s.initial_bank - (s.current_bank - stake) >= s.stop_loss - 1e-9 };
}

/** Consolida uma operação inteira (entrada + gales). */
export function gerenciApply(s: GerenciState, won: boolean, pnl: number, stake: number | null): GerenciState {
  return { ...s, current_bank: c2(s.current_bank + pnl), operations_remaining: s.operations_remaining - 1,
    wins_remaining: s.wins_remaining - (won ? 1 : 0), prev_stake: stake, last_won: won, win_streak: won ? s.win_streak + 1 : 0 };
}
