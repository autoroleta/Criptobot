import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

/**
 * Cria uma Stripe Checkout Session para os planos internacionais do IA ROLETA.
 *
 * Secrets necessários (Project Settings -> Secrets):
 *  - STRIPE_SECRET_KEY
 *  - STRIPE_PRICE_MONTHLY
 *  - STRIPE_PRICE_ANNUAL
 *  - STRIPE_PRICE_LIFETIME
 *
 * O fluxo brasileiro (Cakto) NÃO passa por aqui.
 */

const PLANS = {
  mensal: { env: "STRIPE_PRICE_MONTHLY", mode: "subscription" as const },
  anual: { env: "STRIPE_PRICE_ANNUAL", mode: "subscription" as const },
  vitalicio: { env: "STRIPE_PRICE_LIFETIME", mode: "payment" as const },
};

type PlanKey = keyof typeof PLANS;

const ALIASES: Record<string, PlanKey> = {
  mensal: "mensal",
  monthly: "mensal",
  anual: "anual",
  annual: "anual",
  yearly: "anual",
  vitalicio: "vitalicio",
  lifetime: "vitalicio",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const isRealEmail = (email?: string | null) =>
  !!email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && !email.endsWith("@roleta.app");

// Rate limit simples por instância: protege contra abuso sem travar compras reais.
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
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (rateLimited(`checkout:${ip}`, 20, 5 * 60_000)) {
      return json({ error: "rate_limited", message: "Too many attempts. Try again in a few minutes." }, 429);
    }

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      return json({ error: "stripe_not_configured", message: "Stripe secret key missing." }, 503);
    }


    const body = await req.json().catch(() => ({}));
    const planKey = ALIASES[String(body?.plan || "").toLowerCase()];
    if (!planKey) return json({ error: "invalid_plan" }, 400);

    const priceId = Deno.env.get(PLANS[planKey].env);
    if (!priceId) {
      return json(
        { error: "price_not_configured", message: `Missing ${PLANS[planKey].env}.` },
        503,
      );
    }

    const market = typeof body?.market === "string" ? body.market.slice(0, 16) : "";
    const locale = typeof body?.locale === "string" ? body.locale.slice(0, 16) : "";
    const source = typeof body?.source === "string" ? body.source.slice(0, 40) : "unknown";
    const utms = body?.utms && typeof body.utms === "object" ? body.utms : {};
    const origin = req.headers.get("origin") || "https://iaroleta.com";
    const cancelPath = typeof body?.cancelPath === "string" ? body.cancelPath : "/roleta";

    // Sessão do usuário (opcional: a landing aceita visitante)
    let authUserId: string | null = null;
    let authEmail: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const anon = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_ANON_KEY") ?? "",
        { global: { headers: { Authorization: authHeader } } },
      );
      const { data } = await anon.auth.getUser();
      if (data?.user) {
        authUserId = data.user.id;
        authEmail = data.user.email ?? null;
      }
    }

    // e-mail só é usado como conveniência de preenchimento — nunca para autorizar
    const claimedEmail = typeof body?.email === "string" ? body.email.trim() : "";
    const customerEmail = isRealEmail(authEmail)
      ? authEmail!
      : isRealEmail(claimedEmail)
        ? claimedEmail
        : undefined;
    const phone = typeof body?.phone === "string" ? body.phone.replace(/\D/g, "").slice(0, 20) : "";

    const metadata: Record<string, string> = {
      product: "iaroleta",
      plan: planKey,
      source,
      market,
      locale,
    };
    // UTMs do cliente: whitelist explícita. Nenhuma chave interna
    // (product/plan/source/market/locale/auth_user_id/customer_*) pode ser
    // sobrescrita pelo body — o webhook confia nessas chaves.
    const UTM_KEYS = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
    ] as const;
    for (const k of UTM_KEYS) {
      const v = (utms as Record<string, unknown>)[k];
      if (typeof v === "string" && v) metadata[k] = v.slice(0, 120);
    }
    if (authUserId) metadata.auth_user_id = authUserId;
    if (customerEmail) metadata.customer_email = customerEmail;
    if (phone) metadata.customer_phone = phone;
    metadata.product = "iaroleta";
    metadata.plan = planKey;
    metadata.source = source;
    metadata.market = market;
    metadata.locale = locale;

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    const successParams = new URLSearchParams({ stripe: "success" });
    if (market) successParams.set("market", market);
    if (locale) successParams.set("lang", locale);

    // Cancelamento volta para a superfície de origem
    const CANCEL_BY_SOURCE: Record<string, string> = {
      "oferta-global": "/oferta-global",
      "roleta-trial-lock": "/roleta",
      "roleta-subscription-modal": "/roleta",
    };
    const safeCancel = CANCEL_BY_SOURCE[source] ?? (cancelPath.startsWith("/") ? cancelPath : "/roleta");

    const session = await stripe.checkout.sessions.create({
      mode: PLANS[planKey].mode,
      line_items: [{ price: priceId, quantity: 1 }],
      // payment_method_types omitido de propósito: métodos dinâmicos da conta.
      // automatic_tax: { enabled: true }, // habilitar somente após registro fiscal.
      adaptive_pricing: { enabled: true },
      customer_email: customerEmail,
      // Telefone é o identificador de acesso do sistema: sem ele a compra fica
      // sem dono e a licença não pode ser liberada automaticamente.
      phone_number_collection: { enabled: true },
      client_reference_id: authUserId ?? undefined,
      allow_promotion_codes: true,
      metadata,
      ...(PLANS[planKey].mode === "subscription"
        ? { subscription_data: { metadata } }
        : { payment_intent_data: { metadata } }),
      success_url: `https://iaroleta.com/roleta?${successParams.toString()}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${safeCancel}?stripe=cancelled`,
    });

    // Auditoria: registra a intenção de compra (idempotente por session_id)
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    await admin.from("stripe_orders").upsert(
      {
        session_id: session.id,
        plan: planKey,
        status: "pending",
        amount: session.amount_total ? session.amount_total / 100 : null,
        currency: session.currency,
        customer_email: customerEmail ?? null,
        customer_phone: phone || null,
        auth_user_id: authUserId,
        market: market || null,
        locale: locale || null,
        source,
        metadata,
      },
      { onConflict: "session_id" },
    );

    return json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error("stripe-create-checkout error", (err as Error)?.message);
    return json({ error: "checkout_failed", message: (err as Error)?.message }, 500);
  }
});
