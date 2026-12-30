// Agrupamento de entradas do Crash em operações (entrada + gales) e métricas de exposição.

export type CrashOpRow = { id: string; strategy_id: string | null; strategy_name?: string | null; game: string; slot: number; gale_step: number; stake: number; auto_cash_out: number; crash: number; result: 'win' | 'loss'; profit: number; created_at: string };
export type StratLite = { id: string; game: string; stake: number; gales: number; gale_multiplier: number; slots: unknown[]; active: boolean; pending: Record<string, { step: number }> };
export type OpStatus = 'running' | 'won' | 'lost' | 'interrupted';
export type CrashOperationGroup = { key: string; strategy_id: string | null; strategy_name: string; game: string; slot: number; entries: CrashOpRow[]; status: OpStatus; profit: number; started_at: string };

/** Chave da operação: estratégias apagadas ficam com strategy_id nulo, então usa nome + jogo para não misturar operações diferentes. */
export const opKey = (o: { strategy_id: string | null; strategy_name?: string | null; game: string; slot?: number }) => `${o.strategy_id ?? `del:${o.strategy_name ?? ""}`}:${o.game}:${o.slot ?? 0}`;

/** Cada entrada (gale 0) abre uma operação; os gales seguintes do mesmo slot entram nela. */
export function groupCrashOperations(ops: CrashOpRow[], strats: StratLite[]): CrashOperationGroup[] {
  const asc = [...ops].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.gale_step - b.gale_step);
  const open = new Map<string, CrashOperationGroup>();
  const out: CrashOperationGroup[] = [];
  for (const o of asc) {
    const k = opKey(o);
    let g = open.get(k);
    if (!g || o.gale_step === 0) {
      g = { key: o.id, strategy_id: o.strategy_id, strategy_name: o.strategy_name ?? '—', game: o.game, slot: o.slot, entries: [], status: 'running', profit: 0, started_at: o.created_at };
      open.set(k, g); out.push(g);
    }
    g.entries.push(o);
    g.profit = +(g.profit + Number(o.profit)).toFixed(2);
  }
  const byId = new Map(strats.map((s) => [s.id, s]));
  for (const g of out) {
    const last = g.entries[g.entries.length - 1];
    const s = g.strategy_id ? byId.get(g.strategy_id) : undefined;
    const isLatest = open.get(opKey(g.entries[0])) === g;
    if (last.result === 'win') g.status = 'won';
    else if (s && last.gale_step >= s.gales) g.status = 'lost';
    else if (isLatest && s?.pending?.[String(g.slot)]) g.status = 'running';
    else if (!s) g.status = 'lost';
    else g.status = 'interrupted';
  }
  return out.reverse();
}

/** Custo total de uma estratégia se perder todas as etapas (todos os slots). */
export const strategyExposure = (s: Pick<StratLite, 'stake' | 'gales' | 'gale_multiplier' | 'slots'>) => {
  let t = 0;
  for (let k = 0; k <= s.gales; k++) t += Number(s.stake) * Number(s.gale_multiplier) ** k;
  return +(t * Math.max(1, s.slots.length)).toFixed(2);
};

/** Uma operação por jogo de cada vez: soma, por jogo, a pior estratégia ativa. */
export function maxProjectedExposure(strats: StratLite[]) {
  const perGame = new Map<string, number>();
  for (const s of strats) if (s.active) perGame.set(s.game, Math.max(perGame.get(s.game) ?? 0, strategyExposure(s)));
  return +[...perGame.values()].reduce((a, b) => a + b, 0).toFixed(2);
}

export const riskLevel = (pct: number) => (pct < 10 ? 'Baixo' : pct < 25 ? 'Moderado' : 'Alto');
