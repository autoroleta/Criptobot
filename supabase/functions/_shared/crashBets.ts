// Regras compartilhadas do Módulo Crash (app Vite + funções Deno). Sem imports de runtime.

export const CRASH_GAMES = ['lucky_jet', 'rocket_queen', 'rocket_x', 'crash'] as const;
export type CrashGame = typeof CRASH_GAMES[number];

export const CRASH_GAME_LABELS: Record<CrashGame, string> = {
  lucky_jet: 'Lucky Jet',
  rocket_queen: 'Rocket Queen',
  rocket_x: 'Rocket X',
  crash: 'Crash',
};

export const isCrashGame = (v: unknown): v is CrashGame =>
  typeof v === 'string' && (CRASH_GAMES as readonly string[]).includes(v);

/** Faixa: min inclusivo, max exclusivo; null = aberto. */
export type CrashRange = { id: string; label: string; min: number | null; max: number | null };

export const FIXED_CRASH_RANGES: CrashRange[] = [
  { id: 'lt2', label: 'Abaixo de 2x', min: null, max: 2 },
  { id: '2-5', label: '2x a 5x', min: 2, max: 5 },
  { id: '5-10', label: '5x a 10x', min: 5, max: 10 },
  { id: 'gt10', label: 'Acima de 10x', min: 10, max: null },
];

export function inRange(crash: number, r: Pick<CrashRange, 'min' | 'max'>): boolean {
  if (!Number.isFinite(crash)) return false;
  if (r.min != null && crash < r.min) return false;
  if (r.max != null && crash >= r.max) return false;
  return true;
}

export function validateRange(r: Pick<CrashRange, 'min' | 'max'>): string | null {
  if (r.min == null && r.max == null) return 'Defina pelo menos um limite.';
  if (r.min != null && r.min < 1) return 'O mínimo é 1x.';
  if (r.min != null && r.max != null && r.max <= r.min) return 'O limite final deve ser maior que o inicial.';
  return null;
}

/** Todos os jogos aceitam slot 0, slot 1 ou ambos, cada um com alvo próprio. */
export type CrashSlot = { slot: 0 | 1; autoCashOut: number };

export function validateSlots(game: CrashGame, slots: CrashSlot[]): string | null {
  if (slots.length === 0) return 'Escolha pelo menos um slot.';
  if (slots.length > 2) return 'No máximo dois slots.';
  if (new Set(slots.map((s) => s.slot)).size !== slots.length) return 'Slot repetido.';
  for (const s of slots) {
    if (!(s.autoCashOut > 1)) return 'O alvo de saída deve ser maior que 1x.';
  }
  return null;
}

/** Cada slot aposta o stake cheio e liquida sozinho. */
export function slotOrders(game: CrashGame, stake: number, slots: CrashSlot[]) {
  return slots.map((s) => ({
    game,
    stake,
    autoCashOut: s.autoCashOut,
    slotIndex: s.slot,
  }));
}

/** Demo: WIN se a vela real alcançou o alvo. Lucro = stake × (alvo − 1); LOSS = −stake. */
export function settleDemoSlot(stake: number, autoCashOut: number, crash: number) {
  const win = crash >= autoCashOut;
  return { result: win ? 'win' as const : 'loss' as const, profit: win ? +(stake * (autoCashOut - 1)).toFixed(2) : -stake };
}

/** Padrão = sequência de faixas; casa com as velas mais recentes (última = mais nova). */
export function matchesPattern(recent: number[], pattern: CrashRange[]): boolean {
  if (pattern.length === 0 || recent.length < pattern.length) return false;
  const tail = recent.slice(-pattern.length);
  return pattern.every((r, i) => inRange(tail[i], r));
}

/** Nomes usados pelo betsvc e pelo catalogador (history.db). */
export const BETSVC_GAME: Record<CrashGame, string> = { lucky_jet: 'luckyjet', rocket_queen: 'rocketqueen', rocket_x: 'rocketx', crash: 'crash' };
export function fromBetsvcGame(v: string): CrashGame | null {
  const k = v.toLowerCase().replace(/[^a-z]/g, '');
  return (Object.keys(BETSVC_GAME) as CrashGame[]).find((g) => BETSVC_GAME[g] === k) ?? null;
}
