import { describe, expect, it } from 'vitest';
import { brlToCents, newCommand } from '@/lib/baccaratApi';

describe('baccarat api', () => {
  it('converts reais to whole cents at the API boundary', () => {
    expect(brlToCents(1)).toBe(100);
    expect(brlToCents(0.1)).toBe(10);
    expect(brlToCents(19.99)).toBe(1999);
  });
  it('each new command gets its own request_id', () => {
    expect(newCommand('enabled', {}).request_id).not.toBe(newCommand('enabled', {}).request_id);
  });
});
