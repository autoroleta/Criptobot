// ============================================================================
// fasttrade-balance — atualiza o saldo da carteira FastFlight AO VIVO.
// ----------------------------------------------------------------------------
// O front não guarda o token (fica server-side em fasttrade_connections).
// Esta função, chamada pelo usuário logado (verify_jwt), lê o token guardado,
// consulta o saldo atual no FastFlight e grava em balance_cents. Se o token
// estiver expirado, renova no cashbet com o refresh_token e tenta de novo.
// Nunca zera o saldo guardado num erro transitório.
// ============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const FASTFLIGHT_API = (Deno.env.get("FASTFLIGHT_API") || "https://crash-api.187-77-240-224.sslip.io").replace(/\/$/, "");
const CASHBET_URL = (Deno.env.get("CASHBET_URL") || "https://zyrwtxiuocjyhjolyehr.supabase.co").replace(/\/$/, "");
const CASHBET_ANON = Deno.env.get("CASHBET_ANON") || "sb_publishable_nxHgOUZWX9NkhBLLtUWDNw_E-zgaHPJ";

const cors: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
}

async function fetchBalanceCents(token: string): Promise<{ ok: boolean; status: number; cents: number | null }> {
  try {
    const r = await fetch(`${FASTFLIGHT_API}/me`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: "{}",
    });
    if (!r.ok) return { ok: false, status: r.status, cents: null };
    const d: Record<string, unknown> = await r.json().catch(() => ({}));
    const dd = (d.data ?? {}) as Record<string, unknown>;
    const b = (d.balance_cents ?? d.balanceCents ?? dd.balance_cents ?? dd.balanceCents) as number | undefined;
    if (typeof b === "number") return { ok: true, status: 200, cents: Math.round(b) };
    const reais = (d.balance ?? dd.balance) as number | undefined;
    if (typeof reais === "number") return { ok: true, status: 200, cents: Math.round(reais * 100) };
    return { ok: true, status: 200, cents: null };
  } catch {
    return { ok: false, status: 0, cents: null };
  }
}

async function refreshCashbetToken(refreshToken: string) {
  if (!refreshToken) return null;
  try {
    const r = await fetch(`${CASHBET_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: CASHBET_ANON, "content-type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!r.ok) return null;
    const d: Record<string, unknown> = await r.json().catch(() => ({}));
    if (!d.access_token) return null;
    const expiresAt = d.expires_at
      ? new Date(Number(d.expires_at) * 1000).toISOString()
      : d.expires_in
      ? new Date(Date.now() + Number(d.expires_in) * 1000).toISOString()
      : null;
    return {
      accessToken: d.access_token as string,
      refreshToken: (d.refresh_token as string) || refreshToken,
      expiresAt,
    };
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const authHeader = req.headers.get("Authorization") || "";
    const userClient = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: ures } = await userClient.auth.getUser();
    const uid = ures?.user?.id;
    if (!uid) return json({ error: "unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: conn } = await admin
      .from("fasttrade_connections")
      .select("access_token, refresh_token, token_expires_at, status, balance_cents")
      .eq("user_id", uid)
      .maybeSingle();
    if (!conn) return json({ connected: false, balance_cents: null, status: "disconnected" }, 200);

    let token = conn.access_token as string | null;
    let res = token ? await fetchBalanceCents(token) : { ok: false, status: 401, cents: null };

    // token expirado/inválido → renova no cashbet e tenta de novo
    if (!res.ok && (res.status === 401 || res.status === 403 || !token)) {
      const refreshed = await refreshCashbetToken(conn.refresh_token as string);
      if (refreshed) {
        token = refreshed.accessToken;
        await admin
          .from("fasttrade_connections")
          .update({
            access_token: refreshed.accessToken,
            refresh_token: refreshed.refreshToken,
            token_expires_at: refreshed.expiresAt,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", uid);
        res = await fetchBalanceCents(token);
      }
    }

    if (res.ok && res.cents != null) {
      await admin
        .from("fasttrade_connections")
        .update({ balance_cents: res.cents, status: "connected", last_error: null, updated_at: new Date().toISOString() })
        .eq("user_id", uid);
      return json({ connected: true, balance_cents: res.cents, status: "connected" }, 200);
    }

    // falhou: se foi sessão expirada, marca expired (pede reconectar); senão mantém e não zera o saldo
    const expired = res.status === 401 || res.status === 403;
    await admin
      .from("fasttrade_connections")
      .update({
        status: expired ? "expired" : conn.status,
        last_error: expired ? "sessao_expirada" : "saldo_indisponivel",
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", uid);
    return json(
      {
        connected: !expired,
        balance_cents: conn.balance_cents ?? null,
        status: expired ? "expired" : conn.status,
        error: expired ? "sessao_expirada" : "saldo_indisponivel",
      },
      200,
    );
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
