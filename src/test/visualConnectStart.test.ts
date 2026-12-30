// Run the actual edge handler with local doubles; no remote requests or accounts.
import { readFileSync } from 'node:fs';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { describe, expect, it, vi } from 'vitest';

const source = readFileSync('supabase/functions/iautobet-visual-connect/index.ts', 'utf8')
  .replace(/^import .*;\n/gm, '');
const code = transpileModule(source, { compilerOptions: { module: ModuleKind.None, target: ScriptTarget.ES2022 } }).outputText;
const email = 'test@example.com';
const userId = 'local-user';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function setup(options: { owner?: string; connected?: boolean; balance?: unknown; checkFails?: boolean; saveError?: string } = {}) {
  const filters: Record<string, string> = {};
  const upsert = vi.fn().mockResolvedValue({ error: options.saveError ? { code: options.saveError } : null });
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn((key: string, value: string) => { filters[key] = value; return query; }),
    maybeSingle: vi.fn(async () => ({ data: options.owner === filters.user_id && filters.house === '1win' && filters.username === email
      ? { username: email, connected: options.connected } : null })),
    upsert,
  };
  const fetchMock = vi.fn(async (url: string | URL) => {
    const path = String(url);
    if (path.includes('/check?')) {
      if (options.checkFails) throw new Error('offline');
      return json({ success: true, cached: true });
    }
    if (path.includes('/balance')) return json(options.balance ?? { ok: true, balance: 42.129, currency: 'BRL' });
    return json({ success: true, session_id: 'local-session', vnc_url: 'https://local.invalid/vnc', expires_in: 60 });
  });
  let handler: ((req: Request) => Promise<Response>) | undefined;
  new Function('Deno', 'corsHeaders', 'admin', 'requireUser', 'resolveBetServiceFor', 'BetServiceError', 'fetch', 'AbortSignal', code)(
    { env: { get: (key: string) => key.endsWith('URL') ? 'https://local.invalid' : 'local-key' }, serve: (fn: typeof handler) => { handler = fn; } },
    {}, () => ({ from: () => query }), async () => ({ id: userId }),
    async () => ({ balanceUrl: () => new URL('https://local.invalid/balance') }), Error, fetchMock,
    { timeout: () => new AbortController().signal },
  );
  return { filters, upsert, fetchMock, run: async (address = email) => {
    if (!handler) throw new Error('handler not registered');
    const response = await handler(new Request('https://local.invalid', { method: 'POST', body: JSON.stringify({ action: 'start', email: address }) }));
    return { status: response.status, body: await response.json() };
  } };
}

describe('visual start ownership and live balance', () => {
  for (const connected of [true, false]) {
    it(`reuses only the own previous link, connected=${connected}`, async () => {
      const s = setup({ owner: userId, connected });
      expect((await s.run()).body).toEqual({ connected: true, balance: 42.12, currency: 'BRL' });
      expect(s.filters).toEqual({ user_id: userId, house: '1win', username: email });
      expect(s.upsert).toHaveBeenCalledWith(expect.objectContaining({ user_id: userId, username: email, last_balance: 42.12 }), { onConflict: 'user_id' });
      expect(s.fetchMock).toHaveBeenCalledTimes(2);
    });
  }
  for (const owner of [undefined, 'another-user']) {
    it(`opens login without checking cache for owner=${owner}`, async () => {
      const s = setup({ owner });
      expect((await s.run()).body.pending).toBe(true);
      expect(s.fetchMock).toHaveBeenCalledTimes(1);
      expect(String(s.fetchMock.mock.calls[0]?.[0])).toContain('/start');
      expect(s.upsert).not.toHaveBeenCalled();
    });
  }
  it('falls back to visual login when cache check fails', async () => {
    const s = setup({ owner: userId, checkFails: true });
    expect((await s.run()).body.pending).toBe(true);
    expect(s.upsert).not.toHaveBeenCalled();
  });
  for (const balance of [{ ok: false, balance: 12 }, { ok: true, balance: -1 }, { ok: true, balance: 12, currency: 'USD' }]) {
    it(`does not connect with unconfirmed balance ${JSON.stringify(balance)}`, async () => {
      const s = setup({ owner: userId, balance });
      expect((await s.run()).body.pending).toBe(true);
      expect(s.upsert).not.toHaveBeenCalled();
    });
  }
  it('returns conflict instead of connecting when account is linked elsewhere', async () => {
    const s = setup({ owner: userId, saveError: '23505' });
    expect(await s.run()).toEqual({ status: 409, body: { error: 'account_linked_elsewhere' } });
  });
  it('rejects an invalid email before any service request', async () => {
    const s = setup();
    expect(await s.run('invalid')).toEqual({ status: 400, body: { error: 'invalid_email' } });
    expect(s.fetchMock).not.toHaveBeenCalled();
  });
});