// Converts Mesa avançada / Race selections into saved strategy items and back.
// Items keep the existing key format; quantities live in `chips` (1–50) and the
// Race selections that produced each number live in `race_from`, so saving,
// reopening and editing keep exactly the same chip counts.
import type { StrategyItem } from '@/hooks/useAutoStrategies';
import { makeBet, OUTSIDE_BETS, type UiBet } from '@/lib/advancedBetUi';
import { buildRaceSelection, raceSelectionKey, type RaceSelection, type RaceSectorId } from '@/lib/raceBetUi';

export type AdvancedItem = StrategyItem & { chips?: number; race_from?: string[] };

const INSIDE_NATIVE: Partial<Record<UiBet['type'], string>> = {
  split: 'split', street: 'street', corner: 'corner', line: 'sixline', trio: 'trio', firstFour: 'firstfour',
};
const NATIVE_TO_UI: Record<string, UiBet['type']> = { split: 'split', street: 'street', corner: 'corner', sixline: 'line', trio: 'trio', firstfour: 'firstFour' };
const OUTSIDE_KEY: Record<string, string> = {
  'dozen-1': 'choice:duzia_1', 'dozen-2': 'choice:duzia_2', 'dozen-3': 'choice:duzia_3',
  'column-1': 'choice:coluna_1', 'column-2': 'choice:coluna_2', 'column-3': 'choice:coluna_3',
};
const OUTSIDE_SIMPLE: Partial<Record<UiBet['type'], string>> = { low: 'choice:baixo', high: 'choice:alto', even: 'choice:par', odd: 'choice:impar', red: 'choice:vermelho', black: 'choice:preto' };

export const MAX_ITEM_CHIPS = 50;

export function uiBetToItem(bet: UiBet): AdvancedItem {
  if (bet.type === 'number') return { key: `number:${bet.numbers[0]}`, label: `Número ${bet.numbers[0]}`, numbers: [bet.numbers[0]] };
  const native = INSIDE_NATIVE[bet.type];
  if (native) return { key: `choice:${native}:${bet.numbers.join('_')}`, label: bet.label, numbers: bet.numbers };
  const key = OUTSIDE_KEY[bet.id] ?? OUTSIDE_SIMPLE[bet.type];
  if (!key) throw new Error(`unsupported_bet:${bet.id}`);
  return { key, label: bet.label, numbers: bet.numbers };
}

export function itemToUiBet(item: StrategyItem): UiBet | null {
  const num = /^number:(\d{1,2})$/.exec(item.key);
  if (num) return makeBet('number', [Number(num[1])]);
  const adv = /^choice:(split|street|corner|sixline|trio|firstfour):([\d_]+)$/.exec(item.key);
  if (adv) return makeBet(NATIVE_TO_UI[adv[1]], adv[2].split('_').map(Number));
  return OUTSIDE_BETS.find((b) => (OUTSIDE_KEY[b.id] ?? OUTSIDE_SIMPLE[b.type]) === item.key) ?? null;
}

export function parseRaceKey(key: string): RaceSelection | null {
  const sector = /^sector:(voisins|tiers|orphelins|zero)$/.exec(key);
  if (sector) return buildRaceSelection('sector', 0, 0, sector[1] as RaceSectorId);
  const n = /^n:(\d{1,2}):(\d)$/.exec(key);
  if (!n || Number(n[1]) > 36) return null;
  const k = Number(n[2]);
  return k === 0 ? buildRaceSelection('single', Number(n[1]), 0) : buildRaceSelection('neighbors', Number(n[1]), k);
}

/** Board bets (one chip each) plus Race selections (one chip per number per selection), summed per key. */
export function combineSelections(board: UiBet[], race: RaceSelection[]): AdvancedItem[] {
  const out = new Map<string, AdvancedItem>();
  for (const bet of board) {
    const item = uiBetToItem(bet);
    if (!out.has(item.key)) out.set(item.key, { ...item, chips: 1 });
  }
  for (const sel of race) {
    const from = raceSelectionKey(sel);
    for (const n of sel.numbers) {
      const key = `number:${n}`;
      const cur = out.get(key) ?? { key, label: `Número ${n}`, numbers: [n], chips: 0 };
      out.set(key, { ...cur, chips: (cur.chips ?? 0) + 1, race_from: [...(cur.race_from ?? []), from] });
    }
  }
  return [...out.values()].map((item) => {
    const base = item.label.replace(/ ×\d+$/, '');
    const clean: AdvancedItem = { key: item.key, label: (item.chips ?? 1) > 1 ? `${base} ×${item.chips}` : base, numbers: item.numbers };
    if ((item.chips ?? 1) !== 1 || item.race_from?.length) clean.chips = item.chips;
    if (item.race_from?.length) clean.race_from = item.race_from;
    return clean;
  });
}

/** Rebuild the board bets and Race selections from saved items (exact inverse of combineSelections). */
export function splitSelections(items: StrategyItem[]): { board: UiBet[]; race: RaceSelection[] } {
  const board: UiBet[] = [];
  const raceKeys: string[] = [];
  for (const raw of items as AdvancedItem[]) {
    const fromRace = Array.isArray(raw.race_from) ? raw.race_from : [];
    fromRace.forEach((k) => { if (!raceKeys.includes(k)) raceKeys.push(k); });
    const own = (typeof raw.chips === 'number' ? raw.chips : 1) - fromRace.length;
    if (own > 0) { const bet = itemToUiBet(raw); if (bet) board.push(bet); }
  }
  return { board, race: raceKeys.map(parseRaceKey).filter((s): s is RaceSelection => s !== null) };
}

export function itemsCost(items: StrategyItem[], chipValue: number) {
  const chips = (items as AdvancedItem[]).reduce((sum, it) => sum + (typeof it.chips === 'number' ? it.chips : 1), 0);
  return { chips, unique: new Set(items.flatMap((i) => i.numbers)).size, total: Math.round(chips * chipValue * 100) / 100 };
}

/** Items the server must check (advanced kinds or explicit chip counts). */
export const usesAdvancedItems = (items: StrategyItem[]) =>
  (items as AdvancedItem[]).some((i) => /^choice:(split|street|corner|sixline|trio|firstfour):/.test(i.key) || i.chips !== undefined);

export const itemChips = (item: StrategyItem) => { const c = (item as AdvancedItem).chips; return typeof c === 'number' ? c : 1; };
