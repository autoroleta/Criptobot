import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { enqueueGerenciBonus, kickQueueProcessor } from "../_shared/gerenciBonus.ts";
import { sendResendEmail, licenseActivatedEmail, normalizeLocale } from "../_shared/resendEmail.ts";

/**
 * Webhook Stripe (internacional). Não altera o fluxo Cakto.
 * Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
 *          STRIPE_PRICE_MONTHLY / STRIPE_PRICE_ANNUAL / STRIPE_PRICE_LIFETIME
 */

type PlanKey = "mensal" | "anual" | "vitalicio";

const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
);

function planFromPrice(priceId?: string | null): PlanKey | null {
  if (!priceId) return null;
  if (priceId === Deno.env.get("STRIPE_PRICE_MONTHLY")) return "mensal";
  if (priceId === Deno.env.get("STRIPE_PRICE_ANNUAL")) return "anual";
  if (priceId === Deno.env.get("STRIPE_PRICE_LIFETIME")) return "vitalicio";
  return null;
}

function planFromMetadata(md?: Record<string, string> | null): PlanKey | null {
  const p = md?.plan;
  return p === "mensal" || p === "anual" || p === "vitalicio" ? p : null;
}

function expiresFor(plan: PlanKey, periodEnd?: number | null): string | null {
  if (plan === "vitalicio") return null;
  if (periodEnd) return new Date(periodEnd * 1000).toISOString();
  const d = new Date();
  d.setDate(d.getDate() + (plan === "anual" ? 365 : 30));
  return d.toISOString();
}

const isRealEmail = (email?: string | null) =>
  !!email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && !email.endsWith("@roleta.app");

/** Encontra o dono da compra: auth_user_id > email real > telefone. */
async function resolveLicenseTarget(order: {
  auth_user_id?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
}) {
  if (order.auth_user_id) {
    const { data } = await admin
      .from("roleta_licenses")
      .select("id, phone")
      .eq("auth_user_id", order.auth_user_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) return { licenseId: data.id as string, authUserId: order.auth_user_id };
    return { licenseId: null, authUserId: order.auth_user_id };
  }
  if (isRealEmail(order.customer_email)) {
    const { data } = await admin
      .from("roleta_licenses")
      .select("id, auth_user_id")
      .eq("email", order.customer_email)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) return { licenseId: data.id as string, authUserId: data.auth_user_id as string | null };
  }
  if (order.customer_phone && order.customer_phone.length >= 10) {
    const { data } = await admin
      .from("roleta_licenses")
      .select("id, auth_user_id")
      .eq("phone", order.customer_phone)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) return { licenseId: data.id as string, authUserId: data.auth_user_id as string | null };
  }
  return { licenseId: null, authUserId: null };
}

async function activateLicense(params: {
  plan: PlanKey;
  amount: number | null;
  periodEnd?: number | null;
  /** Identificador único da compra, usado como placeholder de telefone. */
  reference?: string | null;
  order: {
    auth_user_id?: string | null;
    customer_email?: string | null;
    customer_phone?: string | null;
  };
}) {
  const { licenseId, authUserId } = await resolveLicenseTarget(params.order);
  const payload: Record<string, unknown> = {
    plan: params.plan,
    status: "active",
    amount_paid: params.amount,
    activated_at: new Date().toISOString(),
    expires_at: expiresFor(params.plan, params.periodEnd),
  };
  if (authUserId) payload.auth_user_id = authUserId;
  if (isRealEmail(params.order.customer_email)) payload.email = params.order.customer_email;

  if (licenseId) {
    const { error } = await admin.from("roleta_licenses").update(payload).eq("id", licenseId);
    if (error) console.error("license update failed", licenseId, error.message);
    return licenseId;
  }
  // Sem correspondência confiável (auth id / e-mail / telefone já cadastrado),
  // NÃO criamos licença: a compra fica registrada em stripe_orders para
  // vinculação manual no admin, evitando liberar acesso à pessoa errada.
  const phone = params.order.customer_phone || "";
  const authId = params.order.auth_user_id;
  const realEmail = isRealEmail(params.order.customer_email);
  // Sem telefone, o e-mail real da compra ainda identifica o comprador: a licença
  // é criada com esse e-mail e só é liberada para quem entrar com ele.
  if (!authId && phone.length < 10 && !realEmail) return null;

  // Evita duplicar quando já existe licença com o mesmo e-mail real da compra.
  if (!phone && realEmail) {
    const { data: byEmail } = await admin
      .from("roleta_licenses")
      .select("id")
      .ilike("email", params.order.customer_email!)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (byEmail?.id) {
      const { error } = await admin.from("roleta_licenses").update(payload).eq("id", byEmail.id);
      if (error) console.error("license update (email) failed", byEmail.id, error.message);
      return byEmail.id as string;
    }
  }

  // `phone` é UNIQUE: sem telefone real, usa um placeholder único por compra.
  const ref = (params.reference || crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g, "").slice(-12);
  const phoneValue = phone || `sem-telefone-${ref}`;
  const { data, error } = await admin
    .from("roleta_licenses")
    .insert({ ...payload, phone: phoneValue })
    .select("id")
    .single();
  if (error) console.error("license insert failed", phoneValue, error.message);
  return (data?.id as string) ?? null;
}

async function expireLicense(licenseId: string | null) {
  if (!licenseId) return;
  await admin
    .from("roleta_licenses")
    .update({ status: "expired", expires_at: new Date().toISOString() })
    .eq("id", licenseId);
}

async function getOrderBySubscription(subscriptionId: string) {
  const { data } = await admin
    .from("stripe_orders")
    .select("*")
    .eq("subscription_id", subscriptionId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

Deno.serve(async (req) => {
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!stripeKey || !webhookSecret) {
    return new Response("stripe not configured", { status: 503 });
  }
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("missing signature", { status: 400 });

  const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
  const raw = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, signature, webhookSecret);
  } catch (err) {
    console.error("invalid signature", (err as Error)?.message);
    return new Response("invalid signature", { status: 400 });
  }

  // Idempotência retry-safe: processing → completed | failed.
  const STALE_MS = 10 * 60_000;
  const { error: dupError } = await admin.from("stripe_events").insert({
    id: event.id,
    type: event.type,
    status: "processing",
    attempts: 1,
    updated_at: new Date().toISOString(),
    payload: event as unknown as Record<string, unknown>,
  });
  if (dupError) {
    if (dupError.code !== "23505") {
      // falha real de gravação: pede retry ao Stripe em vez de perder o evento
      console.error("stripe_events insert failed", dupError.message);
      return new Response(JSON.stringify({ error: "event_store_failed" }), { status: 500 });
    }
    const { data: existing } = await admin
      .from("stripe_events")
      .select("status, attempts, updated_at, processed_at")
      .eq("id", event.id)
      .maybeSingle();
    const status = (existing?.status as string) ?? "completed";
    const stampedAt = existing?.updated_at ?? existing?.processed_at ?? null;
    const stale = stampedAt ? Date.now() - new Date(stampedAt).getTime() > STALE_MS : true;

    if (status === "completed") {
      return new Response(JSON.stringify({ received: true, duplicated: true }), { status: 200 });
    }
    if (status === "processing" && !stale) {
      // outra entrega do mesmo evento está em andamento agora
      return new Response(JSON.stringify({ received: true, in_progress: true }), { status: 200 });
    }
    // 'failed' ou 'processing' travado: reclama o evento sem corrida
    const { data: claimed } = await admin
      .from("stripe_events")
      .update({
        status: "processing",
        attempts: (Number(existing?.attempts) || 1) + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", event.id)
      .eq("status", status)
      .select("id")
      .maybeSingle();
    if (!claimed) {
      return new Response(JSON.stringify({ received: true, duplicated: true }), { status: 200 });
    }
  }


  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        const md = (s.metadata || {}) as Record<string, string>;
        let plan = planFromMetadata(md);
        if (!plan) {
          const items = await stripe.checkout.sessions.listLineItems(s.id, { limit: 1 });
          plan = planFromPrice(items.data[0]?.price?.id);
        }
        if (!plan) break;

        const paid = s.payment_status === "paid" || s.status === "complete";
        const order = {
          auth_user_id: md.auth_user_id || s.client_reference_id || null,
          customer_email: s.customer_details?.email || md.customer_email || null,
          customer_phone: md.customer_phone || null,
        };
        const amount = s.amount_total ? s.amount_total / 100 : null;

        let periodEnd: number | null = null;
        if (s.subscription) {
          const sub = await stripe.subscriptions.retrieve(String(s.subscription));
          periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end ?? null;
        }

        const licenseId = paid
          ? await activateLicense({ plan, amount, periodEnd, order, reference: s.id })
          : null;

        await admin.from("stripe_orders").upsert(
          {
            session_id: s.id,
            payment_intent_id: s.payment_intent ? String(s.payment_intent) : null,
            subscription_id: s.subscription ? String(s.subscription) : null,
            customer_id: s.customer ? String(s.customer) : null,
            plan,
            status: paid ? "paid" : "pending",
            amount,
            currency: s.currency,
            customer_email: order.customer_email,
            customer_phone: order.customer_phone,
            auth_user_id: order.auth_user_id,
            license_id: licenseId,
            market: md.market || null,
            locale: md.locale || null,
            source: md.source || null,
            metadata: md,
            current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
            paid_at: paid ? new Date().toISOString() : null,
            raw_payload: s as unknown as Record<string, unknown>,
          },
          { onConflict: "session_id" },
        );

        // Bônus de 30 dias no Gerenci.App — só vitalício pago (pagamento único).
        // Falha aqui nunca desfaz nem bloqueia a licença/pagamento.
        if (paid && plan === "vitalicio") {
          try {
            await enqueueGerenciBonus(admin, {
              email: order.customer_email,
              name: s.customer_details?.name || md.customer_name || null,
              phone: order.customer_phone || s.customer_details?.phone || null,
              sourceProvider: "stripe",
              sourceOrderId: s.id,
              sourcePaymentId: s.payment_intent ? String(s.payment_intent) : null,
              purchasedAt: new Date().toISOString(),
            });
            await kickQueueProcessor();
          } catch (bonusErr) {
            console.error("gerenci bonus (stripe) falhou", (bonusErr as Error)?.message);
          }
        }

        // E-mail de confirmação de licença (Resend) — idempotente por license_id,
        // nunca bloqueia o webhook. Renovações (invoice.paid) não reenviam.
        if (paid && licenseId && isRealEmail(order.customer_email)) {
          try {
            const mail = licenseActivatedEmail(
              normalizeLocale(md.locale),
              plan,
              expiresFor(plan, periodEnd),
            );
            await sendResendEmail({
              db: admin,
              idemKey: `license:${licenseId}:activated`,
              template: "license_activated",
              to: order.customer_email!,
              subject: mail.subject,
              html: mail.html,
            });
          } catch (mailErr) {
            console.error("email licença (stripe) falhou", (mailErr as Error)?.message);
          }
        }
        break;
      }

      case "invoice.paid": {
        const inv = event.data.object as Stripe.Invoice;
        const subId = (inv as unknown as { subscription?: string }).subscription;
        if (!subId) break;
        const order = await getOrderBySubscription(String(subId));
        if (!order) break;
        const sub = await stripe.subscriptions.retrieve(String(subId));
        const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end ?? null;
        const plan =
          planFromMetadata(sub.metadata as Record<string, string>) ??
          planFromPrice(sub.items.data[0]?.price?.id) ??
          (order.plan as PlanKey);
        const licenseId = await activateLicense({
          plan,
          amount: inv.amount_paid ? inv.amount_paid / 100 : null,
          periodEnd,
          order,
          reference: String(subId),
        });
        await admin
          .from("stripe_orders")
          .update({
            status: "paid",
            invoice_id: inv.id,
            license_id: licenseId ?? order.license_id,
            paid_at: new Date().toISOString(),
            current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
          })
          .eq("id", order.id);
        break;
      }

      case "invoice.payment_failed": {
        const inv = event.data.object as Stripe.Invoice;
        const subId = (inv as unknown as { subscription?: string }).subscription;
        if (!subId) break;
        const order = await getOrderBySubscription(String(subId));
        if (order) {
          await admin
            .from("stripe_orders")
            .update({
              status: "payment_failed",
              invoice_id: inv.id,
              raw_payload: inv as unknown as Record<string, unknown>,
            })
            .eq("id", order.id);
        }
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const order = await getOrderBySubscription(sub.id);
        if (!order) break;
        const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end ?? null;
        await admin
          .from("stripe_orders")
          .update({
            status: sub.status,
            current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
          })
          .eq("id", order.id);
        if ((sub.status === "canceled" || sub.status === "unpaid") && periodEnd && periodEnd * 1000 < Date.now()) {
          await expireLicense(order.license_id);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const order = await getOrderBySubscription(sub.id);
        if (!order) break;
        const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end ?? null;
        await admin.from("stripe_orders").update({ status: "canceled" }).eq("id", order.id);
        // mantém acesso até o fim do período pago
        if (!periodEnd || periodEnd * 1000 <= Date.now()) {
          await expireLicense(order.license_id);
        }
        break;
      }

      case "charge.refunded":
      case "charge.dispute.created":
      case "charge.dispute.closed": {
        const obj = event.data.object as { payment_intent?: string | null; status?: string };
        const disputeWon = event.type === "charge.dispute.closed" && obj.status === "won";
        const pi = obj.payment_intent ? String(obj.payment_intent) : null;
        if (!pi) break;
        const { data: order } = await admin
          .from("stripe_orders")
          .select("*")
          .eq("payment_intent_id", pi)
          .maybeSingle();
        if (!order) break;
        await admin
          .from("stripe_orders")
          .update({
            status:
              event.type === "charge.refunded"
                ? "refunded"
                : disputeWon
                  ? "paid"
                  : "disputed",
            refunded_at: disputeWon ? null : new Date().toISOString(),
          })
          .eq("id", order.id);
        // Disputa vencida pelo lojista mantém o acesso ativo.
        if (!disputeWon) await expireLicense(order.license_id);
        break;
      }

      default:
        break;
    }
  } catch (err) {
    const message = (err as Error)?.message ?? "unknown";
    console.error("stripe-webhook handler error", event.type, message);
    await admin
      .from("stripe_events")
      .update({ status: "failed", last_error: message.slice(0, 500), updated_at: new Date().toISOString() })
      .eq("id", event.id);
    // 500 => Stripe reentrega e o evento pode ser reprocessado com segurança
    return new Response(JSON.stringify({ received: false, error: true }), { status: 500 });
  }

  await admin
    .from("stripe_events")
    .update({ status: "completed", updated_at: new Date().toISOString(), processed_at: new Date().toISOString() })
    .eq("id", event.id);

  return new Response(JSON.stringify({ received: true }), { status: 200 });
});

