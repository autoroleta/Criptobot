// Estado do multiplicador ao vivo (SSE do gamedev-gateway). Só visual: não participa das apostas.
import { fromBetsvcGame, type CrashGame } from './crashBets';

export type LivePhase = 'flying' | 'crashed' | 'waiting';
export type LiveGame = { phase: LivePhase; current: number; final: number | null; crashedAt: number | null; history: number[] };
export type LiveState = Partial<Record<CrashGame, LiveGame>>;

export const CRASHED_HOLD_MS = 2000;
export const HISTORY_MAX = 40;

const empty = (): LiveGame => ({ phase: 'waiting', current: 1, final: null, crashedAt: null, history: [] });
const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Aplica um evento do SSE. `now` em ms. Histórico: mais recente primeiro. */
export function applyLiveEvent(state: LiveState, ev: unknown, now: number): LiveState {
  if (!ev || typeof ev !== 'object') return state;
  const e = ev as Record<string, unknown>;
  if (e.type === 'snapshot' && Array.isArray(e.games)) {
    const next: LiveState = { ...state };
    for (const g of e.games as Record<string, unknown>[]) {
      const id = typeof g.id === 'string' ? fromBetsvcGame(g.id) : null;
      if (!id) continue;
      const recent = Array.isArray(g.recent) ? (g.recent as { crash?: unknown }[]).map((r) => n(r.crash)).filter((v): v is number => v != null) : [];
      const cur = n(g.current);
      next[id] = { ...(next[id] ?? empty()), history: recent.slice(-HISTORY_MAX).reverse(), ...(cur != null && cur > 1 ? { phase: 'flying' as const, current: cur } : {}) };
    }
    return next;
  }
  const id = typeof e.game === 'string' ? fromBetsvcGame(e.game) : null;
  if (!id) return state;
  const g = state[id] ?? empty();
  if (e.type === 'tick') {
    const cur = n(e.current);
    if (cur == null) return state;
    return { ...state, [id]: { ...g, phase: 'flying', current: cur, final: null, crashedAt: null } };
  }
  if (e.type === 'result') {
    const c = n(e.crash);
    if (c == null) return state;
    return { ...state, [id]: { ...g, phase: 'crashed', current: c, final: c, crashedAt: now, history: [c, ...g.history].slice(0, HISTORY_MAX) } };
  }
  if (e.type === 'start') return { ...state, [id]: { ...g, phase: 'waiting', current: 1, final: null, crashedAt: null } };
  return state;
}

/** Depois de 2s mostrando o valor final, volta para x1.00 aguardando a próxima rodada. */
export function expireCrashed(state: LiveState, now: number): LiveState {
  let changed = false;
  const next: LiveState = { ...state };
  for (const k of Object.keys(next) as CrashGame[]) {
    const g = next[k]!;
    if (g.phase === 'crashed' && g.crashedAt != null && now - g.crashedAt >= CRASHED_HOLD_MS) {
      next[k] = { ...g, phase: 'waiting', current: 1 };
      changed = true;
    }
  }
  return changed ? next : state;
}

/** Faixa visual do multiplicador. */
export type CrashTier = 'low' | 'mid' | 'high' | 'top';
export const crashTier = (v: number): CrashTier => (v >= 10 ? 'top' : v >= 5 ? 'high' : v >= 2 ? 'mid' : 'low');

/** Divide um buffer SSE em payloads `data:` completos; devolve o resto incompleto. */
export function splitSse(buffer: string): { events: string[]; rest: string } {
  const parts = buffer.split(/\r?\n\r?\n/);
  const rest = parts.pop() ?? '';
  const events = parts
    .map((p) => p.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n'))
    .filter(Boolean);
  return { events, rest };
}
