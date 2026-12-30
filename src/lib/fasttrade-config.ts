// ============================================================================
// FastTrade — configuração do feed do FastFlight (crash game próprio do Roberto)
// ----------------------------------------------------------------------------
// O FastTrade automatiza operações no FastFlight (fastflight.lovable.app). O feed
// público (estado da rodada + histórico de multiplicadores) é lido direto do
// backend Node na VPS via Caddy. Ordens REAIS não saem daqui — vão server-side
// (edge) com o token/carteira cashbet do usuário (ver fase 5).
//
// Valores monetários do FastFlight são em CENTAVOS. O "crash" vem como percent
// inteiro (100 = 1.00x). auto_cashout também é percent (200 = sai em 2.00x).
// ============================================================================

const base =
  (import.meta.env.VITE_FASTFLIGHT_API as string | undefined) ||
  "https://crash-api.187-77-240-224.sslip.io";

export const FASTFLIGHT_API = base.replace(/\/$/, "");
export const FASTFLIGHT_WS = FASTFLIGHT_API; // socket.io no mesmo host; namespace /realtime

// ---- Multi-ativo: 4 gráficos, cada um com motor/cadeia provably-fair própria ----
export type FTAssetKey = "btc" | "eth" | "sol" | "meme";

export interface FTAssetDef {
  key: FTAssetKey;
  name: string;   // nome completo
  symbol: string; // ticker curto (BTC, ETH, SOL, MEME)
  color: string;  // cor principal
}

export const FT_ASSETS: FTAssetDef[] = [
  { key: "btc",  name: "Bitcoin",  symbol: "BTC",  color: "#f5b53d" },
  { key: "eth",  name: "Ethereum", symbol: "ETH",  color: "#7c8cff" },
  { key: "sol",  name: "Solana",   symbol: "SOL",  color: "#17d98b" },
  { key: "meme", name: "Memecoin", symbol: "MEME", color: "#ff6fcf" },
];

export const FT_ASSET_MAP = Object.fromEntries(
  FT_ASSETS.map((a) => [a.key, a]),
) as Record<FTAssetKey, FTAssetDef>;

export const FT_DEFAULT_ASSET: FTAssetKey = "btc";

export function ftAssetOf(k?: string | null): FTAssetKey {
  return k && k in FT_ASSET_MAP ? (k as FTAssetKey) : "btc";
}

// ---- helpers de formatação ----

// percent inteiro do backend (100 = 1.00x) -> número 1.00
export function pctToMult(percent: number): number {
  return percent / 100;
}

// alvo em multiplicador (2.00x) -> percent inteiro do backend (200)
export function multToPct(mult: number): number {
  return Math.round(mult * 100);
}

// 1.28 -> "1.28x"
export function fmtMult(mult: number): string {
  return mult.toFixed(2) + "x";
}

// centavos -> "R$ 1.234,56"
export function fmtBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Fases de uma rodada do FastFlight.
export type FTPhase = "idle" | "betting" | "running" | "crashed";

// Uma rodada encerrada: o resultado que os padrões/estratégias leem.
export interface FTRound {
  roundId: number;
  asset: FTAssetKey;
  crashPct: number;   // percent inteiro (ex.: 342 = crashou em 3.42x)
  crashMult: number;  // crashPct / 100 (ex.: 3.42)
  at: number;         // epoch ms (quando encerrou), quando disponível
}
