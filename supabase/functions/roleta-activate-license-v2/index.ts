// Ativação de licença pelo admin (segura: exige caller autenticado com role admin).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { enqueueGerenciBonus, kickQueueProcessor } from '../_shared/gerenciBonus.ts';
import { sendResendEmail, licenseActivatedEmail } from '../_shared/resendEmail.ts';

const isReal = (e?: string | null): e is string =>
  !!e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && !e.toLowerCase().endsWith('@roleta.app');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });

    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: userRes } = await db.auth.getUser(jwt);
    const caller = userRes?.user;
    if (!caller) return json({ error: 'unauthorized' }, 401);

    const { data: isAdmin } = await db.rpc('has_role', { _user_id: caller.id, _role: 'admin' });
    if (!isAdmin) return json({ error: 'forbidden' }, 403);

    const body = await req.json().catch(() => ({}));
    const licenseId = typeof body.license_id === 'string' ? body.license_id : '';
    const rawPassword = typeof body.password === 'string' ? body.password.trim() : '';
    if (!/^[0-9a-f-]{36}$/i.test(licenseId)) return json({ error: 'license_id required' }, 400);
    if (rawPassword && rawPassword.length < 6) return json({ error: 'A senha precisa ter pelo menos 6 caracteres' }, 400);
    const password = rawPassword || null;

    const { data: license } = await db.from('roleta_licenses').select('*').eq('id', licenseId).maybeSingle();
    if (!license) return json({ error: 'Licença não encontrada' }, 404);

    const syntheticEmail = `${license.phone}@roleta.app`;
    const candidateEmails = [license.email, syntheticEmail]
      .filter((e): e is string => typeof e === 'string' && e.includes('@'))
      .map((e) => e.toLowerCase());

    const now = new Date().toISOString();
    // Data personalizada (opcional): se o admin enviar expires_at futura, ela vale
    // para QUALQUER plano — permite "escolher a data no calendário + o tipo de licença".
    let customExpires: string | null = null;
    const rawExp = typeof body.expires_at === 'string' ? body.expires_at.trim() : '';
    if (rawExp) {
      const t = Date.parse(rawExp);
      if (Number.isNaN(t)) return json({ error: 'Data de expiração inválida' }, 400);
      if (t <= Date.now()) return json({ error: 'A data de expiração precisa ser futura' }, 400);
      customExpires = new Date(t).toISOString();
    } else if (license.plan === 'personalizado') {
      return json({ error: 'Informe a data de expiração da licença personalizada' }, 400);
    }
    // Sem data personalizada: a validade vem de operai_plans.billing_days — a MESMA
    // tabela que define as funções liberadas por licença (null = vitalício, sem expirar).
    let expiresAt: string | null = customExpires;
    if (!expiresAt && license.plan !== 'personalizado') {
      const { data: planRow } = await db
        .from('operai_plans')
        .select('billing_days')
        .eq('slug', license.plan)
        .maybeSingle();
      const fallbackDays: Record<string, number> = { mensal: 30, semestral: 180, anual: 365 };
      const days = planRow?.billing_days ?? fallbackDays[license.plan] ?? null;
      expiresAt = days ? new Date(Date.now() + days * 86400000).toISOString() : null;
    }

    let userId: string | null = null;

    // 1) auth_user_id já vinculado a esta licença
    if (license.auth_user_id) {
      const { data: existing } = await db.auth.admin.getUserById(license.auth_user_id);
      if (existing?.user) userId = existing.user.id;
    }

    // 2) outra licença do mesmo telefone já vinculada
    if (!userId) {
      const { data: sibling } = await db
        .from('roleta_licenses')
        .select('auth_user_id')
        .eq('phone', license.phone)
        .not('auth_user_id', 'is', null)
        .limit(1)
        .maybeSingle();
      if (sibling?.auth_user_id) userId = sibling.auth_user_id;
    }

    // 3) busca paginada por e-mail (real ou sintético) — evita duplicar conta
    if (!userId) {
      for (let page = 1; page <= 20 && !userId; page++) {
        const { data: list, error: listErr } = await db.auth.admin.listUsers({ page, perPage: 200 });
        if (listErr) break;
        const users = list?.users || [];
        const found = users.find((u: any) => candidateEmails.includes((u.email || '').toLowerCase()));
        if (found) userId = found.id;
        if (users.length < 200) break;
      }
    }

    if (userId) {
      // conta existente: só troca a senha se o admin informou uma nova
      if (password) {
        const { error: updErr } = await db.auth.admin.updateUserById(userId, { password });
        if (updErr) return json({ error: `Não foi possível atualizar a senha: ${updErr.message}` }, 400);
      }
    } else {
      const { data: created, error: createErr } = await db.auth.admin.createUser({
        email: syntheticEmail,
        password: password || (crypto.randomUUID() + crypto.randomUUID()),
        email_confirm: true,
      });
      if (createErr || !created?.user) {
        return json({ error: `Não foi possível criar a conta: ${createErr?.message || 'erro desconhecido'}` }, 400);
      }
      userId = created.user.id;
    }

    const { error: licErr } = await db.from('roleta_licenses').update({
      status: 'active',
      auth_user_id: userId,
      activated_at: license.activated_at || now,
      expires_at: expiresAt,
      registered_at: license.registered_at || now,
    }).eq('id', licenseId);
    if (licErr) return json({ error: `Falha ao ativar licença: ${licErr.message}` }, 400);

    // E-mail de contato real (para avisos): licença → Cakto pago → uso.
    let contactEmail: string | null = isReal(license.email) ? String(license.email).toLowerCase() : null;

    // Bônus de 30 dias no Gerenci.App também na ativação MANUAL de vitalício.
    // Idempotente por license_id; nunca bloqueia a ativação.
    let bonusEnqueued = false;
    if (license.plan === 'vitalicio') {
      try {
        let bonusEmail: string | null = contactEmail;
        let bonusName: string | null = null;

        // Fallback 1: venda paga mais recente com o mesmo telefone
        if (!bonusEmail && license.phone) {
          const { data: order } = await db
            .from('cakto_orders')
            .select('customer_email, customer_name')
            .eq('customer_phone', license.phone)
            .eq('status', 'paid')
            .order('created_at', { ascending: false })
            .limit(5);
          const hit = (order || []).find((o: any) => isReal(o.customer_email));
          if (hit) { bonusEmail = String(hit.customer_email).toLowerCase(); bonusName = hit.customer_name || null; }
        }

        // Fallback 2: registros de uso com o mesmo telefone
        if (!bonusEmail && license.phone) {
          const { data: usage } = await db
            .from('roleta_signal_usage')
            .select('email, name')
            .eq('phone', license.phone)
            .order('created_at', { ascending: false })
            .limit(10);
          const hit = (usage || []).find((u: any) => isReal(u.email));
          if (hit) { bonusEmail = String(hit.email).toLowerCase(); bonusName = bonusName || hit.name || null; }
        }

        // Guarda o e-mail real na licença para os próximos avisos
        if (bonusEmail && !isReal(license.email)) {
          await db.from('roleta_licenses').update({ email: bonusEmail }).eq('id', licenseId);
        }
        contactEmail = contactEmail || bonusEmail;

        await enqueueGerenciBonus(db, {
          email: bonusEmail,
          name: bonusName,
          phone: license.phone || null,
          sourceProvider: 'manual',
          sourceOrderId: `manual:${licenseId}`,
          sourcePaymentId: null,
          purchasedAt: now,
        });
        await kickQueueProcessor();
        bonusEnqueued = true;
      } catch (bonusErr) {
        console.error('gerenci bonus (manual) falhou', (bonusErr as Error)?.message);
      }
    }

    // E-mail de confirmação de licença ativada — idempotente por license_id,
    // nunca bloqueia a ativação.
    let emailSent = false;
    if (contactEmail) {
      try {
        const mail = licenseActivatedEmail('pt-BR', license.plan, expiresAt);
        emailSent = await sendResendEmail({
          db,
          idemKey: `license:${licenseId}:activated`,
          template: 'license_activated',
          to: contactEmail,
          subject: mail.subject,
          html: mail.html,
        });
      } catch (mailErr) {
        console.error('email licença (manual) falhou', (mailErr as Error)?.message);
      }
    }

    return json({ success: true, user_id: userId, password_changed: !!password, bonus_enqueued: bonusEnqueued, email_sent: emailSent });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
