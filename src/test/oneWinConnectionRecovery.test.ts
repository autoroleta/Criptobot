import { describe, expect, it, vi } from 'vitest';
import { verifyExistingConnection, type Invoke } from '@/lib/oneWinConnectionRecovery';

const connected = { connected: true, email: 'me@x.com', balance: 50, balanceConfirmedAt: '2026-11-20T10:00:00Z', authorized: true, released: true };
const mock = (status: any, balance?: any): Invoke & { mock: any } =>
  vi.fn(async ({ action }) => action === 'status' ? status : balance) as any;

describe('verificar conexão existente', () => {
  it('conta própria conectada + saldo confirmado ao vivo', async () => {
    const invoke = mock({ data: connected, error: null }, { data: { connected: true, balance: 72.3, currency: 'BRL', balanceConfirmedAt: '2026-11-26T13:00:00Z' }, error: null });
    const r = await verifyExistingConnection(invoke);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.status.balance).toBe(72.3); expect(r.status.balanceConfirmedAt).toBe('2026-11-26T13:00:00Z'); }
    // only the user-scoped actions, never email/password/user id
    expect(invoke.mock.calls.map((c: any) => c[0])).toEqual([{ action: 'status' }, { action: 'balance' }]);
  });
  it('falha de saldo não confirma saldo antigo', async () => {
    const r = await verifyExistingConnection(mock({ data: connected, error: null }, { data: null, error: { context: new Response(JSON.stringify({ error: 'balance_unavailable' }), { status: 502 }) } }));
    expect(r).toMatchObject({ ok: false, reason: 'balance_failed' });
  });
  it('resposta de saldo inválida é recusada', async () => {
    const r = await verifyExistingConnection(mock({ data: connected, error: null }, { data: { connected: true, balance: '72', balanceConfirmedAt: 'x' }, error: null }));
    expect(r).toMatchObject({ ok: false, reason: 'balance_failed' });
  });
  it('conta desconectada exige login e nem consulta saldo', async () => {
    const invoke = mock({ data: { ...connected, connected: false, balanceConfirmedAt: null }, error: null });
    expect(await verifyExistingConnection(invoke)).toMatchObject({ ok: false, reason: 'login_required' });
    expect(invoke.mock.calls).toHaveLength(1);
  });
  it('vínculo de outro usuário (servidor responde login_required) exige login', async () => {
    const r = await verifyExistingConnection(mock({ data: connected, error: null }, { data: null, error: { context: new Response(JSON.stringify({ error: 'login_required' }), { status: 409 }) } }));
    expect(r).toMatchObject({ ok: false, reason: 'login_required' });
  });
  it('status indisponível não oferece conexão', async () => {
    expect(await verifyExistingConnection(mock({ data: null, error: new Error('x') }))).toMatchObject({ ok: false, reason: 'status_unavailable' });
  });
});

import { liveAtAfter, statusAfter } from '@/lib/oneWinConnectionRecovery';
describe('estado visual após verificação', () => {
  const prev = { connected: true, email: 'me@x.com', balance: 50, balanceConfirmedAt: '2026-11-20T10:00:00Z' };
  it('qualquer falha invalida o saldo marcado como atual', () => {
    expect(liveAtAfter({ ok: false, reason: 'balance_failed' })).toBeNull();
    expect(liveAtAfter({ ok: false, reason: 'status_unavailable' })).toBeNull();
    expect(liveAtAfter({ ok: false, reason: 'login_required' })).toBeNull();
    expect(liveAtAfter({ ok: true, status: { ...prev, connected: true, balance: 1, balanceConfirmedAt: 'T' } })).toBe('T');
  });
  it('login_required com status inicial nulo libera o login normal', () => {
    expect(statusAfter(null, { ok: false, reason: 'login_required' })?.connected).toBe(false);
  });
  it('erro de transporte não vira desconexão', () => {
    expect(statusAfter(prev, { ok: false, reason: 'status_unavailable' })).toBe(prev);
    expect(statusAfter(null, { ok: false, reason: 'status_unavailable' })).toBeNull();
  });
});
