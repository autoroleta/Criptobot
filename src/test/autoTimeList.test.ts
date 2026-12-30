import { describe, expect, it } from 'vitest';
import { cleanHistory, coverage, generateAutoList, nextFullHour, optionsFor, randomMinutes, rng, theoretical, AUTO_BET_TYPES, type HistoryRow } from '@/lib/autoTimeList';
import { normalizeTimeEntries } from '@/lib/operationSchedules';

const rows = (nums: number[], table = 'Mesa A', end = Date.parse('2026-10-08T15:00:00Z')): HistoryRow[] =>
  nums.map((n, i) => ({ id: `r${i}`, round_id: `g${i}`, numero: n, roleta: table, created_at: new Date(end - (i + 1) * 60_000).toISOString() }));

describe('auto time list', () => {
  it('next full hour in Brasília, exact hour and day rollover', () => {
    expect(nextFullHour(new Date('2026-10-08T15:30:00Z'))).toMatchObject({ date: '2026-10-08', hour: 13, startUtc: '2026-10-08T16:00:00.000Z' });
    expect(nextFullHour(new Date('2026-10-08T15:00:00Z'))).toMatchObject({ date: '2026-10-08', hour: 13 });
    expect(nextFullHour(new Date('2026-10-09T02:30:00Z'))).toMatchObject({ date: '2026-10-09', hour: 0, startUtc: '2026-10-09T03:00:00.000Z', endUtc: '2026-10-09T03:59:59.000Z' });
  });
  it('12–21 distinct sorted minutes', () => {
    for (let s = 1; s < 500; s++) {
      const m = randomMinutes(rng(s));
      expect(m.length).toBeGreaterThanOrEqual(12); expect(m.length).toBeLessThanOrEqual(21);
      expect(new Set(m).size).toBe(m.length); expect([...m].sort((a, b) => a - b)).toEqual(m);
      expect(m.every((x) => x >= 0 && x < 60)).toBe(true);
    }
  });
  it('valid selections per type and union coverage', () => {
    for (const t of AUTO_BET_TYPES) expect(optionsFor(t.id).length).toBeGreaterThan(0);
    expect(optionsFor('duas_duzias')).toHaveLength(3);
    const two = optionsFor('duas_duzias')[0];
    expect(coverage(two)).toHaveLength(24);
    expect(coverage([...two, two[0]])).toHaveLength(24);
  });
  it('zero counts as a miss and hit ≠ profit', () => {
    const red = theoretical(optionsFor('cor')[0]);
    expect(red.hit).toBeCloseTo(18 / 37); expect(red.covered).not.toContain(0);
    const two = theoretical(optionsFor('duas_duzias')[0]);
    expect(two.hit).toBeCloseTo(24 / 37); expect(two.profit).toBeCloseTo(24 / 37);
    const colorPlusOdd = theoretical([optionsFor('cor')[0][0], optionsFor('paridade')[1][0]]);
    expect(colorPlusOdd.hit).toBeGreaterThan(colorPlusOdd.profit);
  });
  it('history: dedupe, other tables, invalid numbers and post-cutoff rows excluded', () => {
    const base = rows([1, 2, 3]);
    const extra: HistoryRow[] = [{ ...base[0], id: 'dup' }, { id: 'x', round_id: 'x', numero: 5, roleta: 'Mesa B', created_at: base[0].created_at }, { id: 'y', round_id: 'y', numero: 37, roleta: 'Mesa A', created_at: base[0].created_at }, { id: 'z', round_id: 'z', numero: 4, roleta: 'Mesa A', created_at: '2026-10-08T15:00:01Z' }];
    const h = cleanHistory([...base, ...extra], 'Mesa A', '2026-10-08T15:00:00Z', 24);
    expect(h.numbers.sort()).toEqual([1, 2, 3]); expect(h.rejected).toBe(2);
  });
  it('insufficient data refuses analysis; random only on request with fixed selection', () => {
    const now = new Date('2026-10-08T15:00:00Z');
    expect(generateAutoList({ table: 'Mesa A', betType: 'cor', selection: 'history', periodHours: 24 }, 1, now, rows([1, 2]))).toMatchObject({ ok: false, reason: 'insufficient_data' });
    expect(generateAutoList({ table: 'Mesa A', betType: 'cor', selection: 'history', periodHours: 24, allowRandom: true }, 1, now, rows([1, 2])).ok).toBe(false);
    const r = generateAutoList({ table: 'Mesa A', betType: 'cor', selection: 'choice:vermelho', periodHours: 24, allowRandom: true }, 1, now, rows([1, 2]));
    expect(r.ok && r.basis).toBe('random_theoretical');
  });
  it('history rule picks highest observed frequency, reproducible by seed, never activates', () => {
    const now = new Date('2026-10-08T15:00:00Z');
    const hist = rows(Array.from({ length: 150 }, (_, i) => (i % 3 === 0 ? 1 : 2)));
    const p = { table: 'Mesa A', betType: 'cor' as const, selection: 'history', periodHours: 24 };
    const a = generateAutoList(p, 42, now, hist), b = generateAutoList(p, 42, now, hist);
    expect(a).toEqual(b);
    if (!a.ok) throw new Error('expected ok');
    expect(a.chosen).toBe('choice:preto');
    expect(a.entries.every((e) => e.date === '2026-10-08' && e.time.startsWith('13:') && e.repeat_daily === false)).toBe(true);
    expect(JSON.stringify(a)).not.toMatch(/auto_enabled|active/);
    expect(normalizeTimeEntries(a.entries)).toHaveLength(a.entries.length); // fits the manual list format
  });
});

describe('multi-table auto list', () => {
  const now = new Date('2026-10-08T15:00:00Z');
  const mk = (t: string, f: (i: number) => number) => rows(Array.from({ length: 300 }, (_, i) => f(i)), t, now.getTime());
  it('unique times across tables, balanced, reproducible, any region in auto', async () => {
    const { generateMultiTableList } = await import('@/lib/autoTimeList');
    const data = [...mk('A', (i) => (i % 3 === 0 ? 1 : i % 37)), ...mk('B', (i) => (i * 7) % 37)];
    const p = { tables: ['A', 'B'], betType: 'auto' as const, selection: 'history', periodHours: 24 };
    const r1 = generateMultiTableList(p, 42, now, data); const r2 = generateMultiTableList(p, 42, now, data);
    expect(r1).toEqual(r2);
    if (!r1.ok) throw new Error('expected ok');
    const times = r1.entries.map((e) => e.time);
    expect(new Set(times).size).toBe(times.length);
    expect(new Set(r1.entries.map((e) => e.table_name))).toEqual(new Set(['A', 'B']));
    const [a, b] = r1.picks.map((x) => x.times.length); expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
    expect(r1.picks[0].stats.length).toBe(optionsFor('auto').length);
  });
  it('refuses when any table lacks history', async () => {
    const { generateMultiTableList } = await import('@/lib/autoTimeList');
    const r = generateMultiTableList({ tables: ['A', 'C'], betType: 'auto', selection: 'history', periodHours: 24 }, 1, now, mk('A', (i) => i % 37));
    expect(r.ok).toBe(false);
  });
});
