import { describe, expect, it } from 'vitest';
import { DEFAULT_ENTRY_CONDITION as D, MANUAL_MISSING_MESSAGE, buildManualGrid, entryChips, manualMaxCost, manualStageChip, mergeManualSteps, missingManualSteps, resolveStakeManagement } from '@/lib/entryConditions';

const fill = (g: ReturnType<typeof buildManualGrid>, v: (c: number, s: number) => number) => g.map((x) => ({ ...x, value: v(x.cycle, x.step) }));

describe('Progressão Manual', () => {
  it('1 ciclo / 0 gale', () => {
    const g = buildManualGrid(1, 0, []);
    expect(g).toEqual([{ cycle: 1, step: 0, type: 'base', value: null }]);
    expect(manualMaxCost(fill(g, () => 1), 1)).toBe(1);
  });
  it('1 ciclo / 2 gales', () => {
    const g = fill(buildManualGrid(1, 2, []), (_c, s) => [1, 0.5, 2][s]);
    expect(g.map((s) => s.type)).toEqual(['base', 'gale', 'gale']);
    expect(manualStageChip(g, 0, 1)).toBe(0.5);
    expect(manualMaxCost(g, 1)).toBe(3.5);
  });
  it('vários ciclos', () => {
    const g = fill(buildManualGrid(2, 2, []), (c, s) => (c === 1 ? [1, 0.5, 2] : [1.5, 3, 5])[s]);
    expect(manualStageChip(g, 1, 0)).toBe(1.5);
    expect(manualStageChip(g, 1, 2)).toBe(5);
    expect(manualMaxCost(g, 1)).toBe(13);
  });
  it('Race com fichas repetidas mantém quantidades', () => {
    const chips = entryChips([{ chips: 2 }, { chips: 2 }, { chips: 1 }]); // 0=2, 15=2, 19=1
    expect(chips).toBe(5);
    expect(manualMaxCost(fill(buildManualGrid(1, 0, []), () => 0.5), chips)).toBe(2.5);
  });
  it('aposta interna (split + corner) conta 1 ficha por item', () => {
    expect(entryChips([{}, { chips: null }])).toBe(2);
  });
  it('gestão individual e global', () => {
    const manual = { ...D, enabled: true, stake_management_mode: 'manual' as const };
    expect(resolveStakeManagement(null, manual, true)).toEqual({ source: 'strategy', mode: 'manual' });
    expect(resolveStakeManagement(manual, null, false)).toEqual({ source: 'global', mode: 'manual' });
    expect(resolveStakeManagement(manual, null, true)).toEqual({ source: 'strategy', mode: 'default' });
  });
  it('mudança de gales restaura valores', () => {
    const saved = fill(buildManualGrid(1, 2, []), (_c, s) => s + 1);
    const smaller = buildManualGrid(1, 1, saved);
    const merged = mergeManualSteps(saved, smaller);
    expect(buildManualGrid(1, 2, merged).map((s) => s.value)).toEqual([1, 2, 3]);
  });
  it('mudança de ciclos restaura valores', () => {
    const saved = fill(buildManualGrid(3, 0, []), (c) => c);
    expect(buildManualGrid(1, 0, saved).map((s) => s.value)).toEqual([1]);
    expect(buildManualGrid(3, 0, saved).map((s) => s.value)).toEqual([1, 2, 3]);
  });
  it('ausência de valor bloqueia, sem fallback', () => {
    const g = buildManualGrid(1, 1, [{ cycle: 1, step: 0, type: 'base', value: 1 }]);
    expect(missingManualSteps(g)).toHaveLength(1);
    expect(manualMaxCost(g, 1)).toBeNull();
    expect(manualStageChip(g, 0, 1)).toBeNull();
    expect(MANUAL_MISSING_MESSAGE).toMatch(/todas as etapas/);
  });
  it('custo total', () => {
    expect(manualMaxCost(fill(buildManualGrid(2, 1, []), () => 0.5), 10)).toBe(20);
  });
  it('cobre a série inicial e os 50 recomeços, sem perder a última etapa', () => {
    const cycleCount = 50;
    const grid = fill(buildManualGrid(cycleCount + 1, 50, []), () => 0.5);
    expect(grid).toHaveLength(2601);
    expect(missingManualSteps(grid)).toHaveLength(0);
    expect(manualStageChip(grid, 50, 50)).toBe(0.5);
    expect(manualMaxCost(grid, 5)).toBe(6502.5);
    const restored = buildManualGrid(51, 50, mergeManualSteps(grid, buildManualGrid(6, 50, grid)));
    expect(restored).toEqual(grid);
    expect(manualStageChip(grid.slice(0, -1), 50, 50)).toBeNull();
  });
});
