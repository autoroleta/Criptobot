// Contrato nativo dos tipos internos (Mesa avançada / Race).
// Seleção = números ordenados separados por "_". Geometria validada aqui;
// o mesmo módulo é usado pelo navegador, servidor e testes.

export type AdvancedKind = 'straight' | 'split' | 'street' | 'corner' | 'sixline' | 'trio' | 'firstfour';
export const ADVANCED_KINDS: AdvancedKind[] = ['straight', 'split', 'street', 'corner', 'sixline', 'trio', 'firstfour'];

/** Retorno bruto por ficha (inclui a ficha). */
export const ADVANCED_GROSS: Record<AdvancedKind, number> = {
  straight: 36, split: 18, street: 12, corner: 9, sixline: 6, trio: 12, firstfour: 9,
};

/** Tipos da prévia visual → contrato nativo. */
export const UI_TO_NATIVE: Record<string, AdvancedKind> = {
  number: 'straight', split: 'split', street: 'street', corner: 'corner', line: 'sixline', trio: 'trio', firstFour: 'firstfour',
};

/** betCodes validados no motor (referência para auditoria; o motor resolve o código a partir de kind+selection). */
export const VALIDATED_BET_CODES: Record<string, number> = {
  'split:34_35': 74, 'corner:19_20_22_23': 121, 'street:34_35_36': 142,
  'sixline:31_32_33_34_35_36': 153, 'trio:0_1_2': 157, 'firstfour:0_1_2_3': 159,
};

const col = (n: number) => (n - 1) % 3; // 0..2
const row = (n: number) => Math.floor((n - 1) / 3); // 0..11

export function parseSelection(selection: string): number[] | null {
  if (!/^\d{1,2}(_\d{1,2}){0,5}$/.test(selection)) return null;
  const nums = selection.split('_').map(Number);
  if (nums.some(n => n < 0 || n > 36)) return null;
  for (let i = 1; i < nums.length; i++) if (nums[i] <= nums[i - 1]) return null; // ordenados e sem repetição
  return nums;
}

export function formatSelection(numbers: number[]): string {
  return [...numbers].sort((a, b) => a - b).join('_');
}

/** Números cobertos, ou null se a geometria não existe na mesa. */
export function advancedNumbers(kind: string, selection: string): number[] | null {
  const n = parseSelection(selection);
  if (!n) return null;
  const s = n.join('_');
  switch (kind) {
    case 'straight': return n.length === 1 ? n : null;
    case 'split': {
      if (n.length !== 2) return null;
      const [a, b] = n;
      if (a === 0) return b >= 1 && b <= 3 ? n : null;
      const ok = (b === a + 1 && row(a) === row(b)) || b === a + 3;
      return ok ? n : null;
    }
    case 'street': return n.length === 3 && n[0] >= 1 && col(n[0]) === 0 && n[1] === n[0] + 1 && n[2] === n[0] + 2 ? n : null;
    case 'corner': {
      if (n.length !== 4 || n[0] < 1) return null;
      const a = n[0];
      return col(a) < 2 && a <= 32 && n[1] === a + 1 && n[2] === a + 3 && n[3] === a + 4 ? n : null;
    }
    case 'sixline': {
      if (n.length !== 6 || n[0] < 1 || col(n[0]) !== 0 || n[0] > 31) return null;
      return n.every((v, i) => v === n[0] + i) ? n : null;
    }
    case 'trio': return s === '0_1_2' || s === '0_2_3' ? n : null;
    case 'firstfour': return s === '0_1_2_3' ? n : null;
    default: return null;
  }
}

export function isAdvancedKind(kind: string): kind is AdvancedKind {
  return (ADVANCED_KINDS as string[]).includes(kind);
}

/** Choice textual usado no P&L/recuperação: "split:34_35". */
export function parseAdvancedChoice(choice: string): { kind: AdvancedKind; numbers: number[] } | null {
  const m = /^([a-z]+):([\d_]+)$/.exec(choice.trim().toLowerCase());
  if (!m || !isAdvancedKind(m[1])) return null;
  const numbers = advancedNumbers(m[1], m[2]);
  return numbers ? { kind: m[1], numbers } : null;
}

export type NativeLeg = { kind: string; selection: string; chips: number };

/** Native chip count per leg: same ceiling as the execute-1win-bet payload contract.
 *  (The 50 limit is only for chips placed by hand in the Mesa avançada editor.) */
export const MAX_NATIVE_LEG_CHIPS = 1_000;

/** Valida pernas avançadas (geometria, fichas, teto da ficha). */
export function validateAdvancedLegs(legs: NativeLeg[], chipValue: number, maxStake = 5): string | null {
  if (!Array.isArray(legs) || !legs.length || legs.length > 37) return 'invalid_legs';
  if (!(chipValue > 0) || chipValue > maxStake) return 'chip_above_limit';
  const seen = new Set<string>();
  for (const leg of legs) {
    if (!isAdvancedKind(leg.kind)) return 'unknown_kind';
    if (!advancedNumbers(leg.kind, String(leg.selection))) return 'invalid_geometry';
    if (!Number.isInteger(leg.chips) || leg.chips < 1 || leg.chips > MAX_NATIVE_LEG_CHIPS) return 'invalid_chips';
    const key = `${leg.kind}:${leg.selection}`;
    if (seen.has(key)) return 'duplicate_leg';
    seen.add(key);
  }
  return null;
}

export function advancedLegsPnl(legs: NativeLeg[], chipValue: number, rouletteNumber: number) {
  let staked = 0; let gross = 0;
  for (const leg of legs) {
    const nums = advancedNumbers(leg.kind, String(leg.selection));
    if (!nums || !isAdvancedKind(leg.kind)) return null;
    const stake = leg.chips * chipValue;
    staked += stake;
    if (nums.includes(rouletteNumber)) gross += stake * ADVANCED_GROSS[leg.kind];
  }
  const c = (v: number) => Math.round(v * 100) / 100;
  return { totalStake: c(staked), grossReturn: c(gross), net: c(gross - staked) };
}

/** Race: cada seleção (centro + vizinhos) vira straights; repetições somam fichas. */
export function raceToLegs(selections: number[][]): { legs: NativeLeg[]; totalChips: number } {
  const chips = new Map<number, number>();
  for (const sel of selections) for (const n of sel) {
    if (!Number.isInteger(n) || n < 0 || n > 36) throw new Error('invalid_race_number');
    chips.set(n, (chips.get(n) ?? 0) + 1);
  }
  const legs = [...chips.entries()].sort((a, b) => a[0] - b[0]).map(([n, c]) => ({ kind: 'straight', selection: String(n), chips: c }));
  return { legs, totalChips: legs.reduce((s, l) => s + l.chips, 0) };
}
