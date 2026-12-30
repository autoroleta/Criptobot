// UI-ONLY model for the Race / Racetrack preview. Never sent to the backend, never saved — not a bet contract.

/** European wheel order (clockwise). */
export const RACE_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26] as const;

export type RaceMode = 'single' | 'neighbors' | 'sector';
export type RaceSectorId = 'voisins' | 'tiers' | 'orphelins' | 'zero';
export type RaceSelection = { mode: RaceMode; center: number; k: number; sector?: RaceSectorId; numbers: number[] };

export const SECTORS: Record<RaceSectorId, { label: string; numbers: number[] }> = {
  voisins: { label: 'Voisins du zéro', numbers: [22, 18, 29, 7, 28, 12, 35, 3, 26, 0, 32, 15, 19, 4, 21, 2, 25] },
  tiers: { label: 'Tiers du cylindre', numbers: [27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33] },
  orphelins: { label: 'Orphelins', numbers: [17, 34, 6, 1, 20, 14, 31, 9] },
  zero: { label: 'Jeu zéro', numbers: [12, 35, 3, 26, 0, 32, 15] },
};

export const raceIndex = (n: number) => RACE_ORDER.indexOf(n as (typeof RACE_ORDER)[number]);

/** Centre + k numbers on each side, wrapping around the wheel; returned in wheel reading order. */
export function raceNeighbors(center: number, k: number): number[] {
  const i = raceIndex(center);
  if (i < 0) return [];
  const kk = Math.max(0, Math.min(18, Math.floor(k)));
  const len = RACE_ORDER.length;
  return Array.from({ length: kk * 2 + 1 }, (_, j) => RACE_ORDER[(((i - kk + j) % len) + len) % len]);
}

/** Main sector of a number (jeu zéro is a sub-set of voisins, so it is only chosen explicitly). */
export const sectorOf = (n: number): RaceSectorId =>
  SECTORS.tiers.numbers.includes(n) ? 'tiers' : SECTORS.orphelins.numbers.includes(n) ? 'orphelins' : 'voisins';

export function buildRaceSelection(mode: RaceMode, center: number, k: number, sector?: RaceSectorId): RaceSelection {
  if (mode === 'single') return { mode, center, k: 0, numbers: [center] };
  if (mode === 'sector') {
    const s = sector ?? sectorOf(center);
    return { mode, center, k: 0, sector: s, numbers: SECTORS[s].numbers };
  }
  return { mode, center, k, numbers: raceNeighbors(center, k) };
}

export function raceLabel(sel: RaceSelection) {
  if (sel.mode === 'sector') return SECTORS[sel.sector!].label;
  if (sel.mode === 'single' || sel.k === 0) return `Race ${sel.center}`;
  return `Race ${sel.center} + ${sel.k} ${sel.k === 1 ? 'vizinho' : 'vizinhos'}`;
}

/** Visual-preview flag: same opt-in as the advanced table preview. */
export { rouletteAdvancedBetUiEnabled as raceBetUiEnabled } from '@/lib/advancedBetUi';

/** Max neighbours per side in the race preview (9 → 19 numbers). */
export const RACE_MAX_K = 9;

/** Identity of a selection: same centre + same neighbour count (or same sector) is the same selection. */
export const raceSelectionKey = (s: RaceSelection) => (s.mode === 'sector' ? `sector:${s.sector}` : `n:${s.center}:${s.mode === 'single' ? 0 : s.k}`);

/** Add a selection, or remove it if an identical one already exists (toggle). Earlier selections keep their own k. */
export function toggleRaceSelection(list: RaceSelection[], next: RaceSelection): RaceSelection[] {
  const key = raceSelectionKey(next);
  return list.some((s) => raceSelectionKey(s) === key) ? list.filter((s) => raceSelectionKey(s) !== key) : [...list, next];
}

/** How many selections include each number (UI-only coverage). */
export function raceCoverage(list: RaceSelection[]) {
  const m = new Map<number, number>();
  list.forEach((s) => s.numbers.forEach((n) => m.set(n, (m.get(n) ?? 0) + 1)));
  return m;
}

export function raceStats(list: RaceSelection[]) {
  return { selections: list.length, positions: list.reduce((a, s) => a + s.numbers.length, 0), unique: raceCoverage(list).size };
}
