// UI-ONLY model for the advanced roulette selection preview.
// Never sent to the backend, never saved in a strategy — not a bet contract.

export type UiBetType = 'number' | 'split' | 'street' | 'corner' | 'line' | 'trio' | 'firstFour' | 'dozen' | 'column' | 'low' | 'high' | 'even' | 'odd' | 'red' | 'black';
export type UiBetFilter = 'all' | 'number' | 'split' | 'street' | 'corner' | 'line' | 'zero' | 'outside';
export type UiBet = { id: string; type: UiBetType; numbers: number[]; label: string };

export const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const COLS = 12;
export const ROWS = 3;

export const TYPE_NAME: Record<UiBetType, string> = {
  number: 'Número', split: 'Dividida', street: 'Rua', corner: 'Canto', line: 'Linha', trio: 'Trio', firstFour: 'Primeiros quatro',
  dozen: 'Dúzia', column: 'Coluna', low: '1–18', high: '19–36', even: 'Par', odd: 'Ímpar', red: 'Vermelho', black: 'Preto',
};

export const FILTERS: { id: UiBetFilter; label: string }[] = [
  { id: 'all', label: 'Todos' }, { id: 'number', label: 'Números' }, { id: 'split', label: 'Divididas' },
  { id: 'street', label: 'Ruas' }, { id: 'corner', label: 'Cantos' }, { id: 'line', label: 'Linhas' }, { id: 'zero', label: 'Zero' }, { id: 'outside', label: 'Externas' },
];

/** Horizontal board: row 0 = top (3,6,…36), row 2 = bottom (1,4,…34). */
export const numberAt = (col: number, row: number) => col * 3 + (3 - row);
export const cellOf = (n: number) => ({ col: Math.floor((n - 1) / 3), row: 3 - (((n - 1) % 3) + 1) });

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export function makeBet(type: UiBetType, numbers: number[], extra?: string): UiBet {
  const nums = [...numbers].sort((a, b) => a - b);
  const id = `${type}-${extra ?? nums.join('-')}`;
  let label: string;
  if (type === 'number') label = `Número ${nums[0]}`;
  else if (type === 'line') label = `Linha ${nums[0]}–${nums[nums.length - 1]}`;
  else if (type === 'dozen') label = `${extra}ª Dúzia`;
  else if (type === 'column') label = `${extra}ª Coluna`;
  else if (['split', 'street', 'corner', 'trio', 'firstFour'].includes(type)) label = `${TYPE_NAME[type]} ${nums.join('/')}`;
  else label = TYPE_NAME[type];
  return { id, type, numbers: nums, label };
}

export const tooltipNumbers = (bet: UiBet) => bet.numbers.length > 12
  ? `${bet.numbers.length} números`
  : bet.numbers.join(' · ');

const street = (col: number) => makeBet('street', range(col * 3 + 1, col * 3 + 3));
const line = (col: number) => makeBet('line', range(col * 3 + 1, col * 3 + 6));

/**
 * Maps a pointer position inside one cell (fx, fy in 0..1) to the bet it represents.
 * Priority by visual position: crossing → corner/line, edge → split/street, centre → number.
 * `edge` is the share of the cell treated as border (bigger for touch).
 */
export function detectBet(col: number, row: number, fx: number, fy: number, filter: UiBetFilter = 'all', edge = 0.22): UiBet | null {
  if (col === -1) return detectZeroBet(fy, fx, filter, edge > 0.25 ? 0.45 : 0.55, edge > 0.25 ? 0.12 : 0.09);
  // Left edge of the first column borders the zero → zero splits / trios / first four.
  if (col === 0 && fx < edge && (filter === 'all' || filter === 'zero' || filter === 'split' || filter === 'street')) {
    return detectZeroBet((row + fy) / ROWS, 1, filter, 0.55, edge > 0.25 ? 0.12 : 0.09);
  }
  if (filter === 'zero') return null;
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS || filter === 'outside') return null;
  const n = numberAt(col, row);
  const nearL = fx < edge && col > 0, nearR = fx > 1 - edge && col < COLS - 1;
  const nearT = fy < edge && row > 0, nearB = fy > 1 - edge && row < ROWS - 1;
  const bottomEnd = row === ROWS - 1 && fy > 1 - edge;
  const hc = nearL ? col - 1 : nearR ? col : null; // left column of the vertical boundary
  const vr = nearT ? row - 1 : nearB ? row : null; // top row of the horizontal boundary

  if (filter === 'number') return makeBet('number', [n]);
  if (filter === 'street') return street(col);
  if (filter === 'line') { const c = fx < 0.5 ? (col > 0 ? col - 1 : 0) : (col < COLS - 1 ? col : col - 1); return line(c); }
  if (filter === 'split') {
    const opts: [number, UiBet][] = [];
    if (col > 0) opts.push([fx, makeBet('split', [n, numberAt(col - 1, row)])]);
    if (col < COLS - 1) opts.push([1 - fx, makeBet('split', [n, numberAt(col + 1, row)])]);
    if (row > 0) opts.push([fy, makeBet('split', [n, numberAt(col, row - 1)])]);
    if (row < ROWS - 1) opts.push([1 - fy, makeBet('split', [n, numberAt(col, row + 1)])]);
    return opts.sort((a, b) => a[0] - b[0])[0][1];
  }
  if (filter === 'corner') {
    const c = fx < 0.5 ? Math.max(col - 1, 0) : Math.min(col, COLS - 2);
    const r = fy < 0.5 ? Math.max(row - 1, 0) : Math.min(row, ROWS - 2);
    return makeBet('corner', [numberAt(c, r), numberAt(c + 1, r), numberAt(c, r + 1), numberAt(c + 1, r + 1)]);
  }

  // filter === 'all'
  if (bottomEnd) return hc != null ? line(hc) : street(col);
  if (hc != null && vr != null) return makeBet('corner', [numberAt(hc, vr), numberAt(hc + 1, vr), numberAt(hc, vr + 1), numberAt(hc + 1, vr + 1)]);
  if (hc != null) return makeBet('split', [numberAt(hc, row), numberAt(hc + 1, row)]);
  if (vr != null) return makeBet('split', [numberAt(col, vr), numberAt(col, vr + 1)]);
  return makeBet('number', [n]);
}

const ZERO_SPLIT_BY_ROW = [3, 2, 1];
export const ZERO_BETS = {
  zero: makeBet('number', [0]),
  split: (n: number) => makeBet('split', [0, n]),
  trio012: makeBet('trio', [0, 1, 2]),
  trio023: makeBet('trio', [0, 2, 3]),
  firstFour: makeBet('firstFour', [0, 1, 2, 3]),
};

/**
 * Zero column hit map. `gy` = 0..1 over the full board height, `fx` = 0..1 inside the zero cell.
 * Left 55% → number 0 (big, easy target). Right strip (touching 1/2/3): splits per row,
 * trios on the 2/3 and 1/2 borders, first four at the bottom corner. Generous bands (±0.09).
 */
export function detectZeroBet(gy: number, fx: number, filter: UiBetFilter = 'all', numberZone = 0.55, band = 0.09): UiBet | null {
  if (!['all', 'zero', 'number', 'split', 'street'].includes(filter)) return null;
  const y = Math.min(0.999, Math.max(0, gy));
  if (filter === 'number') return ZERO_BETS.zero;
  if (fx < numberZone && filter !== 'split' && filter !== 'street') return ZERO_BETS.zero;
  const rowSplit = ZERO_BETS.split(ZERO_SPLIT_BY_ROW[Math.floor(y * ROWS)]);
  if (filter === 'split') return rowSplit;
  if (filter === 'street') return y < 0.5 ? ZERO_BETS.trio023 : ZERO_BETS.trio012;
  if (y > 1 - band) return ZERO_BETS.firstFour;
  if (Math.abs(y - 1 / 3) < band) return ZERO_BETS.trio023;
  if (Math.abs(y - 2 / 3) < band) return ZERO_BETS.trio012;
  return rowSplit;
}

/** Anchor of a bet in board units: x 0..1 = zero column, x c+1..c+2 = column c; y 0..3 rows. */
export function betAnchor(bet: UiBet): { x: number; y: number } | null {
  if (bet.numbers.includes(0)) {
    if (bet.type === 'number') return { x: 0.5, y: 1.5 };
    if (bet.type === 'firstFour') return { x: 1, y: 3 };
    if (bet.type === 'trio') return { x: 1, y: bet.numbers.includes(3) ? 1 : 2 };
    return { x: 1, y: cellOf(bet.numbers[1]).row + 0.5 };
  }
  if (!['number', 'split', 'corner', 'street', 'line'].includes(bet.type)) return null;
  const cells = bet.numbers.map(cellOf);
  const x = cells.reduce((s, c) => s + c.col + 1.5, 0) / cells.length;
  const y = bet.type === 'street' || bet.type === 'line' ? ROWS : cells.reduce((s, c) => s + c.row + 0.5, 0) / cells.length;
  return { x, y };
}

export const OUTSIDE_BETS: UiBet[] = [
  makeBet('dozen', range(1, 12), '1'), makeBet('dozen', range(13, 24), '2'), makeBet('dozen', range(25, 36), '3'),
  makeBet('column', range(1, 36).filter((x) => x % 3 === 1), '1'), makeBet('column', range(1, 36).filter((x) => x % 3 === 2), '2'), makeBet('column', range(1, 36).filter((x) => x % 3 === 0), '3'),
  makeBet('low', range(1, 18)), makeBet('high', range(19, 36)), makeBet('even', range(1, 36).filter((x) => x % 2 === 0)),
  makeBet('odd', range(1, 36).filter((x) => x % 2 === 1)), makeBet('red', [...RED_NUMBERS]), makeBet('black', range(1, 36).filter((x) => !RED_NUMBERS.has(x))),
];

export const toggleBet = (list: UiBet[], bet: UiBet) => list.some((b) => b.id === bet.id) ? list.filter((b) => b.id !== bet.id) : [...list, bet];

/** Teaching markers (learning mode): fractional board positions of every split, corner, street and line. */
export function learningMarkers() {
  const out: { x: number; y: number; type: UiBetType }[] = [];
  for (let c = 0; c < COLS; c++) {
    out.push({ x: (c + 0.5) / COLS, y: 1, type: 'street' });
    if (c < COLS - 1) out.push({ x: (c + 1) / COLS, y: 1, type: 'line' });
    for (let r = 0; r < ROWS; r++) {
      if (c < COLS - 1) out.push({ x: (c + 1) / COLS, y: (r + 0.5) / ROWS, type: 'split' });
      if (r < ROWS - 1) out.push({ x: (c + 0.5) / COLS, y: (r + 1) / ROWS, type: 'split' });
      if (c < COLS - 1 && r < ROWS - 1) out.push({ x: (c + 1) / COLS, y: (r + 1) / ROWS, type: 'corner' });
    }
  }
  return out;
}

/** Teaching markers for the zero bets, in board units (see betAnchor). */
export const ZERO_MARKERS: { x: number; y: number; type: UiBetType }[] = [
  { x: 1, y: 0.5, type: 'split' }, { x: 1, y: 1.5, type: 'split' }, { x: 1, y: 2.5, type: 'split' },
  { x: 1, y: 1, type: 'trio' }, { x: 1, y: 2, type: 'trio' }, { x: 1, y: 3, type: 'firstFour' },
];

/** Visual-preview flag: dev builds, or opt-in via ?flag=rouletteAdvancedBetUi (persisted locally). */
export function rouletteAdvancedBetUiEnabled() {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('flag') === 'rouletteAdvancedBetUi') localStorage.setItem('rouletteAdvancedBetUi', '1');
  return import.meta.env.DEV || localStorage.getItem('rouletteAdvancedBetUi') === '1';
}
