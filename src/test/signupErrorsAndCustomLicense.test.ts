import { describe, it, expect, vi } from 'vitest';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: vi.fn() } } }));
import { call, NETWORK_MESSAGE, SERVER_MESSAGE } from '@/lib/whatsappOtp';
import { customExpiryIso } from '@/components/admin/RoletaLicenseManager';

const http = (status: number, body: unknown) => new FunctionsHttpError(new Response(JSON.stringify(body), { status }));

describe('signup error messages', () => {
  it('network failure shows connection message', async () => {
    const r = await call({ action: 'send' }, async () => ({ data: null, error: new FunctionsFetchError('x') }));
    expect(r.message).toBe(NETWORK_MESSAGE);
  });
  it('server failure shows server message', async () => {
    const r = await call({ action: 'send' }, async () => ({ data: null, error: http(500, { error: 'unavailable' }) }));
    expect(r.message).toBe(SERVER_MESSAGE);
  });
  it('register retries once after a network failure', async () => {
    const inv = vi.fn().mockResolvedValueOnce({ data: null, error: new FunctionsFetchError('x') }).mockResolvedValueOnce({ data: { status: 'registered' }, error: null });
    const r = await call({ action: 'register' }, inv);
    expect(inv).toHaveBeenCalledTimes(2);
    expect(r.ok).toBe(true);
  });
  it('server errors are not retried', async () => {
    const inv = vi.fn().mockResolvedValue({ data: null, error: http(500, { error: 'unavailable' }) });
    await call({ action: 'register' }, inv);
    expect(inv).toHaveBeenCalledTimes(1);
  });
});

describe('custom license expiry', () => {
  it('expires at end of chosen day in Brasília', () => {
    expect(customExpiryIso('2027-01-15')).toBe('2027-01-16T02:59:59.000Z');
  });
});
