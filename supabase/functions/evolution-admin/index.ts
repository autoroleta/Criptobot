// Administração da conexão WhatsApp (Evolution API v2) — somente admin, somente server-side.
// Ações: status (leitura), connect (QR da instância existente), logout (encerra a sessão; nunca apaga a instância).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

function cfg() {
  const url = (Deno.env.get('EVOLUTION_API_URL') ?? '').replace(/\/+$/, '');
  const key = Deno.env.get('EVOLUTION_API_KEY') || Deno.env.get('VOLUTION_API_KEY') || '';
  const instance = Deno.env.get('EVOLUTION_INSTANCE_NAME') ?? '';
  return url && key && instance ? { url, key, instance } : null;
}

async function evo(c: NonNullable<ReturnType<typeof cfg>>, method: 'GET' | 'DELETE', path: string) {
  const res = await fetch(`${c.url}${path}`, { method, headers: { apikey: c.key }, signal: AbortSignal.timeout(12000) });
  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

const normState = (s: unknown): 'open' | 'close' | 'connecting' | 'unknown' =>
  s === 'open' || s === 'close' || s === 'connecting' ? s : 'unknown';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'Método não permitido.' }, 405);
  const dbUrl = Deno.env.get('SUPABASE_URL'); const dbKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!dbUrl || !dbKey) return json({ ok: false, error: 'Serviço indisponível.' }, 503);
  const db = createClient(dbUrl, dbKey, { auth: { persistSession: false } });
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) return json({ ok: false, error: 'unauthorized' }, 401);
  const { data: isAdmin } = await db.rpc('has_role', { _user_id: u.user.id, _role: 'admin' });
  if (!isAdmin) return json({ ok: false, error: 'forbidden' }, 403);

  const body = await req.json().catch(() => ({}));
  const action = body?.action;
  if (!['status', 'connect', 'logout'].includes(action)) return json({ ok: false, error: 'Ação inválida.' }, 400);
  const c = cfg();
  if (!c) return json({ ok: false, code: 'not_configured', error: 'A Evolution API não está configurada.' }, 503);
  const inst = encodeURIComponent(c.instance);

  try {
    if (action === 'status') {
      const st = await evo(c, 'GET', `/instance/connectionState/${inst}`);
      if (!st.ok) { console.error('evolution-admin status failed', st.status); return json({ ok: false, error: 'Não foi possível consultar a conexão.' }, 502); }
      const state = normState(st.body?.instance?.state ?? st.body?.state);
      let phone: string | null = null; let pushName: string | null = null;
      const fi = await evo(c, 'GET', `/instance/fetchInstances?instanceName=${inst}`).catch(() => null);
      const row = Array.isArray(fi?.body) ? fi!.body.find((r: any) => (r?.name ?? r?.instance?.instanceName) === c.instance) ?? fi!.body[0] : null;
      if (row) {
        const owner = String(row.ownerJid ?? row.instance?.owner ?? '');
        phone = owner ? owner.split('@')[0].split(':')[0].replace(/\D/g, '') || null : null;
        pushName = typeof (row.profileName ?? row.instance?.profileName) === 'string' ? (row.profileName ?? row.instance?.profileName) : null;
      }
      return json({ ok: true, state, connected: state === 'open', instanceName: c.instance, phone: state === 'open' ? phone : null, pushName: state === 'open' ? pushName : null, updatedAt: new Date().toISOString() });
    }

    if (action === 'connect') {
      const st = await evo(c, 'GET', `/instance/connectionState/${inst}`);
      const current = normState(st.body?.instance?.state ?? st.body?.state);
      if (current === 'open') return json({ ok: true, state: 'open' }); // nunca gera QR para sessão ativa
      const r = await evo(c, 'GET', `/instance/connect/${inst}`);
      if (!r.ok) { console.error('evolution-admin connect failed', r.status); return json({ ok: false, error: 'Não foi possível gerar o QR Code.' }, 502); }
      const b = r.body ?? {};
      const qr = b.qrcode ?? b;
      const base64 = typeof qr.base64 === 'string' ? qr.base64 : undefined;
      const code = typeof qr.code === 'string' ? qr.code : undefined;
      const pairingCode = typeof qr.pairingCode === 'string' ? qr.pairingCode : undefined;
      const count = typeof qr.count === 'number' ? qr.count : undefined;
      if (!base64 && !code) {
        const s2 = normState(b.instance?.state ?? b.state);
        return s2 === 'open' ? json({ ok: true, state: 'open' }) : json({ ok: false, error: 'Não foi possível gerar o QR Code.' }, 502);
      }
      return json({ ok: true, state: 'connecting', qrcode: { base64, code, count, pairingCode } });
    }

    // logout: encerra a sessão do aparelho. Não apaga instância, webhook nem dados.
    const r = await evo(c, 'DELETE', `/instance/logout/${inst}`);
    if (!r.ok) { console.error('evolution-admin logout failed', r.status); return json({ ok: false, error: 'Não foi possível desconectar o WhatsApp.' }, 502); }
    return json({ ok: true });
  } catch (e) {
    console.error('evolution-admin error', e instanceof Error ? e.name : 'unknown');
    return json({ ok: false, error: action === 'connect' ? 'Não foi possível gerar o QR Code.' : 'Não foi possível consultar a conexão.' }, 502);
  }
});
