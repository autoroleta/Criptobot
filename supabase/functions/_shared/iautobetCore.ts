// Autenticação e inventário de resultados compartilhados do AutoRoleta.
import { admin, json } from './iautobet.ts';

export { corsHeaders, json, admin } from './iautobet.ts';

export type Db = ReturnType<typeof admin>;

export async function requireUser(req: Request, db: Db) {
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!jwt || jwt === anonKey) return null;
  const { data, error } = await db.auth.getUser(jwt);
  if (error) {
    // supabase-js converts a revoked session (Auth HTTP 403/session_not_found)
    // into AuthSessionMissingError with status 400. It is an unauthenticated
    // request, not an outage of the auth service.
    if (error.name === 'AuthSessionMissingError' || error.code === 'session_not_found' || error.status === 401 || error.status === 403) return null;
    throw new Error('auth_validation_unavailable');
  }
  return data?.user ?? null;
}

/* ============ consulta autenticada ao inventário do catalogador ============ */

export class VpsUnavailable extends Error {
  constructor() {
    super('vps_not_configured');
  }
}

async function sign(body: string): Promise<string> {
  const secret = Deno.env.get('IAUTOBET_VPS_SECRET');
  if (!secret) throw new VpsUnavailable();
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)));
  return [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function vpsCall<T = Record<string, unknown>>(
  path: string,
  payload: Record<string, unknown>,
  timeoutMs = 20000,
): Promise<T> {
  const base = Deno.env.get('IAUTOBET_VPS_URL')?.trim();
  if (!base || !/^https?:\/\//i.test(base)) throw new VpsUnavailable();
  try { new URL(base); } catch { throw new VpsUnavailable(); }
  const body = JSON.stringify(payload);
  const signature = await sign(body);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-iaroleta-signature': signature },
      body,
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as any)?.error || `vps_http_${res.status}`);
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

export function vpsErrorResponse(err: unknown) {
  if (err instanceof VpsUnavailable) {
    return json({ error: 'vps_not_configured', message: 'O catálogo de resultados não está configurado.' }, 503);
  }
  return json({ error: (err as Error).message }, 500);
}
