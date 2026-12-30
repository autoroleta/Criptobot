/**
 * Simulação de lucro das jogadas registradas.
 * Cálculo 100% local — não altera nada de pagamento, licença ou banco.
 *
 * Modelo:
 *  - o custo usa a quantidade real de fichas colocadas na mesa;
 *  - o retorno usa somente a ficha vencedora e já inclui a devolução dessa ficha;
 *  - dúzia/coluna seca progride 1x, 1,5x e 2,25x;
 *  - meia mesa progride 1x, 2x e 4x;
 *  - apostas em números usam uma ficha por casa coberta;
 *  - a IA de Ausência cobre 24 números (como 2 dúzias) e progride 1x, 1,5x e 2,25x;
 *  - green recebe o retorno bruto padrão do tipo de aposta;
 *  - red consome as 3 tentativas.
 */

export type BetAreaKey =
  | 'meia_mesa'
  | 'duzia_coluna_seca'
  | 'duzia_coluna_dupla'
  | 'numeros_exatos_vizinhos'
  | 'ia_ausencia'
  | 'ia_neural'
  | 'frios30'
  | string;

interface BetProfile {
  /** Quantas fichas são colocadas na mesa em cada tentativa. */
  stakeUnits: number;
  /** Retorno bruto de uma única ficha vencedora, incluindo a ficha devolvida. */
  winningChipGrossReturn: number;
  /** Multiplicador aplicado sucessivamente nos gales. */
  galeMultiplier: number | null;
  /**
   * IA de Ausência: green fecha sempre em +12 fichas (36x da ficha vencedora
   * menos as 24 da entrada), red consome 24 fichas x (1 + 1,5 + 2,25).
   */
  ausenciaFlat?: boolean;
}

/**
 * As IAs não têm um tipo fixo de entrada: elas indicam coluna, dúzia, meia mesa
 * ou números. O rótulo da entrada define qual pagamento usar.
 */
function areaFromLabel(betLabel: string | null | undefined): string | null {
  if (!betLabel) return null;
  const l = betLabel
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  // Ausência genuína: o rótulo fala de atrasados/ausência.
  if (l.includes('ausencia') || l.includes('atrasad')) return 'ia_ausencia';
  if (l.includes('coluna') || l.includes('duzia')) {
    return /(\+|e )/.test(l) && (l.match(/coluna|duzia/g)?.length ?? 0) > 1
      ? 'duzia_coluna_dupla'
      : 'duzia_coluna_seca';
  }
  if (
    l.includes('meia mesa') ||
    l.includes('metade') ||
    l.includes('baixo') ||
    l.includes('alto') ||
    l.includes('1-18') ||
    l.includes('19-36')
  ) {
    return 'meia_mesa';
  }
  if (l.includes('vermelh') || l.includes('preto') || l.includes('par') || l.includes('impar')) {
    return 'meia_mesa';
  }
  // Rótulos de números soltos ("Predição Neural Pro", "Números 1, 7, 15 e 27",
  // "... vizinho"): a quantidade real de fichas gravada define a cobertura.
  if (
    l.includes('numero') ||
    l.includes('predicao') ||
    l.includes('neural') ||
    l.includes('vizinho')
  ) {
    return 'numeros';
  }
  return null;
}

/**
 * O rótulo da entrada é a fonte real do que foi apostado na mesa.
 * Se o rótulo diz "1ª Dúzia + 2ª Dúzia", a entrada é dupla mesmo que a área
 * gravada tenha ficado como números.
 */
export function resolveBetArea(
  betArea: string | null | undefined,
  betLabel?: string | null,
): string | null {
  const fromLabel = areaFromLabel(betLabel);
  if (!fromLabel) return betArea ?? null;
  if (fromLabel === 'numeros') {
    const isAi = betArea === 'ia_neural' || betArea === 'ia_ausencia';
    return isAi || !betArea ? 'numeros' : betArea;
  }
  return fromLabel;
}

/**
 * Quantidade real de fichas colocadas na mesa:
 *  - números: uma ficha por casa coberta;
 *  - dúzia/coluna/cor/par-ímpar/alto-baixo: uma ficha por seleção externa.
 */
export function effectiveChipCount(
  betArea: string | null | undefined,
  betLabel: string | null | undefined,
  numbersCount?: number | null,
  storedChipCount?: number | null,
): number {
  const resolved = resolveBetArea(betArea, betLabel);
  switch (resolved) {
    case 'duzia_coluna_seca':
    case 'meia_mesa':
    case 'bacbo':
      return 1;
    case 'duzia_coluna_dupla':
      return 2;
    default:
      return numbersCount && numbersCount > 0 ? numbersCount : storedChipCount ?? 0;
  }
}

function betProfile(
  betArea: string | null | undefined,
  chipCount: number,
  betLabel?: string | null,
): BetProfile | null {
  if (!betArea) return null;
  const resolved = resolveBetArea(betArea, betLabel) ?? betArea;
  switch (resolved) {
    case 'duzia_coluna_seca':
      return { stakeUnits: 1, winningChipGrossReturn: 3, galeMultiplier: 1.5 };
    case 'duzia_coluna_dupla':
      return { stakeUnits: 2, winningChipGrossReturn: 3, galeMultiplier: 3 };
    case 'meia_mesa':
      return { stakeUnits: 1, winningChipGrossReturn: 2, galeMultiplier: 2 };
    case 'bacbo':
      // Banker/Player pagam 1:1; empate com proteção é green sem consumir tentativa.
      return { stakeUnits: 1, winningChipGrossReturn: 2, galeMultiplier: 2 };
    case 'ia_ausencia':
      // IA de Ausência cobre 24 números. Green = +12 fichas líquidas em
      // qualquer tentativa; red = 24 fichas na progressão 1x, 1,5x e 2,25x.
      return { stakeUnits: 24, winningChipGrossReturn: 36, galeMultiplier: 1.5, ausenciaFlat: true };
    case 'numeros':
    case 'numeros_exatos_vizinhos':
    case 'ia_neural':
    case 'frios30':
      // Aposta em casas: ficha fixa por casa em todas as tentativas (sem gale).
      return chipCount > 0
        ? { stakeUnits: chipCount, winningChipGrossReturn: 36, galeMultiplier: 1 }
        : null;
    default:
      return null;
  }
}

/** Pagamento bruto de uma ficha vencedora. Mantido para consumidores existentes. */
export function grossReturnUnits(betArea: string | null | undefined): number | null {
  return betProfile(betArea, 1)?.winningChipGrossReturn ?? null;
}

export interface SimulablePlay {
  result: 'green' | 'red';
  attempt: number | null;
  betArea: string | null;
  betLabel?: string | null;
  chipCount: number | null;
}

export interface PlayProfit {
  /** total apostado nas tentativas */
  cost: number;
  /** retorno bruto recebido (0 no red) */
  gross: number;
  /** gross - cost */
  profit: number;
}

const MAX_ATTEMPTS = 3;

/**
 * Multiplicadores por tentativa: o menor inteiro que ainda garante lucro
 * se o green sair naquela tentativa (m1 = 1).
 * gross(tentativa a) = payout × m_a > chips × (m_1 + … + m_a) = custo acumulado.
 * Se não for possível garantir lucro (fichas >= payout), usa aposta fixa (1,1,1).
 */
export function attemptMultipliers(payout: number, chips: number): number[] {
  const ms: number[] = [];
  let sum = 0;
  for (let a = 0; a < MAX_ATTEMPTS; a++) {
    const m =
      payout > chips ? Math.floor((chips * sum) / (payout - chips)) + 1 : 1;
    ms.push(m);
    sum += m;
  }
  return ms;
}

function profileMultipliers(profile: BetProfile): number[] {
  if (profile.galeMultiplier != null) {
    return Array.from(
      { length: MAX_ATTEMPTS },
      (_, index) => profile.galeMultiplier ** index,
    );
  }
  return attemptMultipliers(profile.winningChipGrossReturn, profile.stakeUnits);
}

/** Lucro de uma jogada. Retorna null quando faltam dados para simular. */
export function simulatePlay(play: SimulablePlay, chipValue: number): PlayProfit | null {
  const chips = play.chipCount ?? 0;
  const profile = betProfile(play.betArea, chips, play.betLabel);
  if (!profile || chipValue <= 0) return null;

  if (profile.ausenciaFlat) {
    // Green: 36x a ficha vencedora contra as 24 fichas da entrada -> +12 fichas.
    // Red: 24 fichas em cada tentativa na progressão 1x, 1,5x e 2,25x.
    if (play.result === 'green') {
      const cost = profile.stakeUnits * chipValue;
      const gross = profile.winningChipGrossReturn * chipValue;
      return { cost, gross, profit: gross - cost };
    }
    const cost = profile.stakeUnits * chipValue * (1 + 1.5 + 2.25);
    return { cost, gross: 0, profit: -cost };
  }

  const attempts =
    play.result === 'green'
      ? Math.min(MAX_ATTEMPTS, Math.max(1, play.attempt ?? 1))
      : MAX_ATTEMPTS;

  const ms = profileMultipliers(profile);
  const cost = profile.stakeUnits * chipValue * ms.slice(0, attempts).reduce((s, m) => s + m, 0);
  // Só uma seleção/número vence. Ex.: 10 números × R$10 custam R$100;
  // uma ficha vencedora retorna 36 × R$10 = R$360, deixando R$260 líquidos.
  // Na dupla, 2 seleções × R$25 custam R$50; a vencedora retorna 3 × R$25 = R$75.
  const gross = play.result === 'green'
    ? profile.winningChipGrossReturn * ms[attempts - 1] * chipValue
    : 0;
  return { cost, gross, profit: gross - cost };
}

export interface ProfitSummary {
  /** jogadas que puderam ser simuladas */
  simulated: number;
  /** jogadas sem dados suficientes */
  skipped: number;
  invested: number;
  returned: number;
  profit: number;
  /** retorno sobre o investido, em % */
  roi: number;
}

export function simulateSet(plays: SimulablePlay[], chipValue: number): ProfitSummary {
  let simulated = 0;
  let skipped = 0;
  let invested = 0;
  let returned = 0;

  for (const p of plays) {
    const r = simulatePlay(p, chipValue);
    if (!r) {
      skipped++;
      continue;
    }
    simulated++;
    invested += r.cost;
    returned += r.gross;
  }

  const profit = returned - invested;
  return {
    simulated,
    skipped,
    invested,
    returned,
    profit,
    roi: invested > 0 ? (profit / invested) * 100 : 0,
  };
}

export const CHIP_PRESETS = [10, 25, 50, 100];

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
