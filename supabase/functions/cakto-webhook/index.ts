import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { enqueueGerenciBonus, kickQueueProcessor } from '../_shared/gerenciBonus.ts';
import { sendResendEmail, isRealEmail, licenseActivatedEmail, abandonedCartEmail, normalizeLocale } from '../_shared/resendEmail.ts';
import { UPGRADE_PLANS, UPGRADE_TARGET, evaluateUpgradeEligibility, latestLicenseByPhone } from '../_shared/upgradeEligibility.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cakto-secret',
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const PLAN_BY_AMOUNT: Record<string, string> = { '97': 'mensal', '147': 'anual', '297': 'vitalicio', '47': 'mensal' };

const APPROVED = ['purchase_approved', 'purchase_approved_and_pending_shipment', 'subscription_renewed', 'paid'];
const REFUNDED = ['refund', 'refunded', 'chargeback', 'purchase_chargeback'];
const ABANDONED = ['checkout_abandonment', 'abandoned_cart', 'cart_abandonment'];
const CANCELED = ['purchase_refused', 'subscription_canceled', 'canceled'];

function digits(v?: string | null) {
  return (v || '').replace(/\D/g, '');
}

function normalizePhone(raw?: string | null) {
  let p = digits(raw);
  if (p.startsWith('55') && p.length > 11) p = p.slice(2);
  return p;
}

function pick(obj: any, ...paths: string[]) {
  for (const path of paths) {
    const val = path.split('.').reduce((acc: any, k) => (acc == null ? acc : acc[k]), obj);
    if (val !== undefined && val !== null && val !== '') return val;
  }
  return null;
}

/** Valores conhecidos (sem taxa). A Cakto envia o valor com taxa (ex.: 97,99). */
const PLAN_BY_ROUNDED_AMOUNT: Record<number, string> = {
  47: 'mensal',
  97: 'mensal',
  98: 'mensal',
  147: 'anual',
  148: 'anual',
  149: 'upgrade_anual',
  150: 'upgrade_anual',
  199: 'upgrade_mensal',
  200: 'upgrade_mensal',
  297: 'vitalicio',
  298: 'vitalicio',
};

function offerCandidates(data: any): string[] {
  const raw = [
    pick(data, 'offer.id'),
    pick(data, 'offer.code'),
    pick(data, 'offer.slug'),
    pick(data, 'offer_id'),
    pick(data, 'product.id'),
    pick(data, 'product.short_id'),
    pick(data, 'checkoutUrl', 'checkout_url', 'offer.checkoutUrl'),
  ];
  const out = new Set<string>();
  for (const v of raw) {
    const s = String(v ?? '').trim();
    if (!s) continue;
    out.add(s);
    // slug final de uma URL de checkout (ex.: .../68bjtxt)
    const slug = s.split('?')[0].split('/').filter(Boolean).pop();
    if (slug) out.add(slug);
  }
  return [...out];
}

/**
 * Resolve o plano do pagamento. Retorna plan = null quando não for possível
 * identificar com segurança — nesse caso o pedido vai para revisão manual,
 * nunca liberando vitalício por engano.
 */
async function resolvePlan(data: any, amount: number): Promise<{ plan: string | null; offerCode: string }> {
  const candidates = offerCandidates(data);
  const offerCode = candidates[0] ?? '';

  if (candidates.length) {
    const { data: products } = await supabase
      .from('cakto_products')
      .select('plan, offer_code, checkout_url')
      .eq('product', 'roleta');
    for (const prod of products ?? []) {
      const code = String((prod as any).offer_code ?? '').trim();
      const urlSlug = String((prod as any).checkout_url ?? '').split('?')[0].split('/').filter(Boolean).pop() ?? '';
      const matched = candidates.some((c) => {
        const cSlug = c.split('_')[0];
        return (
          (code && (c === code || cSlug === code)) ||
          (urlSlug && (c === urlSlug || cSlug === urlSlug))
        );
      });
      if (matched && (prod as any).plan) return { plan: String((prod as any).plan), offerCode };
    }
  }

  const name = String(pick(data, 'offer.name', 'product.name', 'productName') ?? '').toLowerCase();
  const isUpgrade = name.includes('upgrade') || name.includes('migra');
  if (isUpgrade && name.includes('anu') && !name.includes('vital')) return { plan: 'upgrade_mensal_anual', offerCode };
  if (isUpgrade && name.includes('anu')) return { plan: 'upgrade_anual', offerCode };
  if (isUpgrade) return { plan: 'upgrade_mensal', offerCode };
  if (name.includes('vital')) return { plan: 'vitalicio', offerCode };
  if (name.includes('anu')) return { plan: 'anual', offerCode };
  if (name.includes('mens')) return { plan: 'mensal', offerCode };

  const byAmount = PLAN_BY_ROUNDED_AMOUNT[Math.round(amount)] ?? null;
  return { plan: byAmount, offerCode };
}

/** Conta do comprador pelo e-mail virtual do telefone (todas as variações). */
async function findAuthUserId(phone: string) {
  const digitsOnly = (phone || '').replace(/\D/g, '');
  const variants = new Set<string>([digitsOnly, `55${digitsOnly}`]);
  if (digitsOnly.length === 11) {
    const semNono = `${digitsOnly.slice(0, 2)}${digitsOnly.slice(3)}`;
    variants.add(semNono);
    variants.add(`55${semNono}`);
  }
  const wanted = new Set([...variants].filter(Boolean).map((v) => `${v}@roleta.app`));
  if (!wanted.size) return null;

  // Paginação completa: o limite antigo (só a 1ª página) deixava compradores
  // recentes sem vínculo com a conta.
  for (let page = 1; page <= 30; page++) {
    try {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
      if (error) break;
      const users = data?.users ?? [];
      const found = users.find((u: any) => wanted.has((u.email || '').toLowerCase()));
      if (found?.id) return found.id;
      if (users.length < 200) break;
    } catch (_e) {
      break;
    }
  }

  return null;
}


function expiresFor(plan: string) {
  const now = new Date();
  if (plan === 'mensal') return new Date(now.getTime() + 30 * 86400000).toISOString();
  if (plan === 'anual') return new Date(now.getTime() + 365 * 86400000).toISOString();
  return null;
}

type PaidOrder = {
  id: string;
  plan: string;
  paid_at: string | null;
  created_at: string;
};

function entitlementFromOrder(order: PaidOrder) {
  const targetPlan = UPGRADE_TARGET[order.plan] ?? order.plan;
  if (!['mensal', 'anual', 'vitalicio'].includes(targetPlan)) return null;

  const activatedAt = order.paid_at ?? order.created_at;
  if (targetPlan === 'vitalicio') {
    return { plan: targetPlan, activatedAt, expiresAt: null, priority: 3 };
  }

  const durationDays = targetPlan === 'anual' ? 365 : 30;
  const expiresAt = new Date(new Date(activatedAt).getTime() + durationDays * 86400000).toISOString();
  if (new Date(expiresAt).getTime() <= Date.now()) return null;
  return { plan: targetPlan, activatedAt, expiresAt, priority: targetPlan === 'anual' ? 2 : 1 };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const rawBody = await req.text();
    let payload: any = {};
    try {
      payload = rawBody ? JSON.parse(rawBody) : {};
    } catch (_e) {
      return new Response(JSON.stringify({ error: 'invalid json' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const accepted = [Deno.env.get('CAKTO_WEBHOOK_SECRET'), Deno.env.get('CAKTO_WEBHOOK_TOKEN')].filter(
      (v): v is string => !!v,
    );
    if (accepted.length) {
      const url = new URL(req.url);
      const provided =
        req.headers.get('x-cakto-secret') ||
        url.searchParams.get('secret') ||
        payload?.secret ||
        payload?.data?.secret;
      if (!provided || !accepted.includes(String(provided))) {
        console.log('cakto-webhook rejected: secret mismatch', { hasProvided: !!provided });
        return new Response(JSON.stringify({ error: 'invalid secret' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const event = String(payload?.event || payload?.type || '').toLowerCase();
    const data = payload?.data ?? payload;

    const amount = Number(pick(data, 'amount', 'baseAmount', 'total', 'offer.price') ?? 0);
    const caktoId = String(pick(data, 'id', 'transaction_id', 'order_id') ?? '') || null;
    const phone = normalizePhone(
      String(pick(data, 'customer.phone', 'customer.cellphone', 'customerCellphone', 'customerPhone', 'phone') ?? ''),
    );
    const email = String(pick(data, 'customer.email', 'customerEmail', 'email') ?? '') || null;
    const name = String(pick(data, 'customer.name', 'customerName', 'name') ?? '') || null;
    const method = String(pick(data, 'paymentMethod', 'payment_method') ?? '') || null;
    const { plan: resolvedPlan, offerCode } = await resolvePlan(data, amount);
    const plan = resolvedPlan ?? 'desconhecido';

    // Rastro de toda notificação recebida — inclusive as não reconhecidas.
    console.log('cakto-webhook received', {
      event,
      caktoId,
      offerCode,
      amount,
      resolvedPlan,
      hasPhone: phone.length >= 10,
    });


    const isAbandon = ABANDONED.includes(event);
    let status: string = 'pending';
    if (APPROVED.includes(event)) status = 'paid';
    else if (REFUNDED.includes(event)) status = event.includes('chargeback') ? 'chargeback' : 'refunded';
    else if (isAbandon) status = 'abandoned';
    else if (CANCELED.includes(event)) status = 'canceled';
    else if (event.includes('waiting') || event.includes('pending')) status = 'pending';

    // Chave estável para não duplicar avisos de carrinho abandonado do mesmo cliente/oferta
    const dedupeKey = isAbandon
      ? `abandon:${offerCode || plan || 'x'}:${(email || '').toLowerCase() || phone || caktoId || crypto.randomUUID()}`
      : null;


    // find existing order
    let existingId: string | null = null;
    let existingStatus: string | null = null;
    if (caktoId) {
      const { data: found } = await supabase
        .from('cakto_orders')
        .select('id,status')
        .eq('cakto_id', caktoId)
        .maybeSingle();
      existingId = found?.id ?? null;
      existingStatus = found?.status ?? null;
    }
    if (!existingId && dedupeKey) {
      const { data: found } = await supabase
        .from('cakto_orders')
        .select('id,status')
        .eq('dedupe_key', dedupeKey)
        .maybeSingle();
      existingId = found?.id ?? null;
      existingStatus = found?.status ?? null;
    }

    // Nunca rebaixar um pedido já pago por eventos informativos posteriores
    // (ex.: subscription_created chega depois do purchase_approved)
    if (
      (status === 'pending' || status === 'abandoned') &&
      existingStatus &&
      existingStatus !== 'pending' &&
      existingStatus !== 'expired' &&
      existingStatus !== 'abandoned'
    ) {
      status = existingStatus;
    }


    // Duplicidade: novo PIX gerado depois de o cliente já ter pago o mesmo plano
    let duplicateNote: string | null = null;
    if (status === 'pending' && !existingId && phone.length >= 10) {
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { data: paidRecent } = await supabase
        .from('cakto_orders')
        .select('id')
        .eq('customer_phone', phone)
        .eq('plan', plan)
        .eq('status', 'paid')
        .gte('created_at', since)
        .limit(1)
        .maybeSingle();
      if (paidRecent?.id) {
        status = 'canceled';
        duplicateNote = 'Duplicado: cliente já possui pagamento aprovado';
      }
    }




    let licenseId: string | null = null;

    // Migração (upgrade) pagando só a diferença.
    // Destinos possíveis: vitalício (do mensal ou anual) e anual (do mensal).
    // A elegibilidade é revalidada aqui, nunca confiando no checkout.
    const upgradeFrom = UPGRADE_PLANS[plan] ?? null;
    let grantedPlan = plan;
    let upgradeNote: string | null = null;

    if (status === 'paid' && upgradeFrom) {
      const lic = phone.length >= 10 ? await latestLicenseByPhone(supabase, phone) : null;
      const check = evaluateUpgradeEligibility(lic);
      if (check.eligible && check.fromPlan === upgradeFrom) {
        grantedPlan = UPGRADE_TARGET[plan] ?? 'vitalicio';
      } else {
        status = 'pending_review';
        upgradeNote = `Upgrade sem elegibilidade comprovada (${check.reason || 'plano de origem diferente'}) — revisar manualmente`;
      }
    }

    // Oferta não reconhecida: nunca liberar plano por padrão.
    if (status === 'paid' && !resolvedPlan) {
      status = 'pending_review';
      upgradeNote = `Oferta não reconhecida (código ${offerCode || 'sem código'}, valor ${amount}) — revisar manualmente`;
    }


    let unlinkedNote: string | null = null;
    if (status === 'paid' && phone.length >= 10) {
      const authUserId = await findAuthUserId(phone);
      const phoneVariants = [phone, `55${phone}`];
      if (phone.length === 11) {
        const semNono = `${phone.slice(0, 2)}${phone.slice(3)}`;
        phoneVariants.push(semNono, `55${semNono}`);
      }
      const { data: existingLicRows } = await supabase
        .from('roleta_licenses')
        .select('id')
        .in('phone', phoneVariants)
        .order('created_at', { ascending: false })
        .limit(1);
      const existingLic = (existingLicRows ?? [])[0] ?? null;

      const licPayload: Record<string, unknown> = {
        phone,
        plan: grantedPlan,
        status: 'active',
        amount_paid: amount,
        activated_at: new Date().toISOString(),
        expires_at: expiresFor(grantedPlan),
      };
      if (authUserId) licPayload.auth_user_id = authUserId;
      else unlinkedNote = 'Licença liberada sem conta vinculada — conferir o telefone do comprador';

      if (existingLic?.id) {
        await supabase.from('roleta_licenses').update(licPayload).eq('id', existingLic.id);
        licenseId = existingLic.id;
      } else {
        const { data: created } = await supabase.from('roleta_licenses').insert(licPayload).select('id').single();
        licenseId = created?.id ?? null;
      }
    }



    if ((status === 'refunded' || status === 'chargeback' || status === 'canceled') && phone.length >= 10) {
      let remainingQuery = supabase
        .from('cakto_orders')
        .select('id, plan, paid_at, created_at')
        .eq('customer_phone', phone)
        .eq('product', 'roleta')
        .eq('status', 'paid');
      if (existingId) remainingQuery = remainingQuery.neq('id', existingId);

      const { data: paidOrders, error: paidOrdersError } = await remainingQuery;
      if (paidOrdersError) throw paidOrdersError;

      const remaining = ((paidOrders ?? []) as PaidOrder[])
        .map(entitlementFromOrder)
        .filter((item): item is NonNullable<ReturnType<typeof entitlementFromOrder>> => item !== null)
        .sort((a, b) => b.priority - a.priority || new Date(b.activatedAt).getTime() - new Date(a.activatedAt).getTime())[0];

      if (remaining) {
        await supabase
          .from('roleta_licenses')
          .update({
            plan: remaining.plan,
            status: 'active',
            activated_at: remaining.activatedAt,
            expires_at: remaining.expiresAt,
          })
          .eq('phone', phone);
      } else {
        await supabase
          .from('roleta_licenses')
          .update({ status: 'expired' })
          .eq('phone', phone)
          .eq('status', 'active');
      }
    }

    const orderRow: Record<string, unknown> = {
      cakto_id: caktoId,
      product: 'roleta',
      plan,
      offer_code: offerCode || null,
      customer_name: name,
      customer_email: email,
      customer_phone: phone || null,
      amount,
      payment_method: method,
      status,
      raw_payload: payload,
    };
    if (dedupeKey) orderRow.dedupe_key = dedupeKey;
    if (duplicateNote) orderRow.notes = duplicateNote;
    if (upgradeNote) orderRow.notes = upgradeNote;
    if (unlinkedNote) orderRow.notes = [orderRow.notes, unlinkedNote].filter(Boolean).join(' | ');

    if (licenseId) orderRow.license_id = licenseId;
    if (status === 'paid') orderRow.paid_at = new Date().toISOString();
    if (status === 'refunded' || status === 'chargeback') orderRow.refunded_at = new Date().toISOString();

    if (existingId) {
      await supabase.from('cakto_orders').update(orderRow).eq('id', existingId);
    } else {
      await supabase.from('cakto_orders').insert(orderRow);
    }

    // Bônus de 30 dias no Gerenci.App — apenas compra VITALÍCIA paga.
    // Nunca bloqueia nem desfaz a licença/pagamento do IA Roleta.
    if (status === 'paid' && grantedPlan === 'vitalicio') {
      try {
        await enqueueGerenciBonus(supabase, {
          email,
          name,
          phone: phone || null,
          sourceProvider: 'cakto',
          sourceOrderId: caktoId || `cakto:${(email || phone || crypto.randomUUID()).toLowerCase()}`,
          sourcePaymentId: caktoId,
          purchasedAt: new Date().toISOString(),
        });
        await kickQueueProcessor();
      } catch (bonusErr) {
        console.error('gerenci bonus (cakto) falhou', (bonusErr as Error)?.message);
      }
    }

    // E-mails transacionais (Resend) — nunca bloqueiam o webhook.
    try {
      if (status === 'paid' && licenseId && isRealEmail(email)) {
        const mail = licenseActivatedEmail(normalizeLocale('pt-BR'), grantedPlan, expiresFor(grantedPlan));
        await sendResendEmail({
          db: supabase,
          idemKey: `license:${licenseId}:activated`,
          template: 'license_activated',
          to: email!,
          subject: mail.subject,
          html: mail.html,
        });
      } else if (status === 'abandoned' && isRealEmail(email) && dedupeKey) {
        const mail = abandonedCartEmail(name);
        await sendResendEmail({
          db: supabase,
          idemKey: `abandoned:${dedupeKey}`,
          template: 'abandoned_cart',
          to: email!,
          subject: mail.subject,
          html: mail.html,
        });
      }
    } catch (mailErr) {
      console.error('email (cakto) falhou', (mailErr as Error)?.message);
    }

    // Expira PIX gerados e nunca pagos com mais de 3 dias (nunca toca em pagos)
    try {
      const cutoff = new Date(Date.now() - 3 * 86400000).toISOString();
      await supabase
        .from('cakto_orders')
        .update({ status: 'expired' })
        .eq('status', 'pending')
        .is('paid_at', null)
        .lt('created_at', cutoff);
    } catch (_e) {
      // sweep é best-effort
    }


    return new Response(JSON.stringify({ ok: true, status, plan, licensed: !!licenseId }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('cakto-webhook error', err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
