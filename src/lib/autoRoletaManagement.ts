import type { AutomatoConfig } from '@/hooks/useAutomato';
import { nextRecoveryChip, normalizeBetChoice, recoveryNetProfitFactor } from '@/lib/rouletteBets';

export type ManagementPreviewRow = {
  cycle: number;
  attempt: number;
  mainStake: number;
  zeroStake: number;
  totalStake: number;
  /** Ficha por posição (somente na Recuperação por Prejuízo Real). */
  chip?: number;
};

export type ManagementPreview = {
  rows: ManagementPreviewRow[];
  mainExposure: number;
  zeroExposure: number;
  projectedExposure: number;
};

export const roundAutomatoChip = (value: number) => Math.round(Math.max(0.1, Math.ceil((value - 1e-9) / 0.1) * 0.1) * 100) / 100;

export const effectiveZeroStake = (config: AutomatoConfig) => config.zero_stake && config.zero_stake > 0
  ? config.zero_stake
  : Math.max(0.1, Math.round(config.stake * 0.1 * 100) / 100);

export type RecoveryPreview = ManagementPreview & { factor: number | null; unavailable: boolean; maxChip: number; maxEntry: number };

/** Worst case for Recuperação por Prejuízo Real: every attempt and cycle is a full loss. */
export function buildRecoveryPreview(config: AutomatoConfig, choices: string[]): RecoveryPreview {
  const mainChoices = choices.filter((choice) => !(config.zero_protection && normalizeBetChoice(choice) === 'ZERO'));
  const factor = recoveryNetProfitFactor(choices, config.zero_protection);
  const units = mainChoices.length;
  const rows: ManagementPreviewRow[] = [];
  if (factor == null) return { rows, mainExposure: 0, zeroExposure: 0, projectedExposure: 0, factor, unavailable: true, maxChip: 0, maxEntry: 0 };
  let cumulative = 0;
  let cycleZeroBase = roundAutomatoChip(effectiveZeroStake(config));
  for (let cycle = 0; cycle <= config.cycle_count; cycle += 1) {
    let lastZero = cycleZeroBase;
    for (let attempt = 0; attempt <= config.gale_count; attempt += 1) {
      if (attempt > 0) lastZero = roundAutomatoChip(cycleZeroBase * Math.pow(config.zero_gale_multiplier, attempt));
      const zeroStake = config.zero_protection ? lastZero : 0;
      const chip = nextRecoveryChip({ cumulativePnl: cumulative, targetProfit: config.recovery_equal_split ? 0 : (config.recovery_target_profit ?? 1), factor, baseStake: config.stake, zeroCost: zeroStake, remainingInstallments: config.recovery_installments ?? 1 });
      if (chip == null) return { rows, mainExposure: 0, zeroExposure: 0, projectedExposure: 0, factor, unavailable: true, maxChip: 0, maxEntry: 0 };
      const mainStake = Math.round(chip * units * 100) / 100;
      const totalStake = Math.round((mainStake + zeroStake) * 100) / 100;
      rows.push({ cycle: cycle + 1, attempt: attempt + 1, mainStake, zeroStake, totalStake, chip } as ManagementPreviewRow);
      cumulative = Math.round((cumulative - totalStake) * 100) / 100;
    }
    cycleZeroBase = roundAutomatoChip(lastZero * config.zero_cycle_multiplier);
  }
  const mainExposure = Math.round(rows.reduce((sum, row) => sum + row.mainStake, 0) * 100) / 100;
  const zeroExposure = Math.round(rows.reduce((sum, row) => sum + row.zeroStake, 0) * 100) / 100;
  return {
    rows, mainExposure, zeroExposure, projectedExposure: Math.round((mainExposure + zeroExposure) * 100) / 100, factor, unavailable: false,
    maxChip: Math.max(0, ...rows.map((row) => row.chip ?? 0)), maxEntry: Math.max(0, ...rows.map((row) => row.totalStake)),
  };
}

/** Mirrors the current engine progression for presentation only. */
export function buildManagementPreview(config: AutomatoConfig, mainUnits = 1, choices?: string[]): ManagementPreview & Partial<RecoveryPreview> {
  // Recovery never uses the gale/cycle multipliers. Without a strategy to read the bet types
  // from, preview a single 1:1 position (one chip per signal), the most demanding case.
  if (config.management_mode === 'real_loss_recovery') return buildRecoveryPreview(config, choices?.length ? choices : ['choice:vermelho']);
  const rows: ManagementPreviewRow[] = [];
  let cycleMainBase = roundAutomatoChip(config.stake);
  let cycleZeroBase = roundAutomatoChip(effectiveZeroStake(config));
  const units = Math.max(0, mainUnits);

  for (let cycle = 0; cycle <= config.cycle_count; cycle += 1) {
    let lastMain = cycleMainBase;
    let lastZero = cycleZeroBase;
    for (let attempt = 0; attempt <= config.gale_count; attempt += 1) {
      if (attempt > 0) {
        lastMain = roundAutomatoChip(cycleMainBase * Math.pow(config.gale_multiplier, attempt));
        lastZero = roundAutomatoChip(cycleZeroBase * Math.pow(config.zero_gale_multiplier, attempt));
      }
      const mainStake = Math.round(lastMain * units * 100) / 100;
      const zeroStake = config.zero_protection ? lastZero : 0;
      rows.push({ cycle: cycle + 1, attempt: attempt + 1, mainStake, zeroStake, totalStake: Math.round((mainStake + zeroStake) * 100) / 100 });
    }
    cycleMainBase = roundAutomatoChip(lastMain * config.cycle_multiplier);
    cycleZeroBase = roundAutomatoChip(lastZero * config.zero_cycle_multiplier);
  }

  const mainExposure = Math.round(rows.reduce((sum, row) => sum + row.mainStake, 0) * 100) / 100;
  const zeroExposure = Math.round(rows.reduce((sum, row) => sum + row.zeroStake, 0) * 100) / 100;
  return { rows, mainExposure, zeroExposure, projectedExposure: Math.round((mainExposure + zeroExposure) * 100) / 100 };
}
export type DirectSequenceState = { rounds: number; wins: number; losses: number; gale: number; ended: null | 'rodadas' | 'wins' | 'losses' };
export type DirectLimits = { rounds: number; stopWins: number; stopLosses: number; galeCount: number; continueOnStrategicWinNegativePnl?: boolean };
export type DirectSpin = { strategic: 'win' | 'loss'; pnl: number };

/** Canonical rule (mirrors public.iautobet_direct_should_count_loss): only a negative P&L can be a direct loss,
 * and a strategic WIN with negative P&L is exempt when the option is on. */
export function shouldCountAsDirectLoss(strategicResult: 'win' | 'loss' | null | undefined, financialPnl: number, config: { continueOnStrategicWinNegativePnl?: boolean }): boolean {
  return financialPnl < 0 && !(strategicResult === 'win' && Boolean(config.continueOnStrategicWinNegativePnl));
}

/** Mirrors the server rule: one round per completed cycle; gales stay inside the round. */
export function advanceDirectSequence(state: DirectSequenceState, limits: DirectLimits, spin: boolean | DirectSpin): DirectSequenceState {
  if (state.ended) return state;
  const s: DirectSpin = typeof spin === 'boolean' ? { strategic: spin ? 'win' : 'loss', pnl: spin ? 1 : -1 } : spin;
  // Gales follow the financial result (unchanged engine); counting happens once the cycle ends.
  if (s.pnl < 0 && state.gale < limits.galeCount) return { ...state, gale: state.gale + 1 };
  const loss = shouldCountAsDirectLoss(s.strategic, s.pnl, limits);
  const win = s.pnl >= 0;
  const next = { rounds: state.rounds + 1, wins: state.wins + (win ? 1 : 0), losses: state.losses + (loss ? 1 : 0), gale: 0, ended: null as DirectSequenceState['ended'] };
  next.ended = limits.stopWins > 0 && next.wins >= limits.stopWins ? 'wins'
    : limits.stopLosses > 0 && next.losses >= limits.stopLosses ? 'losses'
      : limits.rounds > 0 && next.rounds >= limits.rounds ? 'rodadas' : null;
  return next;
}
