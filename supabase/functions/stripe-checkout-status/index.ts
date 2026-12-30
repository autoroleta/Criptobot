import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

/**
 * Consulta segura do status de uma Stripe Checkout Session.
 * O acesso NUNCA é liberado pelo query param: quem libera é o webhook.
 * Esta função apenas informa o estado real para o frontend dar feedback.
 */

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) return json({ error: "stripe_not_configured" }, 503);

    const body = await req.json().catch(() => ({}));
    const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
    if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return json({ error: "invalid_session" }, 400);

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const { data: order } = await admin
      .from("stripe_orders")
      .select("status, plan, license_id")
      .eq("session_id", sessionId)
      .maybeSingle();

    return json({
      paymentStatus: session.payment_status,
      sessionStatus: session.status,
      plan: (session.metadata as Record<string, string> | null)?.plan ?? order?.plan ?? null,
      orderStatus: order?.status ?? null,
      licensed: !!order?.license_id && order?.status === "paid",
    });
  } catch (err) {
    console.error("stripe-checkout-status error", (err as Error)?.message);
    return json({ error: "status_failed" }, 500);
  }
});
