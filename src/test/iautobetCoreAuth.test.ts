import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requireUser } from '../../supabase/functions/_shared/iautobetCore';

const request = () => new Request('https://example.test', {
  headers: { Authorization: 'Bearer stale-session-token' },
});

const dbWithAuthError = (error: Record<string, unknown> | null) => ({
  auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error }) },
}) as any;

describe('requireUser', () => {
  beforeEach(() => {
    vi.stubGlobal('Deno', { env: { get: () => undefined } });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('trata uma sessão revogada como acesso não autenticado', async () => {
    const db = dbWithAuthError({ name: 'AuthSessionMissingError', status: 400 });

    await expect(requireUser(request(), db)).resolves.toBeNull();
  });

  it('mantém indisponibilidade do serviço como erro temporário', async () => {
    const db = dbWithAuthError({ name: 'AuthRetryableFetchError', status: 503 });

    await expect(requireUser(request(), db)).rejects.toThrow('auth_validation_unavailable');
  });
});
