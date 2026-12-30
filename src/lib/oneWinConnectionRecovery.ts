// Recovers the view of a 1win link that is ALREADY connected to the signed-in
// OperAI user. It only calls the existing `status` and `balance` actions of
// iautobet-native-connect (both scoped server-side to the session user): no
// password, no email lookup, no new login, no bot or ownership change.
export type InvokeResult = { data: any; error: any };
export type Invoke = (body: { action: 'status' | 'balance' }) => Promise<InvokeResult>;

export type RecoveryResult =
  | { ok: true; status: Record<string, unknown> & { connected: true; balance: number; balanceConfirmedAt: string } }
  | { ok: false; reason: 'status_unavailable' | 'login_required' | 'balance_failed'; status?: Record<string, unknown> };

async function errorBody(res: InvokeResult) {
  const ctx = res.error?.context;
  if (typeof Response !== 'undefined' && ctx instanceof Response) return ctx.json().catch(() => null);
  return res.data ?? null;
}

export async function verifyExistingConnection(invoke: Invoke): Promise<RecoveryResult> {
  const status = await invoke({ action: 'status' });
  if (status.error || !status.data || status.data.error) return { ok: false, reason: 'status_unavailable' };
  const s = status.data;
  // No connected link, explicit disconnect (balance_confirmed_at cleared) or wrong house: normal login stays required.
  if (s.connected !== true || !s.balanceConfirmedAt || !s.email) return { ok: false, reason: 'login_required' };
  const live = await invoke({ action: 'balance' });
  if (live.error || !live.data || live.data.error) {
    const body = await errorBody(live);
    return body?.error === 'login_required' ? { ok: false, reason: 'login_required' } : { ok: false, reason: 'balance_failed', status: s };
  }
  const d = live.data;
  const at = typeof d.balanceConfirmedAt === 'string' ? Date.parse(d.balanceConfirmedAt) : NaN;
  if (d.connected !== true || typeof d.balance !== 'number' || !Number.isFinite(d.balance) || d.balance < 0 || !Number.isFinite(at) || (d.currency && d.currency !== 'BRL'))
    return { ok: false, reason: 'balance_failed', status: s };
  return { ok: true, status: { ...s, connected: true, balance: d.balance, balanceConfirmedAt: d.balanceConfirmedAt } };
}

export const RECOVERY_MESSAGES: Record<'status_unavailable' | 'login_required' | 'balance_failed', string> = {
  status_unavailable: 'Não foi possível verificar sua conexão agora. Tente novamente em instantes.',
  login_required: 'Não há conexão 1win ativa nesta conta OperAI. Entre com o login da 1win para conectar.',
  balance_failed: 'A conexão existe, mas a 1win não confirmou o saldo agora. O saldo exibido não é atual. Nenhuma aposta foi enviada.',
};

// Which timestamp may be labelled "saldo atual" after a recovery attempt: only a
// balance just confirmed live by 1win. Any failure invalidates the previous one.
export function liveAtAfter(result: RecoveryResult): string | null {
  return result.ok ? result.status.balanceConfirmedAt : null;
}

// UI status to show after a recovery attempt. login_required always yields a
// disconnected view (even from a null initial status) so the normal login form
// appears; transport failures keep the previous view (never treated as disconnect).
export function statusAfter<T extends Record<string, any>>(prev: T | null, result: RecoveryResult): (T & { connected: boolean }) | null {
  if (!('reason' in result)) return { ...(prev ?? {}), ...result.status } as any;
  if (result.reason === 'login_required') return { ...(prev ?? { email: null, balance: null, balanceConfirmedAt: null, authorized: false, released: false }), connected: false } as any;
  if (result.reason === 'balance_failed' && result.status) return result.status as any;
  return prev as any;
}
