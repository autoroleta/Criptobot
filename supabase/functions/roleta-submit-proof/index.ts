// Recebe o comprovante do cliente (chat de vendas) com validação server-side.
// Grava no bucket privado roleta-proofs e cria a licença pendente.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const PLANS: Record<string, number> = { mensal: 97, anual: 147, vitalicio: 297 };

// rate limit simples por instância
const hits = new Map<string, { n: number; reset: number }>();
function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  cur.n += 1;
  return cur.n > max;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (rateLimited(`proof:${ip}`, 5, 10 * 60_000)) return json({ error: 'rate_limited' }, 429);

    const body = await req.json().catch(() => ({}));
    const phone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '').slice(0, 15) : '';
    const plan = typeof body.plan === 'string' ? body.plan : '';
    const mime = typeof body.mimeType === 'string' ? body.mimeType : '';
    const b64 = typeof body.fileBase64 === 'string' ? body.fileBase64 : '';

    if (phone.length < 10) return json({ error: 'invalid_phone' }, 400);
    if (!(plan in PLANS)) return json({ error: 'invalid_plan' }, 400);
    if (!(mime in ALLOWED)) return json({ error: 'invalid_file_type' }, 400);
    if (!b64) return json({ error: 'missing_file' }, 400);

    let bytes: Uint8Array;
    try {
      bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    } catch {
      return json({ error: 'invalid_file' }, 400);
    }
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) return json({ error: 'invalid_file_size' }, 400);

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });

    const path = `${Date.now()}_${phone}.${ALLOWED[mime]}`;
    const { error: upErr } = await db.storage.from('roleta-proofs').upload(path, bytes, { contentType: mime });
    if (upErr) return json({ error: 'upload_failed' }, 500);

    const { error: insErr } = await db.from('roleta_licenses').insert({
      phone,
      plan,
      status: 'pending',
      proof_image_url: `roleta-proofs/${path}`,
      amount_paid: PLANS[plan],
    });
    if (insErr) return json({ error: 'save_failed' }, 500);

    return json({ ok: true });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
