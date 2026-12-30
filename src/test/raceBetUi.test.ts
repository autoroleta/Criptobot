import { describe, expect, it } from 'vitest';
import { buildRaceSelection, raceLabel, raceNeighbors } from '@/lib/raceBetUi';

describe('race neighbours (UI only)', () => {
  it('26 + 0', () => expect(raceNeighbors(26, 0)).toEqual([26]));
  it('26 + 1', () => expect(raceNeighbors(26, 1)).toEqual([3, 26, 0]));
  it('26 + 2', () => expect(raceNeighbors(26, 2)).toEqual([35, 3, 26, 0, 32]));
  it('0 + 2 wraps', () => expect(raceNeighbors(0, 2)).toEqual([3, 26, 0, 32, 15]));
  it('32 + 3 wraps', () => expect(raceNeighbors(32, 3)).toEqual([3, 26, 0, 32, 15, 19, 4]));
  it('label', () => expect(raceLabel(buildRaceSelection('neighbors', 26, 2))).toBe('Race 26 + 2 vizinhos'));
  it('sector', () => expect(buildRaceSelection('sector', 5, 0).sector).toBe('tiers'));
});

import { raceStats as _rs, toggleRaceSelection as _tg, RACE_MAX_K as _MAX, raceNeighbors as _rn, buildRaceSelection as _b } from '@/lib/raceBetUi';
describe('race multi-selection', () => {
  it('9 neighbours = 19 numbers', () => { expect(_MAX).toBe(9); expect(_rn(26, 9)).toHaveLength(19); });
  it('keeps three selections each with its own k', () => {
    let l = _tg([], _b('neighbors', 26, 2)); l = _tg(l, _b('neighbors', 17, 4)); l = _tg(l, _b('neighbors', 5, 1));
    expect(l.map((s) => s.k)).toEqual([2, 4, 1]);
    expect(l[0].numbers).toEqual([35, 3, 26, 0, 32]);
  });
  it('same centre and k toggles off; different k is a new selection', () => {
    let l = _tg([], _b('neighbors', 26, 2)); l = _tg(l, _b('neighbors', 26, 5)); expect(l).toHaveLength(2);
    l = _tg(l, _b('neighbors', 26, 2)); expect(l.map((s) => s.k)).toEqual([5]);
  });
  it('counts unique numbers across overlaps', () => {
    const l = _tg(_tg([], _b('neighbors', 26, 2)), _b('neighbors', 0, 2));
    expect(_rs(l)).toEqual({ selections: 2, positions: 10, unique: 6 });
  });
});
