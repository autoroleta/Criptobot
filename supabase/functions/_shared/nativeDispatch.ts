// Bind ingestion-to-execution authorization to one signal without exposing the signing key.
export async function internalDispatchSignature(signalId: string, key: string): Promise<string> {
  const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode(key),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', secret, new TextEncoder().encode(`real:${signalId}`)));
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function verifyInternalDispatch(signalId: string, signature: string | null, key: string): Promise<boolean> {
  if (!signature || !/^[a-f0-9]{64}$/.test(signature) || !key) return false;
  const expected = await internalDispatchSignature(signalId, key);
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

// Preserve queue order per account, while allowing unrelated accounts to run together.
// The database's active-account index remains the authoritative concurrency guard.
export function selectParallelAccounts<T extends { user_id: string }>(pending: T[], limit = 20): T[] {
  const users = new Set<string>();
  return pending.filter(signal => {
    if (users.has(signal.user_id)) return false;
    users.add(signal.user_id);
    return true;
  }).slice(0, limit);
}
// Pre-arming only joins a table; it never authorizes a wager by itself.
export async function prearmSignature(userId: string, roleta: string, key: string): Promise<string> {
  return internalDispatchSignature(`prearm:${userId}:${roleta}`, key);
}

export async function verifyPrearm(userId: string, roleta: string, signature: string | null, key: string): Promise<boolean> {
  return verifyInternalDispatch(`prearm:${userId}:${roleta}`, signature, key);
}

type DispatchSignal = {
  signal_id: string; user_id: string; gateway_roulette: string | null;
  chip_value: number | string;
  legs: Array<{ kind: string; selection: string | number; chips: number; chip_value?: number }> | null;
  meta: Record<string, unknown> | null; created_at: string;
};
type ServiceClient = {
  from: (table: string) => any;
  functions: { invoke: (name: string, options: Record<string, unknown>) => Promise<{ data: any; error: any }> };
};

// The execution endpoint remains authoritative and atomically claims the signal,
// so ingest, settlement, and recovery may safely wake the same pending stage.
export async function dispatchNativeSignal(db: ServiceClient, signal: DispatchSignal, source: string): Promise<boolean> {
  if (!signal.gateway_roulette || !signal.meta?.trigger_result_id || !Array.isArray(signal.legs) ||
      signal.legs.some((leg) => leg.chip_value !== Number(signal.chip_value))) return true;
  const { data: account } = await db.from('iautobet_accounts')
    .select('username').eq('user_id', signal.user_id).maybeSingle();
  if (!account?.username) return true;
  const deno = (globalThis as typeof globalThis & { Deno?: { env: { get: (key: string) => string | undefined } } }).Deno;
  const secret = deno?.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!secret) throw new Error('service_credential_missing');
  const signature = await internalDispatchSignature(signal.signal_id, secret);
  console.log(JSON.stringify({ event: 'native_dispatch_started', signalId: signal.signal_id,
    source, signalAgeMs: Date.now() - Date.parse(signal.created_at) }));
  const { error, data } = await db.functions.invoke('execute-1win-bet', {
    headers: { 'x-autoroleta-dispatch': signature },
    body: { signalId: signal.signal_id, email: account.username.trim().toLowerCase(),
      roleta: signal.gateway_roulette, chipValue: Number(signal.chip_value), legs: signal.legs },
  });
  if (error) {
    const context = error.context;
    const body = context instanceof Response ? await context.json().catch(() => null) : null;
    if (!['account_busy', 'signal_not_dispatchable', 'signal_already_claimed'].includes(body?.error)) {
      console.error('native dispatch failed', { signalId: signal.signal_id,
        status: context instanceof Response ? context.status : null,
        code: body && typeof body === 'object' ? body.error : 'transport_unavailable' });
    }
    return ['signal_not_dispatchable', 'signal_already_claimed'].includes(body?.error);
  } else if (data?.error && !['account_busy', 'signal_not_dispatchable', 'signal_already_claimed'].includes(data.error)) {
    console.error('native dispatch declined', { signalId: signal.signal_id, code: data.error });
  }
  return !data?.error || ['signal_not_dispatchable', 'signal_already_claimed'].includes(data.error);
}
