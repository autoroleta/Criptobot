import { createClient } from "npm:@supabase/supabase-js@2";
import { deliverBonusItem, normalizeEmail, type DeliveryRow } from "../_shared/gerenciBonus.ts";

/**
 * Processa a fila de bônus de 30 dias do Gerenci.App (plano vitalício).
 * Pode ser chamada por cron, pelos webhooks pagos ou pelo admin (reprocessar).
 * O segredo do Gerenci.App vem só do ambiente e nunca é logado.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function isAdminRequest(req: Request): Promise<boolean> {
  // Agendamento interno (pg_cron) autentica por segredo dedicado do ambiente.
  const cronSecret = Deno.env.get("GERENCI_QUEUE_CRON_SECRET");
  const provided = req.headers.get("x-queue-cron-secret");
  if (cronSecret && provided && provided === cronSecret) return true;

  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  if (token === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return true;
  const { data } = await admin.auth.getUser(token);
  const uid = data?.user?.id;
  if (!uid) return false;
  const { data: role } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", uid)
    .eq("role", "admin")
    .maybeSingle();
  return !!role;
}

/** Claim seguro: só processa o que este worker conseguir marcar como `processing`. */
async function claim(id: string, fromStatus: string) {
  const { data } = await admin
    .from("gerenci_bonus_deliveries")
    .update({ status: "processing" })
    .eq("id", id)
    .eq("status", fromStatus)
    .select("id, email, name, phone, source_provider, source_order_id, source_payment_id, purchased_at, attempts")
    .maybeSingle();
  return (data as DeliveryRow | null) ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const authorized = await isAdminRequest(req);
  const retryId = typeof body.retry_id === "string" ? body.retry_id : null;

  // Reprocessamento manual (admin): reabre o item e entrega na hora.
  if (retryId) {
    if (!authorized) return json({ error: "forbidden" }, 403);
    // O admin pode corrigir o e-mail antes de reenviar.
    const overrideEmail = typeof body.email === "string" ? normalizeEmail(body.email) : null;
    if (typeof body.email === "string" && body.email.trim() && !overrideEmail) {
      return json({ error: "invalid_email" }, 400);
    }
    const patch: Record<string, unknown> = { status: "processing", next_retry_at: null };
    if (overrideEmail) patch.email = overrideEmail;
    const { data: reopened } = await admin
      .from("gerenci_bonus_deliveries")
      .update(patch)
      .eq("id", retryId)
      .in("status", ["pending", "retry", "failed", "failed_missing_email", "processing"])
      .select("id, email, name, phone, source_provider, source_order_id, source_payment_id, purchased_at, attempts")
      .maybeSingle();
    if (!reopened) return json({ error: "not_found_or_delivered" }, 404);
    const result = await deliverBonusItem(admin, reopened as DeliveryRow);
    return json({ processed: 1, result });
  }

  if (!authorized) return json({ error: "forbidden" }, 403);

  const nowIso = new Date().toISOString();
  const STALE_MS = 10 * 60_000;

  const { data: due } = await admin
    .from("gerenci_bonus_deliveries")
    .select("id, status, updated_at")
    .in("status", ["pending", "retry", "processing"])
    .or(`next_retry_at.is.null,next_retry_at.lte.${nowIso}`)
    .order("created_at", { ascending: true })
    .limit(25);

  let delivered = 0;
  let processed = 0;

  for (const row of (due ?? []) as { id: string; status: string; updated_at: string }[]) {
    // 'processing' só é retomado quando estiver travado há mais de 10 min.
    if (row.status === "processing" && Date.now() - new Date(row.updated_at).getTime() < STALE_MS) continue;
    const item = await claim(row.id, row.status);
    if (!item) continue; // outro worker pegou
    processed += 1;
    const result = await deliverBonusItem(admin, item);
    if (result.ok) delivered += 1;
  }

  return json({ processed, delivered });
});
