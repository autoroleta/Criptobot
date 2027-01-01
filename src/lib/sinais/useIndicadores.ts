import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { cashbet, traduzErroLogin } from "./cashbet";
import { supabase } from "@/integrations/supabase/client";
import { catalogStats, toMult, type CrashRound, type CatalogStats } from "./engine";

export const ASSETS = [
  { key: "btc", nome: "Bitcoin", ticker: "BTC·USD" },
  { key: "eth", nome: "Ethereum", ticker: "ETH·USD" },
  { key: "sol", nome: "Solana", ticker: "SOL·USD" },
  { key: "meme", nome: "Memecoin", ticker: "MEME·USD" },
] as const;
export type AssetKey = (typeof ASSETS)[number]["key"];

const CRASH_API = "https://crash-api.187-77-240-224.sslip.io";

/** Login com a conta CripTrade (cashbet). */
export function useCripTradeAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    cashbet.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setLoading(false); }
    });
    const { data: sub } = cashbet.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { error } = await cashbet.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(traduzErroLogin(error.message));
  }, []);
  const logout = useCallback(async () => { await cashbet.auth.signOut(); }, []);

  return { session, loading, login, logout };
}

/** Catalogador: histórico real de rodadas do ativo + estatística. */
export function useCatalog(asset: AssetKey) {
  const [rounds, setRounds] = useState<CrashRound[]>([]);
  const [stats, setStats] = useState<CatalogStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const puxar = async () => {
      try {
        const r = await fetch(`${CRASH_API}/fast-trade/history?asset=${asset}&limit=200`);
        const j = await r.json();
        const data: CrashRound[] = Array.isArray(j?.data) ? j.data : [];
        if (!alive) return;
        setRounds(data);
        setStats(catalogStats(data));
      } catch {
        if (alive) { setRounds([]); setStats(null); }
      } finally {
        if (alive) setLoading(false);
      }
    };
    puxar();
    const t = setInterval(puxar, 5000); // re-busca ao vivo
    return () => { alive = false; clearInterval(t); };
  }, [asset]);

  return { rounds, stats, loading };
}

export interface SinalEvent {
  id: string;
  pattern_code: string | null;
  asset: string;
  alvo: number;
  protecoes: number;
  chance: number | null;
  referencia_round_id: number | null;
  referencia_mult: number | null;
  entrada_round_id: number | null;
  resultado_mult: number | null;
  green: boolean | null;
  created_at: string;
}

/** Sinais do ativo (gravados pelo worker em signal_events — sem o gatilho). */
export function useSinais(asset: AssetKey) {
  const [eventos, setEventos] = useState<SinalEvent[]>([]);
  const lastId = useRef<string | null>(null);
  const [novoSinal, setNovoSinal] = useState(false);

  useEffect(() => {
    let alive = true;
    const puxar = async () => {
      const { data } = await supabase
        .from("signal_events")
        .select("*")
        .eq("asset", asset)
        .order("created_at", { ascending: false })
        .limit(20);
      if (!alive || !data) return;
      const evs = data as unknown as SinalEvent[];
      if (evs[0] && evs[0].id !== lastId.current) {
        if (lastId.current !== null) setNovoSinal(true); // sinalizador para a animação
        lastId.current = evs[0].id;
      }
      setEventos(evs);
    };
    puxar();
    const t = setInterval(puxar, 3000);
    return () => { alive = false; clearInterval(t); };
  }, [asset]);

  // o "sinal atual" é o mais recente ainda sem resultado (entrada não liquidou)
  const atual = eventos.find((e) => e.resultado_mult == null) ?? null;
  const historico = eventos.filter((e) => e.resultado_mult != null);
  const ackNovo = useCallback(() => setNovoSinal(false), []);

  return { eventos, atual, historico, novoSinal, ackNovo };
}

export { toMult };
