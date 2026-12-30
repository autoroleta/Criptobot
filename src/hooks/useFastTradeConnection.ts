// ============================================================================
// useFastTradeConnection — estado e ações da conexão da carteira FastFlight.
// ----------------------------------------------------------------------------
// Lê o status pela view fasttrade_connection_status (sem tokens). connect()
// loga no cashbet, busca o saldo e persiste a sessão server-side via a RPC
// fasttrade_connect. disconnect() apaga a conexão.
// ============================================================================

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cashbetLogin, cashbetBalanceCents, CashbetConnectError } from "@/lib/fasttrade-cashbet";

export interface FTConnectionStatus {
  connected: boolean;
  ffEmail: string | null;
  balanceCents: number | null;
  status: string | null; // connected | expired | error | disconnected
  connectedAt: string | null;
}

const DISCONNECTED: FTConnectionStatus = {
  connected: false, ffEmail: null, balanceCents: null, status: null, connectedAt: null,
};

// o client é tipado com o Database gerado (sem as tabelas fasttrade_*): cast.
const db = supabase as any;

export function useFastTradeConnection() {
  const [conn, setConn] = useState<FTConnectionStatus>(DISCONNECTED);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { data, error } = await db
      .from("fasttrade_connection_status")
      .select("ff_email, status, balance_cents, connected_at")
      .maybeSingle();
    if (error || !data) { setConn(DISCONNECTED); setLoading(false); return; }
    setConn({
      connected: data.status === "connected",
      ffEmail: data.ff_email ?? null,
      balanceCents: data.balance_cents ?? null,
      status: data.status ?? null,
      connectedAt: data.connected_at ?? null,
    });
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  /** Conecta a carteira FastFlight. Lança CashbetConnectError com msg amigável. */
  const connect = useCallback(async (email: string, password: string) => {
    setBusy(true);
    try {
      const sess = await cashbetLogin(email, password);
      const balance = await cashbetBalanceCents(sess.accessToken);
      const { error } = await db.rpc("fasttrade_connect", {
        p_ff_email: sess.email,
        p_ff_user_id: sess.userId,
        p_access_token: sess.accessToken,
        p_refresh_token: sess.refreshToken,
        p_expires_at: sess.expiresAt,
        p_balance_cents: balance,
      });
      if (error) throw new CashbetConnectError("Conectei a carteira, mas falhei ao salvar. Tente de novo.");
      await refresh();
      return { ok: true as const, balanceCents: balance };
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const disconnect = useCallback(async () => {
    setBusy(true);
    try {
      await db.rpc("fasttrade_disconnect");
      setConn(DISCONNECTED);
    } finally {
      setBusy(false);
    }
  }, []);

  return { conn, loading, busy, connect, disconnect, refresh };
}
