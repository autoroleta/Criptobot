import { describe, it, expect } from 'vitest';
import { resolveBetService } from '../../supabase/functions/_shared/betService';
const env = (n: string) => ({ BETSVC_API_KEY: 'k', BETSVC_WS_URL: 'ws://187.77.240.224:7037', BETSVC_NEXT_WS_URL: 'ws://187.77.240.224:17037' } as Record<string, string>)[n];
const T = '98589cf1-9e39-4d2a-9239-78675bd8cf57';
describe('test routing', () => {
  it('test account in Teste → 17037', () => { const s = resolveBetService(T, { user_id: T, username: 'datacompy71@gmail.com' }, env, true); expect(s.port).toBe('17037'); expect(s.environment).toBe('test'); });
  it('test account in Produção → 7037', () => { expect(resolveBetService(T, { user_id: T, username: 'datacompy71@gmail.com' }, env, false).port).toBe('7037'); });
  it('other users never routed to test', () => { const u = 'x'; expect(resolveBetService(u, { user_id: u, username: 'a@b.com' }, env, true).port).toBe('7037'); });
  it('test account with another 1win login stays production', () => { expect(resolveBetService(T, { user_id: T, username: 'other@x.com' }, env, true).port).toBe('7037'); });
});
