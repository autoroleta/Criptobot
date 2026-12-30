import { corsHeaders, json, admin, requireUser } from '../_shared/iautobetCore.ts';

// Authenticated proxy to the OperAI Baccarat VPS (Demo only).
// Signs only three fixed operations with the verified session user; never arbitrary paths.
const ACTIONS = new Set(['config', 'wallet', 'strategy', 'delete_strategy', 'enabled', 'preview', 'plan']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');

function hasRealMode(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (k === 'mode' && x === 'real') return true;
    if (hasRealMode(x)) return true;
  }
  return false;
}

async function signedCall(userId: string, path: string, payload?: unknown) {
  const secret = Deno.env.get('BACCARAT_API_SECRET');
  const base = Deno.env.get('BACCARAT_API_URL');
  if (!secret || !base) return null;
  const method = payload === undefined ? 'GET' : 'POST';
  const body = payload === undefined ? '' : JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomUUID();
  const digest = hex(await crypto.subtle.digest('SHA-256', enc.encode(body)));
  const canonical = [method, path, timestamp, nonce, userId, digest].join('\n');
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = hex(await crypto.subtle.sign('HMAC', key, enc.encode(canonical)));
  return fetch(base.replace(/\/$/, '') + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Operai-User': userId, 'X-Operai-Timestamp': timestamp, 'X-Operai-Nonce': nonce, 'X-Operai-Signature': signature },
    ...(method === 'POST' ? { body } : {}),
    signal: AbortSignal.timeout(15_000),
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const user = await requireUser(req, admin()).catch(() => null);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const input = await req.json().catch(() => ({})) as { op?: unknown; limit?: unknown; command?: Record<string, unknown> };

  let path: string; let payload: unknown;
  if (input.op === 'state') path = '/v1/state';
  else if (input.op === 'analytics_latest') path = '/v1/analytics/latest';
  else if (input.op === 'analytics_status') path = '/v1/analytics/status';
  else if (input.op === 'patterns_active') path = '/v1/patterns/active';
  else if (input.op === 'patterns_refresh') { path = '/v1/patterns/refresh'; payload = {}; }
  else if (input.op === 'rounds') {
    const n = Number(input.limit ?? 20);
    if (!Number.isInteger(n) || n < 1 || n > 500) return json({ error: 'invalid_limit' }, 400);
    path = `/v1/rounds?limit=${n}`;
  } else if (input.op === 'command') {
    const c = input.command;
    if (!c || typeof c !== 'object' || typeof c.request_id !== 'string' || !UUID.test(c.request_id)) return json({ error: 'invalid_request_id' }, 400);
    if (typeof c.action !== 'string' || !ACTIONS.has(c.action)) return json({ error: 'invalid_action' }, 400);
    if (c.data !== undefined && (typeof c.data !== 'object' || c.data === null)) return json({ error: 'invalid_data' }, 400);
    if (hasRealMode(c.data)) return json({ error: 'real_unavailable' }, 400);
    path = '/v1/commands';
    payload = { request_id: c.request_id, action: c.action, data: c.data ?? {} };
  } else return json({ error: 'invalid_op' }, 400);

  try {
    const res = await signedCall(user.id, path, payload);
    if (!res) return json({ error: 'service_not_configured' }, 503);
    const text = await res.text();
    let body: unknown; try { body = JSON.parse(text); } catch { body = { error: 'invalid_upstream_response' }; }
    if (String(input.op).startsWith('analytics')) console.log('analytics_shape', input.op, res.status, text.slice(0, 1500));
    return json(body, res.status);
  } catch {
    return json({ error: 'baccarat_unavailable' }, 503);
  }
});
