import { parseAdvancedChoice, ADVANCED_GROSS } from './advancedBets.ts';
export type CanonicalBetChoice =
  | `NUMBER_${number}`
  | 'ZERO'
  | 'DOZEN_1'
  | 'DOZEN_2'
  | 'DOZEN_3'
  | 'COLUMN_1'
  | 'COLUMN_2'
  | 'COLUMN_3'
  | 'RED'
  | 'BLACK'
  | 'EVEN'
  | 'ODD'
  | 'LOW'
  | 'HIGH';

export const FIRST_DOZEN = Array.from({ length: 12 }, (_, index) => index + 1);
export const SECOND_DOZEN = Array.from({ length: 12 }, (_, index) => index + 13);
export const THIRD_DOZEN = Array.from({ length: 12 }, (_, index) => index + 25);

export const FIRST_COLUMN = Array.from({ length: 12 }, (_, index) => index * 3 + 1);
export const SECOND_COLUMN = Array.from({ length: 12 }, (_, index) => index * 3 + 2);
export const THIRD_COLUMN = Array.from({ length: 12 }, (_, index) => index * 3 + 3);

export const RED_NUMBERS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
export const BLACK_NUMBERS = [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35];

const BET_NUMBERS: Record<Exclude<CanonicalBetChoice, `NUMBER_${number}`>, number[]> = {
  ZERO: [0],
  DOZEN_1: FIRST_DOZEN,
  DOZEN_2: SECOND_DOZEN,
  DOZEN_3: THIRD_DOZEN,
  COLUMN_1: FIRST_COLUMN,
  COLUMN_2: SECOND_COLUMN,
  COLUMN_3: THIRD_COLUMN,
  RED: RED_NUMBERS,
  BLACK: BLACK_NUMBERS,
  EVEN: Array.from({ length: 18 }, (_, index) => (index + 1) * 2),
  ODD: Array.from({ length: 18 }, (_, index) => index * 2 + 1),
  LOW: Array.from({ length: 18 }, (_, index) => index + 1),
  HIGH: Array.from({ length: 18 }, (_, index) => index + 19),
};

const ALIASES: Record<string, CanonicalBetChoice> = {
  zero: 'ZERO',
  '0': 'ZERO',
  '1a_duzia': 'DOZEN_1', primeira_duzia: 'DOZEN_1', duzia_1: 'DOZEN_1', dozen_1: 'DOZEN_1',
  '2a_duzia': 'DOZEN_2', segunda_duzia: 'DOZEN_2', duzia_2: 'DOZEN_2', dozen_2: 'DOZEN_2',
  '3a_duzia': 'DOZEN_3', terceira_duzia: 'DOZEN_3', duzia_3: 'DOZEN_3', dozen_3: 'DOZEN_3',
  coluna_1: 'COLUMN_1', '1a_coluna': 'COLUMN_1', primeira_coluna: 'COLUMN_1', column_1: 'COLUMN_1',
  coluna_2: 'COLUMN_2', '2a_coluna': 'COLUMN_2', segunda_coluna: 'COLUMN_2', column_2: 'COLUMN_2',
  coluna_3: 'COLUMN_3', '3a_coluna': 'COLUMN_3', terceira_coluna: 'COLUMN_3', column_3: 'COLUMN_3',
  vermelho: 'RED', red: 'RED', preto: 'BLACK', black: 'BLACK',
  par: 'EVEN', even: 'EVEN', impar: 'ODD', odd: 'ODD',
  baixo: 'LOW', low: 'LOW', alto: 'HIGH', high: 'HIGH',
};

function normalizedAlias(value: string) {
  return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^choice:/, '');
}

export function normalizeBetChoice(choice: string): CanonicalBetChoice | null {
  const alias = normalizedAlias(choice);
  const numberMatch = /^(?:number:|number_|numero:|numero_)(\d{1,2})$/.exec(alias);
  if (numberMatch) {
    const number = Number(numberMatch[1]);
    return number >= 0 && number <= 36 ? `NUMBER_${number}` : null;
  }
  return ALIASES[alias] ?? null;
}

export function numbersForBetChoice(choice: string | CanonicalBetChoice): number[] | null {
  const advanced = parseAdvancedChoice(choice);
  if (advanced) return advanced.numbers;
  const canonical = normalizeBetChoice(choice) ?? (choice in BET_NUMBERS ? choice as CanonicalBetChoice : null);
  if (!canonical) return null;
  if (canonical.startsWith('NUMBER_')) return [Number(canonical.slice('NUMBER_'.length))];
  return [...BET_NUMBERS[canonical as Exclude<CanonicalBetChoice, `NUMBER_${number}`>]];
}

export function payoutForBetChoice(choice: string | CanonicalBetChoice): number | null {
  const advanced = parseAdvancedChoice(choice);
  if (advanced) return ADVANCED_GROSS[advanced.kind];
  const canonical = normalizeBetChoice(choice) ?? (choice in BET_NUMBERS ? choice as CanonicalBetChoice : null);
  if (!canonical) return null;
  if (canonical.startsWith('NUMBER_') || canonical === 'ZERO') return 36;
  if (canonical.startsWith('DOZEN_') || canonical.startsWith('COLUMN_')) return 3;
  return 2;
}

export function betChoiceWins(choice: string | CanonicalBetChoice, rouletteNumber: number): boolean | null {
  const numbers = numbersForBetChoice(choice);
  return numbers ? numbers.includes(rouletteNumber) : null;
}

export function settleCanonicalBet(choice: string, mainStake: number, zeroProtection: number, rouletteNumber: number) {
  const normalizedChoice = normalizeBetChoice(choice);
  const payout = normalizedChoice ? payoutForBetChoice(normalizedChoice) : null;
  const isWin = normalizedChoice ? betChoiceWins(normalizedChoice, rouletteNumber) : null;
  if (!normalizedChoice || payout == null || isWin == null) {
    return { ok: false as const, originalChoice: choice, normalizedChoice: null, error: 'unknown_bet_choice' as const };
  }
  const grossReturn = (isWin ? mainStake * payout : 0) + (rouletteNumber === 0 ? zeroProtection * 36 : 0);
  const netResult = Math.round((grossReturn - mainStake - zeroProtection) * 100) / 100;
  return { ok: true as const, originalChoice: choice, normalizedChoice, isWin, grossReturn, netResult };
}

export const OUTSIDE_BET_CODES: Partial<Record<CanonicalBetChoice, string>> = {
  DOZEN_1: '43', DOZEN_2: '44', DOZEN_3: '45',
  COLUMN_1: '40', COLUMN_2: '41', COLUMN_3: '42',
  RED: '48', BLACK: '49', EVEN: '47', ODD: '50', LOW: '46', HIGH: '51',
};
/* ============ Recuperação por Prejuízo Real (motor matemático genérico) ============ */

export type ManagementMode = 'fixed_multiplier' | 'real_loss_recovery';
export type BetLeg = { choice: string; stake: number };

const cents = (value: number) => Math.round(value * 100) / 100;

/** P&L of any combination of legs for one spin. Null = some leg has no known payout. */
export function legsPnl(legs: BetLeg[], rouletteNumber: number, zeroProtectionStake = 0) {
  let gross = 0; let staked = zeroProtectionStake;
  for (const leg of legs) {
    const payout = payoutForBetChoice(leg.choice);
    const wins = betChoiceWins(leg.choice, rouletteNumber);
    if (payout == null || wins == null) return null;
    staked += leg.stake;
    if (wins) gross += leg.stake * payout;
  }
  if (rouletteNumber === 0) gross += zeroProtectionStake * 36;
  return { grossReturn: cents(gross), totalStake: cents(staked), net: cents(gross - staked) };
}

/** Lowest positive net profit per main-chip unit among winning outcomes. Null = recovery_factor_unavailable. */
export function recoveryNetProfitFactor(choices: string[], zeroProtection = false): number | null {
  const main = choices.filter((choice) => !(zeroProtection && normalizeBetChoice(choice) === 'ZERO'));
  if (!main.length || main.some((choice) => payoutForBetChoice(choice) == null)) return null;
  let best: number | null = null;
  for (let n = zeroProtection ? 1 : 0; n <= 36; n += 1) {
    const net = legsPnl(main.map((choice) => ({ choice, stake: 1 })), n)?.net ?? null;
    if (net != null && net > 0 && (best == null || net < best)) best = net;
  }
  return best;
}

/** Next main chip so a winning outcome covers the realized loss plus the target.
 * When `remainingInstallments` > 1, only 1/remainingInstallments of the outstanding loss
 * needs to be covered this time (Recuperação Parcelada) instead of the full amount. */
export function nextRecoveryChip(input: { cumulativePnl: number; targetProfit: number; factor: number | null; baseStake: number; zeroCost?: number; minChip?: number; remainingInstallments?: number }): number | null {
  const { cumulativePnl, targetProfit, factor, baseStake, zeroCost = 0, minChip = 0.1, remainingInstallments = 1 } = input;
  if (factor == null || !(factor > 0)) return null;
  if (cumulativePnl >= 0) return Math.round(Math.max(0.1, Math.ceil((baseStake - 1e-9) / 0.1) * 0.1) * 100) / 100;
  const rem = Math.max(1, Math.round(remainingInstallments));
  const required = rem > 1 ? cents(-cumulativePnl / rem) + Math.max(0.01, targetProfit) : -cumulativePnl + Math.max(0.01, targetProfit);
  let chip = Math.max(minChip, Math.ceil(Number(((required + zeroCost) / factor).toFixed(6)) * 100) / 100);
  for (let i = 0; i < 100 && chip * factor - zeroCost < required - 1e-9; i += 1) chip = cents(chip + 0.01);
  return chip * factor - zeroCost >= required - 1e-9 ? cents(chip) : null;
}
