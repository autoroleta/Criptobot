import { describe, expect, it } from 'vitest';
import { BACCARAT_REAL_AVAILABLE, baccaratOrderKey, canTriggerEntry, isBaccaratEnabled } from '@/lib/baccarat';

describe('baccarat', () => {
  it('is on by default and can be hidden', () => {
    expect(isBaccaratEnabled({})).toBe(true);
    expect(isBaccaratEnabled({ VITE_BACCARAT_ENABLED: 'false' })).toBe(false);
  });
  it('real betting is not available', () => expect(BACCARAT_REAL_AVAILABLE).toBe(false));
  it('same result in different rounds gets different keys', () => {
    expect(baccaratOrderKey('t', 'r1', 'banker')).not.toBe(baccaratOrderKey('t', 'r2', 'banker'));
  });
  it('historical results never trigger entries', () => {
    expect(canTriggerEntry({ roundId: 'r1', winner: 'player', live: false }, new Set(), 'player')).toBe(false);
  });
  it('a round already ordered is not ordered again', () => {
    const done = new Set([baccaratOrderKey('pwnhicogrzeodk79', 'r1', 'player')]);
    expect(canTriggerEntry({ roundId: 'r1', winner: 'player', live: true }, done, 'player')).toBe(false);
    expect(canTriggerEntry({ roundId: 'r2', winner: 'player', live: true }, done, 'player')).toBe(true);
  });
});
