// Diagnóstico e correção automática de cadastro no suporte da Roleta.
// Age SOMENTE sobre o cadastro do próprio usuário autenticado.
// Correções permitidas: vincular licença à conta, padronizar telefone e
// disparar redefinição de senha. Nunca cria licença, nunca muda plano.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { normalizePhone, phoneVariants, isSyntheticEmail } from '../_shared/phone.ts';
import { sendResendEmail, passwordCodeEmail } from '../_shared/resendEmail.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type Finding =
  | 'ok'
  | 'license_unlinked'
  | 'phone_format'
  | 'duplicate_phone'
  | 'license_other_user'
  | 'license_expired_with_paid_order'
  | 'no_license'
  | 'no_phone';

type Fix = 'link_license' | 'normalize_phone' | 'reset_password';

const isActive = (l: any) =>
  l?.status === 'active' && (!l.expires_at || new Date(l.expires_at) > new Date());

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
    const user = userRes?.user;
    if (!user) return json({ error: 'unauthorized' }, 401);

    const body = await req.json().catch(() => ({}));
    const action: string = body?.action === 'fix' ? 'fix' : 'diagnose';
    const fix: Fix | null = ['link_license', 'normalize_phone', 'reset_password'].includes(body?.fix)
      ? body.fix
      : null;

    const authEmail = (user.email || '').toLowerCase();

    /* ---------- resolve o telefone do próprio usuário ---------- */
    let phone = '';
    if (isSyntheticEmail(authEmail)) phone = normalizePhone(authEmail.split('@')[0]);
    if (!phone) {
      const { data } = await db
        .from('roleta_licenses')
        .select('phone')
        .eq('auth_user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      phone = normalizePhone(data?.phone || '');
    }
    if (!phone && body?.phone) phone = normalizePhone(String(body.phone));

    const variants = phone ? phoneVariants(phone) : [];

    /* ---------- carrega o cadastro ---------- */
    const { data: byUser } = await db
      .from('roleta_licenses')
      .select('id, phone, email, plan, status, expires_at, auth_user_id')
      .eq('auth_user_id', user.id);

    const { data: byPhone } = variants.length
      ? await db
          .from('roleta_licenses')
          .select('id, phone, email, plan, status, expires_at, auth_user_id')
          .in('phone', variants)
      : { data: [] as any[] };

    const map = new Map<string, any>();
    for (const l of [...(byUser || []), ...(byPhone || [])]) map.set(l.id, l);
    const licenses = [...map.values()];

    // prova de posse: e-mail virtual do telefone OU e-mail real igual ao da licença OU já vinculada
    const virtualMatch = variants.some((v) => authEmail === `${v}@roleta.app`);
    const emailMatch =
      !!authEmail &&
      !isSyntheticEmail(authEmail) &&
      licenses.some((l) => (l.email || '').toLowerCase() === authEmail);
    const alreadyLinked = licenses.some((l) => l.auth_user_id === user.id);
    const owns = virtualMatch || emailMatch || alreadyLinked;

    const mine = licenses.filter((l) => owns && (!l.auth_user_id || l.auth_user_id === user.id));
    const activeMine = mine.filter(isActive);
    const linkedActive = activeMine.filter((l) => l.auth_user_id === user.id);

    /* ---------- correções ---------- */
    if (action === 'fix') {
      if (!fix) return json({ error: 'fix inválido' }, 400);
      if (fix !== 'reset_password' && !owns) return json({ applied: false, reason: 'ownership_not_proven' }, 403);

      if (fix === 'link_license') {
        const targets = mine.filter((l) => !l.auth_user_id);
        for (const l of targets) {
          await db.from('roleta_licenses').update({ auth_user_id: user.id }).eq('id', l.id).is('auth_user_id', null);
        }
        const licensed = activeMine.length > 0;
        return json({
          applied: targets.length > 0,
          fix,
          licensed,
          plan: activeMine[0]?.plan ?? null,
        });
      }

      if (fix === 'normalize_phone') {
        const targets = mine.filter((l) => normalizePhone(l.phone) !== (l.phone || ''));
        for (const l of targets) {
          await db
            .from('roleta_licenses')
            .update({ phone: normalizePhone(l.phone), auth_user_id: l.auth_user_id ?? user.id })
            .eq('id', l.id);
        }
        return json({ applied: targets.length > 0, fix, phone });
      }

      // reset_password: envia código para o e-mail real do próprio usuário
      const realEmail =
        (!isSyntheticEmail(authEmail) && authEmail) ||
        (mine.map((l) => (l.email || '').toLowerCase()).find((e) => e && !isSyntheticEmail(e)) ?? '');
      if (!realEmail) return json({ applied: false, fix, reason: 'sem_email' });

      const code = String(Math.floor(100000 + Math.random() * 900000));
      const { error: insErr } = await db.from('password_reset_codes').insert({
        phone: phone || normalizePhone(mine[0]?.phone || ''),
        code,
        expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
      });
      if (insErr) return json({ applied: false, fix, reason: 'falha_ao_gerar_codigo' });

      const mail = passwordCodeEmail(code);
      await sendResendEmail({
        db,
        idemKey: `reset:${realEmail}:${code}`,
        template: 'password_reset_code',
        to: realEmail,
        subject: mail.subject,
        html: mail.html,
      });
      const masked = realEmail.replace(/^(.).*(.@)/, '$1***$2');
      return json({ applied: true, fix, email: masked });
    }

    /* ---------- diagnóstico ---------- */
    const findings: Finding[] = [];
    const fixes: Fix[] = [];

    if (!phone) findings.push('no_phone');

    if (licenses.length > 0 && !owns) findings.push('license_other_user');

    if (mine.some((l) => !l.auth_user_id)) {
      findings.push('license_unlinked');
      fixes.push('link_license');
    }
    if (mine.some((l) => normalizePhone(l.phone) !== (l.phone || ''))) {
      findings.push('phone_format');
      fixes.push('normalize_phone');
    }
    if (mine.length > 1) findings.push('duplicate_phone');

    if (activeMine.length === 0) {
      let paidOrder = false;
      if (variants.length) {
        const { data: cakto } = await db
          .from('cakto_orders')
          .select('id, plan, paid_at')
          .eq('status', 'paid')
          .in('customer_phone', variants)
          .limit(1);
        paidOrder = (cakto || []).length > 0;
      }
      if (!paidOrder && authEmail && !isSyntheticEmail(authEmail)) {
        const { data: byMail } = await db
          .from('cakto_orders')
          .select('id')
          .eq('status', 'paid')
          .ilike('customer_email', authEmail)
          .limit(1);
        paidOrder = (byMail || []).length > 0;
      }
      findings.push(paidOrder ? 'license_expired_with_paid_order' : 'no_license');
    }

    if (findings.length === 0) findings.push('ok');

    return json({
      findings,
      fixes,
      phone_masked: phone ? `(${phone.slice(0, 2)}) 9****-${phone.slice(-4)}` : null,
      licensed: linkedActive.length > 0,
      plan: linkedActive[0]?.plan ?? activeMine[0]?.plan ?? null,
      // escalonar quando o caso não pode ser resolvido automaticamente
      escalate: findings.some((f) =>
        ['license_other_user', 'license_expired_with_paid_order'].includes(f),
      ),
    });
  } catch (err) {
    console.error('roleta-support-diagnose', err);
    return json({ error: (err as Error).message }, 500);
  }
});
