import { describe, expect, it } from 'vitest';
import { DEFAULT_ENTRY_CONDITION as D, canEnter, resolveEntryCondition, resolveStakeManagement, validateEntryCondition } from '@/lib/entryConditions';

const g = { ...D, enabled: true, after_green: true };
const s = { ...D, enabled: true, after_red: true };

describe('resolveEntryCondition', () => {
  it('individual > global', () => expect(resolveEntryCondition(g, s).source).toBe('strategy'));
  it('falls back to global', () => expect(resolveEntryCondition(g, null).source).toBe('global'));
  it('disabled individual falls back to global', () => expect(resolveEntryCondition(g, { ...s, enabled: false }).source).toBe('global'));
  it('nothing active keeps current behavior', () => {
    const r = resolveEntryCondition(D, D);
    expect(r.source).toBe('current');
    expect(canEnter(r.config, { lastResult: null, consecutiveGreens: 0, consecutiveLosses: 0, accuracy: null })).toBe(true);
  });
});

describe('resolveStakeManagement', () => {
  it('individual manual wins', () => expect(resolveStakeManagement({ ...D, enabled: true, stake_management_mode: 'masaniello' }, { ...D, enabled: true, stake_management_mode: 'manual' }, true)).toEqual({ source: 'strategy', mode: 'manual' }));
  it('own management beats global masaniello', () => expect(resolveStakeManagement({ ...D, enabled: true, stake_management_mode: 'masaniello' }, null, true)).toEqual({ source: 'strategy', mode: 'default' }));
  it('global masaniello', () => expect(resolveStakeManagement({ ...D, enabled: true, stake_management_mode: 'masaniello' }, null, false)).toEqual({ source: 'global', mode: 'masaniello' }));
  it('default', () => expect(resolveStakeManagement(null, null, false)).toEqual({ source: 'current', mode: 'default' }));
});

describe('validate & canEnter', () => {
  it('rejects contradictions', () => {
    expect(validateEntryCondition({ ...D, after_green: true, after_red: true }).length).toBeGreaterThan(0);
    expect(validateEntryCondition({ ...D, accuracy_filter_enabled: true, accuracy_threshold: 120 }).length).toBeGreaterThan(0);
    expect(validateEntryCondition(g)).toEqual([]);
  });
  it('accuracy filter', () => {
    const c = { ...D, enabled: true, accuracy_filter_enabled: true, accuracy_threshold: 70 };
    const ctx = { lastResult: null, consecutiveGreens: 0, consecutiveLosses: 0 };
    expect(canEnter(c, { ...ctx, accuracy: 75 })).toBe(true);
    expect(canEnter(c, { ...ctx, accuracy: 60 })).toBe(false);
    expect(canEnter(c, { ...ctx, accuracy: 70 })).toBe(true);
    const d = { ...c, accuracy_action: 'deactivate' as const, accuracy_operator: 'below' as const, accuracy_threshold: 45 };
    expect(canEnter(d, { ...ctx, accuracy: 40 })).toBe(false);
    expect(canEnter(d, { ...ctx, accuracy: 50 })).toBe(true);
  });
  it('consecutive losses', () => {
    const c = { ...D, enabled: true, after_x_losses_enabled: true, after_x_losses: 3 };
    expect(canEnter(c, { lastResult: 'red', consecutiveGreens: 0, consecutiveLosses: 2, accuracy: null })).toBe(false);
    expect(canEnter(c, { lastResult: 'red', consecutiveGreens: 0, consecutiveLosses: 3, accuracy: null })).toBe(true);
  });
});

import { evaluateEntryConditions } from '@/lib/entryConditions';
const at = (i: number) => `2026-10-08T10:00:${String(i).padStart(2, '0')}Z`;
const seq = (...r: ('green' | 'loss')[]) => r.map((result, i) => ({ result, at: at(i) }));
const on = (o: Partial<typeof D>) => ({ ...D, enabled: true, ...o });

describe('evaluateEntryConditions', () => {
  it('depois de Green', () => {
    expect(evaluateEntryConditions(null, on({ after_green: true }), { outcomes: seq('loss', 'green') }).allowed).toBe(true);
    expect(evaluateEntryConditions(null, on({ after_green: true }), { outcomes: seq('green', 'loss') }).reason).toBe('Aguardando Green anterior');
  });
  it('depois de Red', () => {
    expect(evaluateEntryConditions(null, on({ after_red: true }), { outcomes: seq('green', 'loss') }).allowed).toBe(true);
    expect(evaluateEntryConditions(null, on({ after_red: true }), { outcomes: seq('green') }).allowed).toBe(false);
  });
  it('3 Greens consecutivos', () => {
    const c = on({ after_x_greens_enabled: true, after_x_greens: 3 });
    expect(evaluateEntryConditions(null, c, { outcomes: seq('loss', 'green', 'green') }).reason).toBe('Aguardando 2/3 Greens');
    expect(evaluateEntryConditions(null, c, { outcomes: seq('green', 'green', 'green') }).allowed).toBe(true);
  });
  it('3 Losses consecutivos', () => {
    const c = on({ after_x_losses_enabled: true, after_x_losses: 3 });
    expect(evaluateEntryConditions(null, c, { outcomes: seq('loss', 'loss') }).allowed).toBe(false);
    expect(evaluateEntryConditions(null, c, { outcomes: seq('green', 'loss', 'loss', 'loss') }).allowed).toBe(true);
  });
  it('condição consumida', () => {
    const c = on({ after_x_greens_enabled: true, after_x_greens: 3 });
    const outcomes = seq('green', 'green', 'green');
    expect(evaluateEntryConditions(null, c, { outcomes }).consumes).toBe(true);
    expect(evaluateEntryConditions(null, c, { outcomes, consumedThrough: at(2) }).reason).toBe('Aguardando 0/3 Greens');
  });
  it('não bloqueia Gale nem ciclo em andamento', () => {
    expect(evaluateEntryConditions(null, on({ after_green: true }), { outcomes: seq('loss'), inOperation: true }).allowed).toBe(true);
  });
  it('filtro acima (>=) e abaixo (<=), ativar e desativar', () => {
    const o = seq('green', 'green', 'green', 'loss'); // 75%
    expect(evaluateEntryConditions(null, on({ accuracy_filter_enabled: true, accuracy_threshold: 75 }), { outcomes: o }).allowed).toBe(true);
    expect(evaluateEntryConditions(null, on({ accuracy_filter_enabled: true, accuracy_threshold: 76 }), { outcomes: o }).allowed).toBe(false);
    expect(evaluateEntryConditions(null, on({ accuracy_filter_enabled: true, accuracy_operator: 'below', accuracy_threshold: 75 }), { outcomes: o }).allowed).toBe(true);
    expect(evaluateEntryConditions(null, on({ accuracy_filter_enabled: true, accuracy_action: 'deactivate', accuracy_threshold: 70 }), { outcomes: o }).allowed).toBe(false);
    expect(evaluateEntryConditions(null, on({ accuracy_filter_enabled: true, accuracy_action: 'deactivate', accuracy_operator: 'below', accuracy_threshold: 40 }), { outcomes: o }).allowed).toBe(true);
  });
  it('individual sobrescreve global; sem individual herda global; nada mantém o atual', () => {
    const outcomes = seq('loss');
    expect(evaluateEntryConditions(on({ after_green: true }), on({ after_red: true }), { outcomes })).toMatchObject({ allowed: true, source: 'strategy' });
    expect(evaluateEntryConditions(on({ after_green: true }), null, { outcomes })).toMatchObject({ allowed: false, source: 'global' });
    expect(evaluateEntryConditions(null, null, { outcomes })).toMatchObject({ allowed: true, source: 'default' });
  });
});
