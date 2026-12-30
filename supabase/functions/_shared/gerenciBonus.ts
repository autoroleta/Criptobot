/**
 * Bônus de 30 dias no Gerenci.App para compradores do plano VITALÍCIO.
 *
 * Regras:
 *  - Só é chamado server-to-server (Edge Functions), nunca do frontend.
 *  - Só para compras PAGAS com plano `vitalicio`.
 *  - A falha aqui NUNCA pode desfazer/bloquear a licença ou o pagamento.
 *  - O segredo vem exclusivamente do ambiente e nunca é logado.
 */

// deno-lint-ignore no-explicit-any
type Admin = any;

export const GERENCI_BONUS_URL =
  "https://gkzbtoftetpyjolerbre.supabase.co/functions/v1/iaroleta-lifetime-bonus";

/** Backoff: 1m, 5m, 15m, 1h, 6h, 24h. Depois disso vira `failed` (mantido para revisão). */
export const BACKOFF_MS = [60_000, 300_000, 900_000, 3_600_000, 21_600_000, 86_400_000];
export const MAX_ATTEMPTS = BACKOFF_MS.length;

export function normalizeEmail(raw?: string | null): string | null {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!email) return null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  if (email.endsWith("@roleta.app")) return null; // e-mail virtual interno
  return email;
}

export interface BonusEnqueueInput {
  email?: string | null;
  name?: string | null;
  phone?: string | null;
  sourceProvider: "cakto" | "stripe" | "manual";
  sourceOrderId: string;
  sourcePaymentId?: string | null;
  purchasedAt?: string | null;
}

/** Enfileira de forma idempotente (unique por provider + order id). */
export async function enqueueGerenciBonus(admin: Admin, input: BonusEnqueueInput) {
  if (!input.sourceOrderId) return;
  const email = normalizeEmail(input.email);
  const row = {
    email,
    name: input.name?.trim() || null,
    phone: input.phone?.trim() || null,
    source_provider: input.sourceProvider,
    source_order_id: String(input.sourceOrderId),
    source_payment_id: input.sourcePaymentId ? String(input.sourcePaymentId) : null,
    purchased_at: input.purchasedAt ?? new Date().toISOString(),
    status: email ? "pending" : "failed_missing_email",
    next_retry_at: email ? new Date().toISOString() : null,
  };
  const { error } = await admin.from("gerenci_bonus_deliveries").insert(row);
  if (error && error.code !== "23505") {
    console.error("gerenci bonus enqueue failed", error.message);
  }
  // Se já existia sem e-mail e agora temos um, completa os dados sem duplicar.
  if (error?.code === "23505" && email) {
    await admin
      .from("gerenci_bonus_deliveries")
      .update({
        email,
        name: row.name,
        phone: row.phone,
        source_payment_id: row.source_payment_id,
        status: "pending",
        next_retry_at: new Date().toISOString(),
      })
      .eq("source_provider", row.source_provider)
      .eq("source_order_id", row.source_order_id)
      .eq("status", "failed_missing_email");
  }
}

export interface DeliveryRow {
  id: string;
  email: string | null;
  name: string | null;
  phone: string | null;
  source_provider: string;
  source_order_id: string;
  source_payment_id: string | null;
  purchased_at: string | null;
  attempts: number;
}

/** Entrega um item da fila. Nunca lança: sempre atualiza o próprio item. */
export async function deliverBonusItem(admin: Admin, item: DeliveryRow) {
  const secret = Deno.env.get("IAROLETA_BONUS_SHARED_SECRET");
  const attempts = (Number(item.attempts) || 0) + 1;

  const markRetry = async (message: string) => {
    const idx = Math.min(attempts - 1, BACKOFF_MS.length - 1);
    const exhausted = attempts >= MAX_ATTEMPTS;
    await admin
      .from("gerenci_bonus_deliveries")
      .update({
        status: exhausted ? "failed" : "retry",
        attempts,
        last_error: message.slice(0, 500),
        next_retry_at: exhausted ? null : new Date(Date.now() + BACKOFF_MS[idx]).toISOString(),
      })
      .eq("id", item.id);
  };

  if (!secret) {
    await markRetry("IAROLETA_BONUS_SHARED_SECRET ausente no ambiente");
    return { ok: false, reason: "not_configured" as const };
  }
  const email = normalizeEmail(item.email);
  if (!email) {
    await admin
      .from("gerenci_bonus_deliveries")
      .update({ status: "failed_missing_email", attempts, last_error: "e-mail ausente ou inválido" })
      .eq("id", item.id);
    return { ok: false, reason: "missing_email" as const };
  }

  try {
    const res = await fetch(GERENCI_BONUS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-iaroleta-bonus-secret": secret,
      },
      body: JSON.stringify({
        email,
        name: item.name ?? undefined,
        phone: item.phone ?? undefined,
        source_provider: item.source_provider,
        source_order_id: item.source_order_id,
        source_payment_id: item.source_payment_id ?? undefined,
        purchased_at: item.purchased_at ?? undefined,
      }),
    });

    const text = await res.text();
    let body: Record<string, unknown> = {};
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = { raw: text.slice(0, 300) };
    }

    if (res.ok) {
      await admin
        .from("gerenci_bonus_deliveries")
        .update({
          status: "delivered",
          attempts,
          last_error: null,
          next_retry_at: null,
          delivered_at: new Date().toISOString(),
          gerenci_grant_id: (body.grant_id ?? body.id ?? null) as string | null,
          gerenci_effective_end: (body.effective_end ?? body.effective_end_at ?? null) as string | null,
        })
        .eq("id", item.id);
      return { ok: true as const };
    }

    if (res.status === 409 || String(body.status ?? "") === "in_progress") {
      await markRetry(`gerenci ${res.status}: em processamento`);
      return { ok: false, reason: "in_progress" as const };
    }
    if (res.status >= 500) {
      await markRetry(`gerenci ${res.status}`);
      return { ok: false, reason: "server_error" as const };
    }
    // 4xx definitivo (payload inválido etc.): mantém para revisão manual.
    await admin
      .from("gerenci_bonus_deliveries")
      .update({
        status: "failed",
        attempts,
        next_retry_at: null,
        last_error: `gerenci ${res.status}: ${String(body.error ?? text).slice(0, 300)}`,
      })
      .eq("id", item.id);
    return { ok: false, reason: "rejected" as const };
  } catch (err) {
    await markRetry(`network: ${(err as Error)?.message ?? "erro"}`);
    return { ok: false, reason: "network" as const };
  }
}

/** Dispara o processamento da fila sem bloquear o webhook (best-effort). */
export async function kickQueueProcessor() {
  try {
    const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/process-gerenci-bonus-queue`;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, apikey: key },
      body: JSON.stringify({ trigger: "webhook" }),
    });
  } catch (err) {
    console.error("kick gerenci queue failed", (err as Error)?.message);
  }
}
