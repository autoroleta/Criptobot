import { describe, expect, it } from 'vitest';
import { normalizeTimeEntries, parseBrasiliaDateTime, scheduleConflicts, withinTolerance } from '@/lib/operationSchedules';

describe('operation schedules', () => {
  it('accepts only the 7-second window after the exact time', () => {
    const due = new Date('2026-10-07T14:30:00Z');
    expect(withinTolerance(due, new Date('2026-10-07T14:30:00Z'))).toBe(true);
    expect(withinTolerance(due, new Date('2026-10-07T14:30:07Z'))).toBe(true);
    expect(withinTolerance(due, new Date('2026-10-07T14:30:08Z'))).toBe(false);
    expect(withinTolerance(due, new Date('2026-10-07T14:29:59Z'))).toBe(false);
  });
  it('parses Brasília date-time', () => {
    expect(parseBrasiliaDateTime('07/10/2026 14:30:00')).toBe('2026-10-07T17:30:00.000Z');
    expect(parseBrasiliaDateTime('31/02/2026 10:00:00')).toBeNull();
    expect(parseBrasiliaDateTime('7/10/2026 14:30')).toBeNull();
  });
  it('dedupes and validates time entries', () => {
    expect(normalizeTimeEntries([{ time: '14:30:00', repeat_daily: true }, { time: '14:30:00', repeat_daily: false }, { time: '25:00:00', repeat_daily: false }, { time: '09:00:00', repeat_daily: false }]).map((e) => e.time)).toEqual(['09:00:00', '14:30:00']);
  });
  it('flags two "ligar" in a row and global x individual at the same moment', () => {
    const existing = [{ scope: 'global' as const, strategy_id: null, action: 'on' as const, run_at: '2026-10-08T10:00:00Z' }];
    expect(scheduleConflicts(existing, { scope: 'global', strategy_id: null, action: 'on', run_at: '2026-10-08T12:00:00Z' })).toEqual(['sequence_before']);
    expect(scheduleConflicts(existing, { scope: 'global', strategy_id: null, action: 'off', run_at: '2026-10-08T12:00:00Z' })).toEqual([]);
    expect(scheduleConflicts(existing, { scope: 'strategy', strategy_id: 'x', action: 'off', run_at: '2026-10-08T10:00:05Z' })).toEqual(['priority']);
  });
});
