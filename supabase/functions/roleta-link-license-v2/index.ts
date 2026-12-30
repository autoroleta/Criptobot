// Versão segura de roleta-link-license: exige sessão válida (JWT) e prova de posse
// do telefone (e-mail virtual {phone}@roleta.app ou e-mail da licença).
// A função legada continua ativa até o cutover.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function normalizePhone(raw: string): string {
  let p = (raw || '').replace(/\D/g, '');
  if (p.startsWith('55') && p.length > 11) p = p.slice(2);
  while (p.length > 11 && p.startsWith('0')) p = p.slice(1);
  if (p.length === 11 && p.startsWith('0')) p = p.slice(1);
  if (p.length === 10 && /^[6-9]/.test(p.slice(2, 3))) p = `${p.slice(0, 2)}9${p.slice(2)}`;
  return p.slice(0, 11);
}

function variants(raw: string): string[] {
  const n = normalizePhone(raw);
  if (!n) return [];
  const set = new Set([n, `55${n}`]);
  if (n.length === 11) {
    const w = `${n.slice(0, 2)}${n.slice(3)}`;
    set.add(w); set.add(`55${w}`);
  }
  return [...set];
}

const isSynthetic = (e: string) => e.endsWith('@roleta.app');

// E-mail real derivado SEMPRE do servidor: e-mail do JWT quando não for sintético,
// senão o e-mail do lead do próprio telefone provado pelo e-mail virtual.
async function resolveRealEmail(db: any, user: any, phone: string, virtualMatch: boolean) {
  const authEmail = (user.email || '').toLowerCase();
  if (authEmail && !isSynthetic(authEmail)) return authEmail;
  if (!virtualMatch) return null;
  const { data } = await db
    .from('roleta_signal_usage')
    .select('email')
    .in('phone', variants(phone))
    .not('email', 'is', null)
    .order('created_at', { ascending: false })
    .limit(2);
  const emails = [...new Set((data || []).map((r: any) => String(r.email).toLowerCase()).filter((e: string) => e && !isSynthetic(e)))];
  return emails.length === 1 ? emails[0] : null;
}

// Licenças ativas ligadas a esse e-mail (na licença ou no pedido pago)
async function findActiveLicensesByEmail(db: any, email: string) {
  const ids = new Set<string>();
  const { data: byLicense } = await db
    .from('roleta_licenses')
    .select('*')
    .ilike('email', email)
    .eq('status', 'active');
  const found: any[] = [];
  for (const l of byLicense || []) { if (!ids.has(l.id)) { ids.add(l.id); found.push(l); } }

  const { data: orders } = await db
    .from('cakto_orders')
    .select('license_id')
    .ilike('customer_email', email)
    .eq('status', 'paid')
    .not('license_id', 'is', null);
  const orderIds = [...new Set((orders || []).map((o: any) => o.license_id))].filter((id) => !ids.has(id));
  if (orderIds.length) {
    const { data: byOrder } = await db
      .from('roleta_licenses')
      .select('*')
      .in('id', orderIds)
      .eq('status', 'active');
    for (const l of byOrder || []) { if (!ids.has(l.id)) { ids.add(l.id); found.push(l); } }
  }
  return found.filter((l) => !l.expires_at || new Date(l.expires_at) > new Date());
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });

    const { data: userRes } = await db.auth.getUser(jwt);
    const user = userRes?.user;
    if (!user) return json({ error: 'unauthorized' }, 401);

    const body = await req.json().catch(() => ({}));
    const phone = normalizePhone(String(body.phone || ''));
    if (!phone) return json({ error: 'phone required' }, 400);

    // Prova de posse: telefone precisa bater com a identidade do próprio usuário
    const authEmail = (user.email || '').toLowerCase();
    const virtualMatch = variants(phone).some((v) => authEmail === `${v}@roleta.app`);

    const { data: licenses } = await db
      .from('roleta_licenses')
      .select('*')
      .in('phone', variants(phone))
      .order('created_at', { ascending: false });

    const emailMatch = !!authEmail && (licenses || []).some(
      (l: any) => (l.email || '').toLowerCase() === authEmail,
    );
    const alreadyLinked = (licenses || []).some((l: any) => l.auth_user_id === user.id);

    if (!virtualMatch && !emailMatch && !alreadyLinked) {
      // Sem prova de posse do telefone: ainda assim tentamos ligar pelo e-mail REAL
      // do próprio usuário autenticado (nunca e-mail vindo do body).
      const ownEmail = authEmail && !isSynthetic(authEmail) ? authEmail : null;
      if (ownEmail) {
        const candidates = await findActiveLicensesByEmail(db, ownEmail);
        const mine = candidates.filter((l: any) => !l.auth_user_id || l.auth_user_id === user.id);
        if (mine.length === 1) {
          const lic = mine[0];
          await db
            .from('roleta_licenses')
            .update({ auth_user_id: user.id, email: lic.email || ownEmail })
            .eq('id', lic.id)
            .is('auth_user_id', null);
          const notExpired = !lic.expires_at || new Date(lic.expires_at) > new Date();
          return json({ linked: true, licensed: lic.status === 'active' && notExpired, via: 'email' });
        }
      }
      // Resposta informativa (200) para não quebrar a tela do app.
      return json({ linked: false, licensed: false, reason: 'ownership_not_proven' });
    }

    if (!licenses || licenses.length === 0) {
      // Fallback seguro por e-mail REAL do próprio usuário (nunca e-mail do body).
      // Cobre o caso de pagamento feito com telefone diferente do cadastro.
      const realEmail = await resolveRealEmail(db, user, phone, virtualMatch);
      if (!realEmail) return json({ linked: false, licensed: false });

      const candidates = await findActiveLicensesByEmail(db, realEmail);
      if (candidates.length === 0) return json({ linked: false, licensed: false });
      if (candidates.length > 1) {
        return json({ linked: false, licensed: false, reason: 'ambiguous_email_match' });
      }

      const lic = candidates[0];
      if (lic.auth_user_id && lic.auth_user_id !== user.id) {
        return json({ linked: false, licensed: false, reason: 'license_owned_by_other_user' });
      }
      await db
        .from('roleta_licenses')
        .update({ auth_user_id: user.id, email: lic.email || realEmail })
        .eq('id', lic.id)
        .is('auth_user_id', null);

      const notExpired = !lic.expires_at || new Date(lic.expires_at) > new Date();
      return json({ linked: true, licensed: lic.status === 'active' && notExpired, via: 'email' });
    }

    let licensed = false;
    for (const license of licenses) {
      if (license.status === 'active') {
        const notExpired = !license.expires_at || new Date(license.expires_at) > new Date();
        if (notExpired) licensed = true;
      }
      if (!license.auth_user_id || license.auth_user_id === user.id) {
        await db.from('roleta_licenses').update({ auth_user_id: user.id }).eq('id', license.id);
      }
    }

    return json({ linked: true, licensed });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
