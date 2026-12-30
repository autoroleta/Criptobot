// Contabilização do modo Real Simulado a partir do número REAL da mesa.
import { numbersForBetChoice, payoutForBetChoice } from './rouletteBets.ts';

export type SimLeg = { kind?: unknown; selection: unknown; chips: unknown };
const cents = (n: number) => Math.round(n * 100) / 100;

/** Rótulo de uma leg no mesmo formato do app (ex.: "Número 33", "Vermelho", "1ª Dúzia").
 *  Usado para reescrever roleta_signal_history.bet_label quando a entrada é ajustada. */
export function simLegLabel(leg: SimLeg): string {
  const kind = String((leg as { kind?: unknown }).kind ?? '');
  const sel = String((leg as { selection?: unknown }).selection ?? '');
  if (kind === 'straight') return `Número ${sel}`;
  if (kind === 'color') return sel === 'red' ? 'Vermelho' : sel === 'black' ? 'Preto' : sel;
  if (kind === 'parity') return sel === 'even' ? 'Par' : sel === 'odd' ? 'Ímpar' : sel;
  if (kind === 'dozen') return `${sel.split('_')[1] ?? ''}ª Dúzia`;
  if (kind === 'column') return `${sel.split('_')[1] ?? ''}ª Coluna`;
  if (kind === 'half') return sel === 'low_1_18' ? '1–18' : sel === 'high_19_36' ? '19–36' : sel;
  return sel;
}

/** Monta o bet_label completo (rótulos das legs juntados por ", ") como o disparo faz. */
export function simBetLabel(legs: SimLeg[]): string {
  return legs.map(simLegLabel).join(', ');
}

/** Valor total e retorno bruto por número; null se alguma leg for desconhecida. */
export function parseSimBet(legs: SimLeg[], chipValue: number, table = '') {
  const mega = /mega.*roulette/i.test(table);
  if (!Array.isArray(legs) || !legs.length || !(chipValue > 0)) return null;
  const parsed: { numbers: number[]; mult: number; stake: number }[] = [];
  for (const leg of legs) {
    // Número pleno chega com selection numérica (ex: 7); coberturas/combinadas vêm como string
    // ("DOZEN_1", "split:34_35"). Normaliza o pleno para "NUMBER_n" antes de resolver.
    const raw = leg.selection;
    const sel = typeof raw === 'number' && Number.isInteger(raw)
      ? `NUMBER_${raw}`
      : typeof raw === 'string'
        ? (/^\d{1,2}$/.test(raw.trim()) ? `NUMBER_${raw.trim()}` : raw)
        : null;
    const numbers = sel ? numbersForBetChoice(sel) : null;
    const base = sel ? payoutForBetChoice(sel) : null;
    const mult = base === 36 && mega ? 30 : base; // mesma tabela de pagamento do Demo (Mega paga 30x no pleno)
    const chips = Number(leg.chips);
    if (!numbers || !mult || !Number.isInteger(chips) || chips < 1) return null;
    parsed.push({ numbers, mult, stake: cents(chips * chipValue) });
  }
  const stake = cents(parsed.reduce((s, l) => s + l.stake, 0));
  return { stake, grossFor: (n: number) => cents(parsed.reduce((s, l) => s + (l.numbers.includes(n) ? l.stake * l.mult : 0), 0)) };
}

// === Modo Real Simulado "resultado real": ajuste da entrada ===
// Para o roteiro usar o NÚMERO REAL da roleta, ajusta a entrada (mesmo tipo, mesma banca
// e mesmo payout) para cobrir (win) ou não cobrir (loss) o número que saiu. Devolve legs
// novas, ou null quando um ajuste do mesmo tipo não é possível (zero em aposta externa de
// win, tipos geométricos, tipos mistos) — aí o chamador cai no método de forçar o número.
const SIM_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const colorOf = (n: number) => (n === 0 ? null : SIM_RED.has(n) ? 'red' : 'black');
const parityOf = (n: number) => (n === 0 ? null : n % 2 === 0 ? 'even' : 'odd');
const dozenOf = (n: number) => (n === 0 ? null : n <= 12 ? 1 : n <= 24 ? 2 : 3);
const columnOf = (n: number) => (n === 0 ? null : ((n - 1) % 3) + 1);

export function adjustSimLegs(legs: SimLeg[], n: number, outcome: 'win' | 'loss'): SimLeg[] | null {
  if (!Array.isArray(legs) || legs.length === 0 || !Number.isInteger(n) || n < 0 || n > 36) return null;
  const kinds = new Set(legs.map((l) => String(l.kind ?? '')));
  if (kinds.size !== 1) return null; // tipos mistos → forçar
  const kind = [...kinds][0];
  const keep = (sel: string, src: SimLeg): SimLeg => {
    const cv = (src as { chip_value?: unknown }).chip_value;
    return { kind, selection: sel, chips: src.chips, ...(cv === undefined ? {} : { chip_value: cv }) } as SimLeg;
  };

  if (kind === 'straight') {
    const nums = legs.map((l) => Number(l.selection));
    if (nums.some((x) => !Number.isInteger(x) || x < 0 || x > 36)) return null;
    const has = nums.includes(n);
    if (outcome === 'win') {
      if (has) return legs.map((l, i) => keep(String(nums[i]), l));
      const idx = nums.findIndex((x) => x !== n);
      if (idx < 0) return null;
      return legs.map((l, i) => keep(String(i === idx ? n : nums[i]), l));
    }
    if (!has) return legs.map((l, i) => keep(String(nums[i]), l));
    let repl = -1;
    for (let c = 0; c <= 36; c++) { if (c !== n && !nums.includes(c)) { repl = c; break; } }
    if (repl < 0) return null;
    const idx = nums.indexOf(n);
    return legs.map((l, i) => keep(String(i === idx ? repl : nums[i]), l));
  }

  if (kind === 'dozen' || kind === 'column') {
    const groupOf = kind === 'dozen' ? dozenOf : columnOf;
    const prefix = kind === 'dozen' ? 'dozen_' : 'column_';
    const cur = legs.map((l) => { const m = /(\d)\s*$/.exec(String(l.selection)); return m ? Number(m[1]) : NaN; });
    if (cur.some((g) => !(g >= 1 && g <= 3))) return null;
    const curSet = new Set(cur);
    const g = groupOf(n);
    if (outcome === 'win') {
      if (g === null) return null; // zero → forçar
      if (curSet.has(g)) return legs.map((l, i) => keep(prefix + cur[i], l));
      return legs.map((l, i) => keep(prefix + (i === 0 ? g : cur[i]), l));
    }
    if (g === null) return legs.map((l, i) => keep(prefix + cur[i], l)); // 0 não é dúzia/coluna → perde
    if (!curSet.has(g)) return legs.map((l, i) => keep(prefix + cur[i], l));
    if (curSet.size >= 3) return null; // cobre as três → só perde no 0
    let r = -1;
    for (let t = 1; t <= 3; t++) { if (t !== g && !curSet.has(t)) { r = t; break; } }
    if (r < 0) for (let t = 1; t <= 3; t++) { if (t !== g) { r = t; break; } }
    if (r < 0) return null;
    return legs.map((l, i) => keep(prefix + (cur[i] === g ? r : cur[i]), l));
  }

  if (kind === 'color' || kind === 'parity') {
    if (legs.length !== 1) return null;
    const memberOf = kind === 'color' ? colorOf : parityOf;
    const a = kind === 'color' ? 'red' : 'even';
    const b = kind === 'color' ? 'black' : 'odd';
    const m = memberOf(n);
    if (outcome === 'win') { if (m === null) return null; return [keep(m, legs[0])]; }
    if (m === null) return [keep(String(legs[0].selection), legs[0])]; // 0 → qualquer lado perde
    return [keep(m === a ? b : a, legs[0])];
  }

  return null; // half, split, street, corner, sixline, trio, firstfour → forçar
}

/** Frame betResult no mesmo formato do betsvc (payout = líquido da aposta). */
export function simBetResultFrame(id: string, roleta: string, stake: number, gross: number, numero: number, roundId: string) {
  const payout = cents(gross - stake);
  return { type: 'betResult', id, ok: true, game: roleta, result: payout > 0 ? 'win' : 'loss', payout, stake, crash: numero, roundId };
}
