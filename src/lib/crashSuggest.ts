import { FIXED_CRASH_RANGES, inRange, matchesPattern, type CrashRange } from './crashBets';

export type CrashSuggestion = { pattern: CrashRange[]; entries: number; wins: number; profit: number };

/** Backtest sem olhar o futuro: padrão casa nas velas até i, aposta na vela i+1 (1 ficha, sem gale). */
export function backtestPattern(velas: number[], pattern: CrashRange[], target: number) {
  let entries = 0, wins = 0, profit = 0;
  for (let i = pattern.length; i < velas.length; i++) {
    if (!matchesPattern(velas.slice(0, i), pattern)) continue;
    entries++;
    if (velas[i] >= target) { wins++; profit += target - 1; } else profit -= 1;
  }
  return { entries, wins, profit: +profit.toFixed(2) };
}

/** Testa sequências de 1 a 3 faixas nas últimas 50 velas (mais antiga primeiro). */
export function suggestCrashStrategies(velas: number[], target: number, ranges: CrashRange[] = FIXED_CRASH_RANGES, limit = 5, minEntries = 3): CrashSuggestion[] {
  const last = velas.slice(-50);
  const seqs: CrashRange[][] = [];
  const grow = (cur: CrashRange[]) => {
    if (cur.length) seqs.push(cur);
    if (cur.length === 3) return;
    for (const r of ranges) grow([...cur, r]);
  };
  grow([]);
  return seqs
    .map((pattern) => ({ pattern, ...backtestPattern(last, pattern, target) }))
    .filter((s) => s.entries >= minEntries && s.profit > 0)
    .sort((a, b) => b.profit - a.profit || b.wins / b.entries - a.wins / a.entries)
    .slice(0, limit);
}

export const rangeOf = (crash: number, ranges: CrashRange[] = FIXED_CRASH_RANGES) => ranges.find((r) => inRange(crash, r));

/** Assertividade sem gale e com até `gales` gales no mesmo conjunto de velas (mais antiga primeiro). */
export function backtestBoth(velas: number[], pattern: CrashRange[], target: number, gales: number) {
  const dry = backtestPattern(velas, pattern, target);
  let entries = 0, wins = 0;
  for (let i = pattern.length; i < velas.length; i++) {
    if (!matchesPattern(velas.slice(0, i), pattern)) continue;
    let j = i, won = false;
    for (; j <= i + gales && j < velas.length; j++) if (velas[j] >= target) { won = true; break; }
    if (!won && j < i + gales + 1) break; // ciclo ainda sem desfecho
    entries++; if (won) wins++;
    i = j; // próximo padrão só depois do ciclo terminar
  }
  return { dry: { entries: dry.entries, wins: dry.wins }, gale: { entries, wins } };
}
