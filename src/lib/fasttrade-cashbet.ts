// ============================================================================
// FastTrade — ponte de autenticação com a carteira FastFlight (cashbet).
// ----------------------------------------------------------------------------
// A carteira do FastFlight mora no Supabase do cashbet (separado do OperAI).
// Para conectar, o usuário informa e-mail + senha da conta FastFlight; logamos
// direto no Supabase do cashbet (operação pública com a anon key publicável),
// pegamos a sessão e o saldo, e guardamos a sessão server-side via a RPC
// fasttrade_connect (os tokens nunca ficam acessíveis ao cliente depois).
//
// Valores do FastFlight são em CENTAVOS.
// ============================================================================

import { FASTFLIGHT_API } from "@/lib/fasttrade-config";

// Supabase do cashbet (valores publicáveis — seguros no frontend).
const CASHBET_URL =
  (import.meta.env.VITE_CASHBET_SUPABASE_URL as string | undefined) ||
  "https://zyrwtxiuocjyhjolyehr.supabase.co";
const CASHBET_ANON =
  (import.meta.env.VITE_CASHBET_SUPABASE_ANON as string | undefined) ||
  "sb_publishable_nxHgOUZWX9NkhBLLtUWDNw_E-zgaHPJ";

export interface CashbetSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: string | null; // ISO
  userId: string;
  email: string;
}

/** Erro de conexão com mensagem amigável (pt-BR). */
export class CashbetConnectError extends Error {}

/** Loga na conta FastFlight (cashbet) com e-mail + senha. Não persiste nada. */
export async function cashbetLogin(email: string, password: string): Promise<CashbetSession> {
  let r: Response;
  try {
    r = await fetch(`${CASHBET_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: CASHBET_ANON, "content-type": "application/json" },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
  } catch {
    throw new CashbetConnectError("Não consegui falar com o servidor da carteira. Tente de novo.");
  }
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = String(data?.error_description || data?.msg || data?.error || "").toLowerCase();
    if (msg.includes("invalid") || msg.includes("credentials") || r.status === 400)
      throw new CashbetConnectError("E-mail ou senha incorretos.");
    throw new CashbetConnectError("Não foi possível conectar a carteira agora.");
  }
  if (!data?.access_token || !data?.user?.id) {
    throw new CashbetConnectError("Resposta inesperada ao conectar.");
  }
  const expiresAt = data.expires_at
    ? new Date(Number(data.expires_at) * 1000).toISOString()
    : data.expires_in
    ? new Date(Date.now() + Number(data.expires_in) * 1000).toISOString()
    : null;
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || "",
    expiresAt,
    userId: data.user.id,
    email: String(data.user.email || email).toLowerCase(),
  };
}

/** Busca o saldo da carteira (centavos) no backend do FastFlight usando a sessão. */
export async function cashbetBalanceCents(accessToken: string): Promise<number | null> {
  try {
    const r = await fetch(`${FASTFLIGHT_API}/me`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + accessToken },
      body: JSON.stringify({}),
    });
    if (!r.ok) return null;
    const d: any = await r.json();
    const b = d?.balance_cents ?? d?.balanceCents ?? d?.data?.balance_cents ?? d?.data?.balanceCents;
    if (typeof b === "number") return Math.round(b);
    const reais = d?.balance ?? d?.data?.balance;
    if (typeof reais === "number") return Math.round(reais * 100);
    return null;
  } catch {
    return null;
  }
}
