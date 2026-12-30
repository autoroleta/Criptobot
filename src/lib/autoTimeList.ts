// "Gerar lista automática": pure, reproducible generator for time lists.
// Times are uniformly random inside the next full hour; history only guides which bet is chosen.
import { AUTO_ROULETTE_REGIONS } from '@/lib/autoStrategyProbability';
import type { TimeEntryBet, TimeEntryDraft } from '@/lib/operationSchedules';

export const AUTO_LIST_METHOD_VERSION = 'auto-list-v1';
export const AUTO_LIST_TIMEZONE = 'America/Sao_Paulo';
export const AUTO_LIST_TZ_LABEL = 'Horário de Brasília (UTC−03:00)';
const TZ_OFFSET_MS = -3 * 3_600_000; // Brasília, no DST
export const MIN_SAMPLE = 100;
export const WHEEL_SIZE = 37; // European single zero; the only variant in the catalog
export const DEFAULT_PERIOD_HOURS = 24;

export type AutoBetType = 'auto' | 'cor' | 'paridade' | 'metade' | 'duzia' | 'coluna' | 'duas_duzias' | 'duas_colunas';
export const AUTO_BET_TYPES: { id: AutoBetType; label: string }[] = [
  { id: 'auto', label: 'O sistema escolhe (qualquer região)' },
  { id: 'cor', label: 'Cor' }, { id: 'paridade', label: 'Ímpar / Par' }, { id: 'metade', label: 'Baixo / Alto' },
  { id: 'duzia', label: 'Dúzia' }, { id: 'coluna', label: 'Coluna' }, { id: 'duas_duzias', label: '2 dúzias' }, { id: 'duas_colunas', label: '2 colunas' },
];

const region = (key: string): TimeEntryBet => {
  const r = AUTO_ROULETTE_REGIONS.find((x) => x.key === key)!;
  return { key: `choice:${r.key}`, label: r.label, numbers: [...r.numbers] };
};
const family = (f: string) => AUTO_ROULETTE_REGIONS.filter((r) => r.family === f).map((r) => [region(r.key)]);
const pairs = (f: string) => { const rs = AUTO_ROULETTE_REGIONS.filter((r) => r.family === f); const out: TimeEntryBet[][] = []; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) out.push([region(rs[i].key), region(rs[j].key)]); return out; };

/** Allowed selections per bet type, in a fixed order (used as the tie-break). */
export function optionsFor(type: AutoBetType): TimeEntryBet[][] {
  switch (type) {
    case 'auto': return (['cor', 'paridade', 'metade', 'duzia', 'coluna', 'duas_duzias', 'duas_colunas'] as const).flatMap((t) => optionsFor(t));
    case 'cor': return family('cor');
    case 'paridade': return family('paridade');
    case 'metade': return family('metade');
    case 'duzia': return family('duzia');
    case 'coluna': return family('coluna');
    case 'duas_duzias': return pairs('duzia');
    case 'duas_colunas': return pairs('coluna');
  }
}
export const optionKey = (o: TimeEntryBet[]) => o.map((b) => b.key).join('+');
export const optionLabel = (o: TimeEntryBet[]) => o.map((b) => b.label).join(' + ');

/** Union of covered numbers (intersections counted once). */
export const coverage = (o: TimeEntryBet[]) => [...new Set(o.flatMap((b) => b.numbers))].sort((a, b) => a - b);

/** Return multiplier (stake included) of one chip on each leg. */
const legReturn = (b: TimeEntryBet) => (b.numbers.length === 12 ? 3 : b.numbers.length === 18 ? 2 : 36 / b.numbers.length);

/** Theoretical probabilities with one equal chip per position, zero included in the 37 pockets. */
export function theoretical(o: TimeEntryBet[]) {
  const covered = coverage(o);
  let profit = 0;
  for (let n = 0; n < WHEEL_SIZE; n++) {
    const net = o.reduce((s, b) => s + (b.numbers.includes(n) ? legReturn(b) : 0), 0) - o.length;
    if (net > 1e-9) profit++;
  }
  return { covered, hit: covered.length / WHEEL_SIZE, profit: profit / WHEEL_SIZE };
}

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const newSeed = () => (crypto.getRandomValues(new Uint32Array(1))[0] >>> 0);

/** Next full hour in Brasília. 12:00 → 13:00; 23:30 → 00:00 next day. */
export function nextFullHour(now: Date) {
  const local = new Date(now.getTime() + TZ_OFFSET_MS);
  const startLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), local.getUTCHours() + 1);
  const s = new Date(startLocal);
  const date = `${s.getUTCFullYear()}-${String(s.getUTCMonth() + 1).padStart(2, '0')}-${String(s.getUTCDate()).padStart(2, '0')}`;
  return { date, hour: s.getUTCHours(), startUtc: new Date(startLocal - TZ_OFFSET_MS).toISOString(), endUtc: new Date(startLocal - TZ_OFFSET_MS + 3_600_000 - 1000).toISOString() };
}

/** 12–21 distinct minutes of the hour, chronological. */
export function randomMinutes(next: () => number) {
  const count = 12 + Math.floor(next() * 10);
  const pool = Array.from({ length: 60 }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, count).sort((a, b) => a - b);
}

export type HistoryRow = { id: string; round_id?: string | null; numero: number | null; roleta: string; created_at: string; occurred_at?: string | null };

/** Only valid, completed rounds of this table before the cutoff; deduped by round ID. */
export function cleanHistory(rows: HistoryRow[], table: string, cutoffIso: string, periodHours: number) {
  const cutoff = Date.parse(cutoffIso); const from = cutoff - periodHours * 3_600_000;
  const seen = new Set<string>(); const out: { at: number; n: number }[] = []; let rejected = 0;
  for (const r of rows) {
    const at = Date.parse(r.occurred_at ?? r.created_at);
    const key = r.round_id || r.id;
    if (r.roleta !== table || !Number.isFinite(at) || at >= cutoff || at < from) continue;
    if (!Number.isInteger(r.numero) || (r.numero as number) < 0 || (r.numero as number) >= WHEEL_SIZE) { rejected++; continue; }
    if (seen.has(key)) { rejected++; continue; }
    seen.add(key); out.push({ at, n: r.numero as number });
  }
  out.sort((a, b) => a.at - b.at);
  return { numbers: out.map((x) => x.n), firstAt: out[0] ? new Date(out[0].at).toISOString() : null, lastAt: out.length ? new Date(out[out.length - 1].at).toISOString() : null, rejected };
}

/** Wilson 95% interval. */
export function wilson(hits: number, n: number) {
  if (!n) return { low: 0, high: 1 };
  const z = 1.96, p = hits / n, d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d, m = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { low: Math.max(0, c - m), high: Math.min(1, c + m) };
}

export type OptionStat = { key: string; label: string; theoretical: ReturnType<typeof theoretical>; hits: number; observed: number; ci: { low: number; high: number } };
export function optionStats(o: TimeEntryBet[], numbers: number[]): OptionStat {
  const cov = new Set(coverage(o)); const hits = numbers.filter((n) => cov.has(n)).length;
  return { key: optionKey(o), label: optionLabel(o), theoretical: theoretical(o), hits, observed: numbers.length ? hits / numbers.length : 0, ci: wilson(hits, numbers.length) };
}

export type AutoListParams = { table: string; betType: AutoBetType; selection: string | 'history'; periodHours: number; allowRandom?: boolean };
export type AutoListResult = {
  ok: true; method_version: string; seed: number; params: AutoListParams; generated_at: string; cutoff: string; timezone: string;
  date: string; hour: number; start_utc: string; end_utc: string; entries: TimeEntryDraft[]; chosen: string; chosen_label: string;
  basis: 'history' | 'random_theoretical';
  sample: { size: number; first_at: string | null; last_at: string | null; rejected: number; quality: 'ok' | 'insufficient' };
  stats: OptionStat[]; rule: string;
} | { ok: false; reason: 'insufficient_data' | 'invalid_selection'; sample_size: number };

export const HISTORY_RULE = 'Maior frequência observada no período; empate → primeira opção na ordem fixa da mesa.';

/** Fully reproducible from (params, seed, now, rows). */
export function generateAutoList(params: AutoListParams, seed: number, now: Date, rows: HistoryRow[]): AutoListResult {
  const opts = optionsFor(params.betType);
  const cutoff = now.toISOString();
  const h = cleanHistory(rows, params.table, cutoff, params.periodHours);
  const insufficient = h.numbers.length < MIN_SAMPLE;
  if (insufficient && !params.allowRandom) return { ok: false, reason: 'insufficient_data', sample_size: h.numbers.length };
  const stats = opts.map((o) => optionStats(o, h.numbers));
  let idx: number;
  if (params.selection === 'history') {
    if (insufficient) return { ok: false, reason: 'insufficient_data', sample_size: h.numbers.length };
    idx = stats.reduce((best, s, i) => (s.observed > stats[best].observed ? i : best), 0);
  } else {
    idx = opts.findIndex((o) => optionKey(o) === params.selection);
    if (idx < 0) return { ok: false, reason: 'invalid_selection', sample_size: h.numbers.length };
  }
  const chosen = opts[idx];
  const next = rng(seed); const slot = nextFullHour(now);
  const hh = String(slot.hour).padStart(2, '0');
  const entries = randomMinutes(next).map((m) => ({ time: `${hh}:${String(m).padStart(2, '0')}:00`, repeat_daily: false, enabled: true, date: slot.date, bet_items: chosen.map((b) => ({ ...b, numbers: [...b.numbers] })) }));
  return {
    ok: true, method_version: AUTO_LIST_METHOD_VERSION, seed, params, generated_at: cutoff, cutoff, timezone: AUTO_LIST_TIMEZONE,
    date: slot.date, hour: slot.hour, start_utc: slot.startUtc, end_utc: slot.endUtc, entries, chosen: optionKey(chosen), chosen_label: optionLabel(chosen),
    basis: insufficient ? 'random_theoretical' : 'history',
    sample: { size: h.numbers.length, first_at: h.firstAt, last_at: h.lastAt, rejected: h.rejected, quality: insufficient ? 'insufficient' : 'ok' },
    stats, rule: params.selection === 'history' ? HISTORY_RULE : 'Seleção fixa escolhida pelo usuário.',
  };
}

/** Probabilistic score: how far the observed frequency sits above the theoretical chance, using the
 *  conservative Wilson lower bound so small samples are not over-trusted. Comparable across bet types. */
export const edgeScore = (s: OptionStat) => s.ci.low - s.theoretical.hit;
export const AUTO_RULE = 'Para cada mesa, entre todas as regiões (cor, ímpar/par, baixo/alto, dúzias, colunas, 2 dúzias, 2 colunas): maior vantagem conservadora = limite inferior do IC 95% − chance teórica; empate → primeira na ordem fixa.';

export type MultiListParams = { tables: string[]; betType: AutoBetType; selection: string | 'history'; periodHours: number; allowRandom?: boolean };
export type TablePick = { table: string; chosen: string; chosen_label: string; basis: 'history' | 'random_theoretical'; sample: { size: number; first_at: string | null; last_at: string | null; rejected: number }; stats: OptionStat[]; times: string[] };
export type MultiListResult = {
  ok: true; method_version: string; seed: number; params: MultiListParams; generated_at: string; cutoff: string; timezone: string;
  date: string; hour: number; start_utc: string; end_utc: string; entries: TimeEntryDraft[]; picks: TablePick[]; rule: string;
} | { ok: false; reason: 'insufficient_data' | 'invalid_selection' | 'no_tables'; tables: { table: string; sample_size: number }[] };

/** Several tables in one hour: every time is unique (one minute each), so no two entries ever collide;
 *  minutes are shuffled across the chosen tables. Fully reproducible from (params, seed, now, rows). */
export function generateMultiTableList(params: MultiListParams, seed: number, now: Date, rows: HistoryRow[]): MultiListResult {
  const tables = [...new Set(params.tables)].filter(Boolean);
  if (!tables.length) return { ok: false, reason: 'no_tables', tables: [] };
  const opts = optionsFor(params.betType);
  const cutoff = now.toISOString();
  const picks: TablePick[] = []; const bad: { table: string; sample_size: number }[] = []; let invalid = false;
  for (const table of tables) {
    const h = cleanHistory(rows, table, cutoff, params.periodHours);
    const insufficient = h.numbers.length < MIN_SAMPLE;
    const stats = opts.map((o) => optionStats(o, h.numbers));
    let idx: number;
    if (params.selection === 'history' || params.betType === 'auto') {
      if (insufficient) { bad.push({ table, sample_size: h.numbers.length }); continue; }
      const score = params.betType === 'auto' ? edgeScore : (x: OptionStat) => x.observed;
      idx = stats.reduce((best, x, i) => (score(x) > score(stats[best]) + 1e-12 ? i : best), 0);
    } else {
      idx = opts.findIndex((o) => optionKey(o) === params.selection);
      if (idx < 0) { invalid = true; break; }
      if (insufficient && !params.allowRandom) { bad.push({ table, sample_size: h.numbers.length }); continue; }
    }
    picks.push({ table, chosen: optionKey(opts[idx]), chosen_label: optionLabel(opts[idx]), basis: insufficient ? 'random_theoretical' : 'history',
      sample: { size: h.numbers.length, first_at: h.firstAt, last_at: h.lastAt, rejected: h.rejected }, stats, times: [] });
  }
  if (invalid) return { ok: false, reason: 'invalid_selection', tables: [] };
  if (bad.length) return { ok: false, reason: 'insufficient_data', tables: bad };
  const next = rng(seed); const slot = nextFullHour(now); const hh = String(slot.hour).padStart(2, '0');
  const minutes = randomMinutes(next);
  // Balanced assignment: each table gets ⌊n/k⌋ or ⌈n/k⌉ times, order shuffled by the same seed.
  const owners = minutes.map((_, i) => i % picks.length);
  for (let i = owners.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [owners[i], owners[j]] = [owners[j], owners[i]]; }
  const byKey = new Map(opts.map((o) => [optionKey(o), o]));
  const entries: TimeEntryDraft[] = minutes.map((m, i) => {
    const p = picks[owners[i]]; const time = `${hh}:${String(m).padStart(2, '0')}:00`; p.times.push(time);
    return { time, repeat_daily: false, enabled: true, date: slot.date, table_name: p.table, bet_items: byKey.get(p.chosen)!.map((b) => ({ ...b, numbers: [...b.numbers] })) };
  });
  return { ok: true, method_version: 'auto-list-v2-multi', seed, params: { ...params, tables }, generated_at: cutoff, cutoff, timezone: AUTO_LIST_TIMEZONE,
    date: slot.date, hour: slot.hour, start_utc: slot.startUtc, end_utc: slot.endUtc, entries, picks,
    rule: params.betType === 'auto' ? AUTO_RULE : params.selection === 'history' ? HISTORY_RULE : 'Seleção fixa escolhida pelo usuário.' };
}
