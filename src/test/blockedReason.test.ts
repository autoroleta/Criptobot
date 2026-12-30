import { describe, expect, it } from 'vitest';
import { blockedReason } from '@/lib/blockedReason';

describe('blockedReason', () => {
  it('identifies blocks caused by the Masaniello plan', () => {
    expect(blockedReason([{ kind: 'blocked', meta: { reason: 'masaniello_blocked' } }])).toBe('management-plan');
  });
  it('identifies unconfirmed 1win results', () => {
    expect(blockedReason([{ kind: 'blocked', meta: { reason: 'result_unconfirmed' } }])).toBe('result-unconfirmed');
  });
});
