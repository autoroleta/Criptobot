import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { evaluateUpgradeEligibility, latestLicenseByPhone, UPGRADE_OFFERS_BY_SOURCE, UPGRADE_TARGET } from "../_shared/upgradeEligibility.ts";

/**
 * Consulta de elegibilidade para migrar do mensal/anual para o VITALÍCIO
 * pagando somente a diferença.
 *
 * Exige sessão. A decisão é 100% server-side: o cliente nunca informa
 * qual licença possui. O webhook revalida a regra antes de conceder.
 */

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function phoneFromAuthEmail(email?: string | null): string | null {
  const m = String(email || "").toLowerCase().match(/^(\d{10,13})@roleta\.app$/);
  if (!m) return null;
  let p = m[1];
  if (p.startsWith("55") && p.length > 11) p = p.slice(2);
  return p;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

    const anon = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData } = await anon.auth.getUser();
    const user = userData?.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    // Modo de prévia (teste visual do dono): simula a visão de um assinante
    // elegível sem tocar na licença real. A concessão continua revalidada
    // no webhook — a prévia nunca concede plano.
    let previewPlan: "mensal" | "anual" | null = null;
    try {
      const body = await req.json().catch(() => null);
      const p = body?.preview;
      if (p === "mensal" || p === "anual") previewPlan = p;
    } catch { /* sem body */ }

    let fromPlan: "mensal" | "anual";
    let usedPercent: number;
    let daysLeft: number;

    if (previewPlan) {
      fromPlan = previewPlan;
      usedPercent = 25;
      daysLeft = previewPlan === "mensal" ? 22 : 270;
    } else {
      // 1) licença vinculada à conta autenticada
      const { data: byUser } = await admin
        .from("roleta_licenses")
        .select("id, plan, status, activated_at, expires_at, phone")
        .eq("auth_user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      // 2) fallback: telefone derivado do próprio e-mail de login (nunca do body)
      let lic = byUser ?? null;
      if (!lic) {
        const phone = phoneFromAuthEmail(user.email);
        if (phone) lic = await latestLicenseByPhone(admin, phone);
      }

      const result = evaluateUpgradeEligibility(lic);
      // Liberação individual de acesso à página /upgrade (visualização das
      // ofertas). A concessão de plano continua revalidada no webhook.
      const UPGRADE_VIEW_ALLOWLIST = new Set(["34988396676"]);
      const normPhone = (p?: string | null) => String(p || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
      const licPhone = normPhone(lic?.phone) || normPhone(phoneFromAuthEmail(user.email));
      if (!result.eligible && !UPGRADE_VIEW_ALLOWLIST.has(licPhone)) {
        return json({ eligible: false, reason: result.reason, usedPercent: result.usedPercent ?? null });
      }
      fromPlan = result.eligible ? result.fromPlan! : "mensal";
      usedPercent = result.eligible ? result.usedPercent! : 25;
      daysLeft = result.eligible ? result.daysLeft! : 22;
    }

    const offerPlans = UPGRADE_OFFERS_BY_SOURCE[fromPlan] ?? [];
    const { data: products } = await admin
      .from("cakto_products")
      .select("plan, checkout_url, price")
      .eq("product", "roleta")
      .in("plan", offerPlans)
      .eq("is_active", true);

    const offers = offerPlans
      .map((p) => {
        const row = (products ?? []).find((r: any) => r.plan === p && r.checkout_url);
        if (!row) return null;
        return {
          plan: p,
          targetPlan: UPGRADE_TARGET[p] ?? "vitalicio",
          price: Number(row.price ?? 0),
          checkoutUrl: row.checkout_url as string,
        };
      })
      .filter(Boolean);

    if (!offers.length) {
      return json({ eligible: false, reason: "offer_unavailable" });
    }

    const first = offers[0]!;
    return json({
      eligible: true,
      fromPlan,
      usedPercent,
      daysLeft,
      offers,
      // compat com versões antigas do app
      plan: first.plan,
      price: first.price,
      checkoutUrl: first.checkoutUrl,
    });
  } catch (err) {
    console.error("roleta-upgrade-quote error", (err as Error)?.message);
    return json({ error: "quote_failed" }, 500);
  }
});
