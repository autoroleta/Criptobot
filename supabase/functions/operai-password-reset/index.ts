import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendResendEmail, passwordCodeEmail } from '../_shared/resendEmail.ts';

const hits = new Map<string, { n: number; reset: number }>();
function limited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) { hits.set(key, { n: 1, reset: now + windowMs }); return false; }
  cur.n += 1;
  return cur.n > max;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const EMAIL_RE = /^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,}$/;

async function findUserId(db: ReturnType<typeof createClient>, email: string): Promise<string | null> {
  const { data: profile } = await db.from('autoroleta_profiles').select('user_id').ilike('email', email).limit(1).maybeSingle();
  if (profile?.user_id) return profile.user_id as string;
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) return null;
    const found = data.users.find((u) => (u.email || '').toLowerCase() === email);
    if (found) return found.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : '';
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (!EMAIL_RE.test(email)) return json({ error: 'Informe um e-mail válido.' }, 400);
    if (limited(`ip:${ip}`, 20, 10 * 60_000)) return json({ error: 'Muitas tentativas. Aguarde alguns minutos.' }, 429);

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const key = `email:${email}`;

    if (body.action === 'request') {
      const generic = json({ success: true });
      if (limited(`req:${email}`, 3, 10 * 60_000)) return generic;
      const userId = await findUserId(db, email);
      if (!userId) return generic;
      const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      const { error } = await db.from('password_reset_codes').insert({
        phone: key, code, expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
      });
      if (error) { console.error('reset insert', error.message); return generic; }
      const mail = passwordCodeEmail(code);
      await sendResendEmail({ db, idemKey: `operai-reset:${email}:${code}`, template: 'password_reset_code', to: email, subject: mail.subject, html: mail.html });
      return generic;
    }

    if (body.action === 'confirm') {
      const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
      const password = typeof body.new_password === 'string' ? body.new_password : '';
      if (code.length !== 6) return json({ error: 'Digite o código de 6 dígitos.' }, 400);
      if (password.length < 6 || password.length > 128) return json({ error: 'A senha precisa ter de 6 a 128 caracteres.' }, 400);
      if (limited(`confirm:${email}`, 8, 10 * 60_000)) return json({ error: 'Muitas tentativas. Peça um novo código em alguns minutos.' }, 429);

      const { data: row } = await db.from('password_reset_codes').select('id')
        .eq('phone', key).eq('code', code).eq('used', false)
        .gte('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (!row) return json({ error: 'Código inválido ou expirado.' }, 400);

      const userId = await findUserId(db, email);
      if (!userId) return json({ error: 'Código inválido ou expirado.' }, 400);
      await db.from('password_reset_codes').update({ used: true }).eq('id', row.id);
      const { error } = await db.auth.admin.updateUserById(userId, { password });
      if (error) { console.error('reset update', error.message); return json({ error: 'Não foi possível trocar a senha. Tente novamente.' }, 500); }
      return json({ success: true });
    }

    return json({ error: 'Ação inválida.' }, 400);
  } catch (e) {
    console.error('operai-password-reset', e);
    return json({ error: 'Erro interno.' }, 500);
  }
});
