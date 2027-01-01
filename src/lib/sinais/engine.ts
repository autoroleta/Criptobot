// Motor de sinais do módulo de indicadores do CripTrade.
// Honesto por construção: o CripTrade é provably-fair e cada rodada é independente,
// então o "padrão" é um GATILHO DE TIMING (quando mostrar a leitura), nunca uma previsão.
// A chance exibida é a chance real pelo RTP, não uma promessa.

/** Rodada do crash. crash_percent é o multiplicador ×100 (200 = 2.00×, 544 = 5.44×). */
export interface CrashRound {
  round_id: number;
  crash_percent: number;
}

export type Asset = "btc" | "eth" | "sol" | "meme" | "todos";
export type PatternType = "repeticao" | "ausencia";
export type RepDir = "abaixo" | "acima";

export interface Pattern {
  id: string;
  code: string; // sufixo do nome mascarado, ex. "A7"
  asset: Asset;
  type: PatternType;
  // repetição: rep_n rodadas seguidas <rep_dir> de rep_x×
  rep_n?: number;
  rep_dir?: RepDir;
  rep_x?: number;
  // ausência: sem resultado ≥ aus_x× por aus_n rodadas
  aus_x?: number;
  aus_n?: number;
  alvo: number; // multiplicador do sinal, ex. 2.0
  protecoes: number; // até N proteções
  ativo: boolean;
}

export interface SignalMatch {
  pattern_id: string;
  code: string;
  asset: Asset;
  alvo: number;
  protecoes: number;
  chance: number; // 0..1 — chance real de bater o alvo pelo RTP
  referencia_mult: number; // multiplicador da última rodada (rodada de referência)
  referencia_round_id: number;
}

/** RTP padrão do CripTrade (borda da casa 5%). */
export const RTP = 0.95;

/** crash_percent (200) → multiplicador (2.0). */
export const toMult = (crashPercent: number): number => crashPercent / 100;

/** Nome mascarado — nunca expõe o gatilho. */
export const maskedName = (code: string): string => `Modelo IA ${code}`;

/**
 * Chance real de bater um alvo num crash provably-fair: ~RTP/alvo, limitada a 99%.
 * Honesta: quanto maior o alvo, menor a chance. Não é previsão.
 */
export function realChance(alvo: number, rtp: number = RTP): number {
  if (!(alvo > 1)) return 0.99;
  return Math.min(0.99, Math.max(0.01, rtp / alvo));
}

/** Descrição do gatilho — só para o admin; nunca vai para o usuário. */
export function describeGatilho(p: Pattern): string {
  if (p.type === "repeticao") {
    return `${p.rep_n} rodadas seguidas ${p.rep_dir} de ${fmtMult(p.rep_x)}`;
  }
  return `ausência de ${fmtMult(p.aus_x)} por ${p.aus_n} rodadas`;
}

export const fmtMult = (m?: number): string =>
  m == null ? "—" : `${m.toFixed(2)}×`;

/** Quantas rodadas recentes o padrão precisa para ser avaliado. */
export function janela(p: Pattern): number {
  return p.type === "repeticao" ? (p.rep_n ?? 0) : (p.aus_n ?? 0);
}

/**
 * Avalia se o gatilho do padrão está satisfeito AGORA, com base nas rodadas mais
 * recentes. `rounds` vem do mais novo para o mais antigo (como o /fast-trade/history).
 * Retorna o sinal (para entrar na PRÓXIMA rodada) ou null. Função pura.
 *
 * A deduplicação por rodada (disparar só uma vez quando a condição passa a ser
 * verdadeira — "trava + borda de subida") é responsabilidade de quem chama, via
 * `referencia_round_id`.
 */
export function matchPattern(rounds: CrashRound[], p: Pattern): SignalMatch | null {
  if (!p.ativo) return null;
  const n = janela(p);
  if (n <= 0 || rounds.length < n) return null;

  const recentes = rounds.slice(0, n);
  let ok = false;

  if (p.type === "repeticao") {
    if (p.rep_x == null || !p.rep_dir) return null;
    ok = recentes.every((r) =>
      p.rep_dir === "abaixo"
        ? toMult(r.crash_percent) < p.rep_x!
        : toMult(r.crash_percent) >= p.rep_x!,
    );
  } else {
    if (p.aus_x == null) return null;
    // ausência: nenhuma das N rodadas recentes atingiu o alvo de ausência
    ok = recentes.every((r) => toMult(r.crash_percent) < p.aus_x!);
  }

  if (!ok) return null;

  const ref = rounds[0];
  return {
    pattern_id: p.id,
    code: p.code,
    asset: p.asset,
    alvo: p.alvo,
    protecoes: p.protecoes,
    chance: realChance(p.alvo),
    referencia_mult: toMult(ref.crash_percent),
    referencia_round_id: ref.round_id,
  };
}

/**
 * Avalia vários padrões e retorna o primeiro que bateu (padrões já ordenados por
 * prioridade pelo chamador). Ignora um match cuja rodada de referência já disparou
 * (dedupe por `jaDisparados`: mapa pattern_id → último referencia_round_id).
 */
export function avaliarPadroes(
  rounds: CrashRound[],
  padroes: Pattern[],
  jaDisparados: Record<string, number> = {},
): SignalMatch | null {
  for (const p of padroes) {
    const m = matchPattern(rounds, p);
    if (m && jaDisparados[p.id] !== m.referencia_round_id) return m;
  }
  return null;
}

export interface CatalogStats {
  amostra: number;
  pct2x: number; // fração que deu ≥ 2×
  pct5x: number;
  pct10x: number;
  streakAbaixo2x: number; // sequência atual (mais recentes) abaixo de 2×
  media: number; // multiplicador médio
}

/** Estatística real do histórico (para o painel). rounds do mais novo ao mais antigo. */
export function catalogStats(rounds: CrashRound[]): CatalogStats {
  const amostra = rounds.length;
  if (amostra === 0) {
    return { amostra: 0, pct2x: 0, pct5x: 0, pct10x: 0, streakAbaixo2x: 0, media: 0 };
  }
  const mults = rounds.map((r) => toMult(r.crash_percent));
  const ge = (t: number) => mults.filter((m) => m >= t).length / amostra;
  let streak = 0;
  for (const m of mults) {
    if (m < 2) streak++;
    else break;
  }
  return {
    amostra,
    pct2x: ge(2),
    pct5x: ge(5),
    pct10x: ge(10),
    streakAbaixo2x: streak,
    media: mults.reduce((a, b) => a + b, 0) / amostra,
  };
}
