// ============================================================================
// FastTrade — paleta/identidade visual inspirada no FastFlight (terminal de
// mercado financeiro). Escopo do módulo; não altera o tema global do OperAI.
// ============================================================================

import type { FTAssetKey } from "@/lib/fasttrade-config";

export const FT = {
  ink: "#0a0e13",      // fundo do gráfico
  panel: "#0d1420",    // painéis
  panel2: "#111a28",
  border: "rgba(255,255,255,0.08)",
  border2: "rgba(255,255,255,0.14)",  // borda um pouco mais marcada (inputs)
  grid: "rgba(255,255,255,0.05)",
  up: "#19e08e",       // verde (subida / win)
  down: "#ff4a61",     // vermelho (queda / loss)
  text: "#eaf1f8",
  muted: "#8893a4",
  faint: "#5b6577",
  axis: "#56627a",
} as const;

// cor de destaque por ativo (mercado)
export const FT_ASSET_COLOR: Record<FTAssetKey, string> = {
  btc: "#f5b53d",
  eth: "#7c8cff",
  sol: "#17d98b",
  meme: "#ff6fcf",
};

export const FT_ASSET_GLOW: Record<FTAssetKey, string> = {
  btc: "rgba(245,181,61,.35)",
  eth: "rgba(124,140,255,.35)",
  sol: "rgba(23,217,139,.35)",
  meme: "rgba(255,111,207,.4)",
};
