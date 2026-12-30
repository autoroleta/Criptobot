/**
 * Masaniello engine (deterministic). Controls ONLY the value of the next operation.
 *
 * B(n,k) = fraction of the final target bank needed with n operations left and k wins still needed,
 * for gross payout q (net profit per unit = q - 1):
 *   B(n,0) = 1                (target reached)
 *   B(n,k) = 0  when k > n    (plan lost: bank is allowed to reach zero)
 *   B(n,k) = (B(n-1,k-1) + (q-1)·B(n-1,k)) / q
 * Stake for current bank C:  s = C · (B(n-1,k-1) − B(n-1,k)) / (q · B(n,k))
 * After a win the bank becomes C·B(n-1,k-1)/B(n,k); after a loss C·B(n-1,k)/B(n,k).
 * Final bank when the goal is met = initial_bank / B(N,K), whatever the order of wins/losses.
 */
export type MasanielloStatus = 'active' | 'completed' | 'failed' | 'infeasible' | 'paused';
export const INFEASIBLE_MESSAGE = 'O plano Masaniello tornou-se matematicamente inviável com a banca e operações restantes.';
export const RECALC_NOTICE = 'Os próximos valores são recalculados conforme os resultados e podem mudar.';

export type MasanielloConfig = {
  initial_bank: number; total_operations: number;
  target_mode: 'count' | 'percent'; target_value: number;
  payout: number; min_stake: number; max_stake?: number | null;
};
export type MasanielloState = {
  initial_bank: number; current_bank: number; total_operations: number; operations_remaining: number;
  target_wins: number; wins_remaining: number; wins: number; losses: number; current_step: number;
  next_stake: number | null; status: MasanielloStatus; payout: number; min_stake: number; max_stake: number | null;
  min_applied?: boolean; reason?: string | null;
};

const cents = (v: number) => Math.round(v * 100) / 100;

export function targetWins(total: number, mode: 'count' | 'percent', value: number): number {
  return mode === 'percent' ? Math.ceil((total * value) / 100 - 1e-9) : Math.round(value);
}

/** B table, B[n][k] for n=0..N, k=0..K. */
export function masanielloTable(N: number, K: number, q: number): number[][] {
  const B = Array.from({ length: N + 1 }, () => new Array<number>(K + 1).fill(0));
  for (let n = 0; n <= N; n++) {
    B[n][0] = 1;
    for (let k = 1; k <= Math.min(n, K); k++) B[n][k] = (B[n - 1][k - 1] + (q - 1) * B[n - 1][k]) / q;
  }
  return B;
}

/** Gross target bank if every remaining step goes to plan. */
export function targetBank(c: MasanielloConfig): number | null {
  const K = targetWins(c.total_operations, c.target_mode, c.target_value);
  if (c.payout <= 1 || K < 1 || K > c.total_operations) return null;
  return cents(c.initial_bank / masanielloTable(c.total_operations, K, c.payout)[c.total_operations][K]);
}

export function validateConfig(c: MasanielloConfig): string[] {
  const e: string[] = [];
  const K = targetWins(c.total_operations, c.target_mode, c.target_value);
  if (!(c.initial_bank > 0)) e.push('Informe a banca destinada ao Masaniello.');
  if (!Number.isInteger(c.total_operations) || c.total_operations < 1 || c.total_operations > 200) e.push('Quantidade de operações deve ser de 1 a 200.');
  if (K < 1 || K > c.total_operations) e.push('A meta de acertos precisa ficar entre 1 e o total de operações.');
  if (!(c.payout > 1)) e.push('Esta estratégia não tem payout que gere lucro num acerto.');
  if (!(c.min_stake > 0)) e.push('Stake mínima deve ser maior que zero.');
  if (c.max_stake != null && c.max_stake < c.min_stake) e.push('Stake máxima não pode ser menor que a mínima.');
  return e;
}

/**
 * Core stake. Future steps use qRef; the current step uses qNow (payout of the operation about to run).
 * With Bw = B_ref(n-1,k-1), Bl = B_ref(n-1,k) and Bn = (Bw + (qNow-1)·Bl)/qNow: stake = C·(Bw − Bl)/(qNow·Bn).
 * A win then lands exactly on the win path and a loss on the loss path, so the payout may change every round.
 */
export function masanielloStake(bank: number, n: number, k: number, qRef: number, qNow: number | null | undefined, min: number, max: number | null):
  { stake: number | null; status: MasanielloStatus; reason: string | null; min_applied: boolean } {
  const q = qNow ?? qRef;
  if (k <= 0) return { stake: null, status: 'completed', reason: null, min_applied: false };
  if (k > n || bank <= 0) return { stake: null, status: 'failed', reason: 'Meta não pode mais ser atingida.', min_applied: false };
  if (!(qRef > 1) || !(q > 1)) return { stake: null, status: 'infeasible', reason: INFEASIBLE_MESSAGE, min_applied: false };
  const B = masanielloTable(n - 1, k, qRef);
  const bw = B[n - 1][k - 1], bl = B[n - 1][k], bn = (bw + (q - 1) * bl) / q;
  const raw = (bank * (bw - bl)) / (q * bn);
  if (!Number.isFinite(raw) || raw <= 0) return { stake: null, status: 'infeasible', reason: INFEASIBLE_MESSAGE, min_applied: false };
  let stake = cents(raw), min_applied = false;
  if (stake < min) { stake = min; min_applied = true; }
  if (stake > bank + 1e-9 || (max != null && stake > max + 1e-9)) return { stake: null, status: 'infeasible', reason: INFEASIBLE_MESSAGE, min_applied };
  return { stake, status: 'active', reason: null, min_applied };
}

/** Applies every safety gate. Returns the next stake or marks the state infeasible/completed/failed. */
export function computeNext(s: MasanielloState, qNow?: number | null): MasanielloState {
  const r = masanielloStake(s.current_bank, s.operations_remaining, s.wins_remaining, s.payout, qNow, s.min_stake, s.max_stake);
  const status = r.status === 'active' && s.status === 'paused' ? 'paused' : r.status;
  return { ...s, next_stake: r.stake, reason: r.reason, min_applied: r.min_applied, status };
}

/** Global plan reference payout: user value, else the lowest payout among the strategies it covers. */
export function globalReferencePayout(payouts: (number | null | undefined)[], override?: number | null): number | null {
  if (override != null && override > 1) return override;
  const valid = payouts.filter((p): p is number => p != null && p > 1);
  return valid.length ? Math.min(...valid) : null;
}

export function startPlan(c: MasanielloConfig): MasanielloState {
  const K = targetWins(c.total_operations, c.target_mode, c.target_value);
  return computeNext({
    initial_bank: c.initial_bank, current_bank: c.initial_bank, total_operations: c.total_operations, operations_remaining: c.total_operations,
    target_wins: K, wins_remaining: K, wins: 0, losses: 0, current_step: 0, next_stake: null, status: 'active',
    payout: c.payout, min_stake: c.min_stake, max_stake: c.max_stake ?? null,
  });
}

export type OperationEventKind = 'entrada' | 'gale' | 'red' | 'ciclo' | 'green' | 'loss_completo';

/** Only the final GREEN or LOSS of an operation consolidates; gales/cycles never recalc. `pnl` = realized result of the whole operation. */
export function applyOperationEvent(s: MasanielloState, kind: OperationEventKind, pnl = 0, nextPayout?: number | null): MasanielloState {
  if (kind !== 'green' && kind !== 'loss_completo') return s;
  if (s.status !== 'active') return s;
  const won = kind === 'green';
  return computeNext({
    ...s, current_bank: cents(s.current_bank + pnl), operations_remaining: s.operations_remaining - 1,
    wins: s.wins + (won ? 1 : 0), losses: s.losses + (won ? 0 : 1), wins_remaining: s.wins_remaining - (won ? 1 : 0), current_step: s.current_step + 1,
  }, nextPayout);
}

/** Ideal-path simulation (pnl = stake·(q−1) on win, −stake on loss) for the first steps. */
export function simulate(c: MasanielloConfig, outcomes: boolean[]): { step: number; stake: number | null; result: 'win' | 'loss'; bank: number; status: MasanielloStatus }[] {
  let s = startPlan(c);
  return outcomes.map((won, i) => {
    const stake = s.next_stake;
    if (stake == null) return { step: i + 1, stake: null, result: won ? 'win' : 'loss', bank: s.current_bank, status: s.status };
    s = applyOperationEvent(s, won ? 'green' : 'loss_completo', won ? stake * (c.payout - 1) : -stake);
    return { step: i + 1, stake, result: won ? 'win' : 'loss', bank: s.current_bank, status: s.status };
  });
}

// ---------- Payout ----------
type Item = { key?: string; numbers?: number[] | null; chips?: number | null };
const GROSS_BY_COVERAGE: Record<number, number> = { 1: 36, 2: 18, 3: 12, 4: 9, 6: 6, 12: 3, 18: 2 };
const rng = (a: number, b: number, s = 1) => { const r: number[] = []; for (let i = a; i <= b; i += s) r.push(i); return r; };
const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
/** Outside bets have no numbers in the key; map them to the numbers they cover. */
const OUTSIDE: Record<string, number[]> = {
  vermelho: RED, red: RED, preto: rng(1, 36).filter((n) => !RED.includes(n)), black: rng(1, 36).filter((n) => !RED.includes(n)),
  par: rng(2, 36, 2), even: rng(2, 36, 2), impar: rng(1, 35, 2), odd: rng(1, 35, 2),
  baixo: rng(1, 18), low: rng(1, 18), alto: rng(19, 36), high: rng(19, 36),
  duzia_1: rng(1, 12), '1a_duzia': rng(1, 12), duzia_2: rng(13, 24), '2a_duzia': rng(13, 24), duzia_3: rng(25, 36), '3a_duzia': rng(25, 36),
  coluna_1: rng(1, 34, 3), coluna_2: rng(2, 35, 3), coluna_3: rng(3, 36, 3),
};

/** Covered numbers: explicit numbers, else derived from the key (number:N, choice:zero, choice:<kind>:a_b_c). */
export function itemNumbers(item: Item): number[] | null {
  if (item.numbers?.length) return [...new Set(item.numbers)];
  const k = item.key ?? '';
  if (/^number:\d+$/.test(k)) return [Number(k.split(':')[1])];
  if (k === 'choice:zero') return [0];
  const outside = OUTSIDE[k.replace(/^choice:/, '')];
  if (outside) return outside;
  if (/^choice:[a-z_]+:\d+(_\d+)*$/.test(k)) return [...new Set(k.split(':')[2].split('_').map(Number))];
  return null;
}

/** Gross payout of one bet item by covered numbers (base table payout; promotional multipliers such as Mega Roulette are never used). */
export const isMegaRouletteTable = (t: string) => /mega.*roulette/i.test(t);

export function itemGrossPayout(item: Item, mega = false): number | null {
  const n = itemNumbers(item)?.length ?? 0;
  if (n === 1 && mega) return 30; // Mega Roulette pays a single number 29:1
  return GROSS_BY_COVERAGE[n] ?? null;
}

/**
 * Conservative gross payout of an operation: for every covered number, the return of all items containing it
 * (overlaps add up) divided by total chips; the minimum over covered numbers. Returns null when unknown.
 */
export function resolveStrategyPayout(strategy: { bet_items?: Item[] | null; table_names?: string[] | null }): { gross: number; net: number } | null {
  const mega = (strategy.table_names ?? []).some(isMegaRouletteTable);
  const items = (strategy.bet_items ?? []).filter(Boolean);
  if (!items.length) return null;
  const ret = new Map<number, number>();
  let total = 0;
  for (const it of items) {
    const nums = itemNumbers(it), g = itemGrossPayout(it, mega);
    if (!nums || g == null || nums.some((x) => x < 0 || x > 36)) return null;
    const c = Math.max(1, Math.round(Number(it.chips ?? 1)));
    total += c;
    for (const x of nums) ret.set(x, (ret.get(x) ?? 0) + g * c);
  }
  const gross = Math.round((Math.min(...ret.values()) / total) * 10000) / 10000;
  return { gross, net: Math.round((gross - 1) * 10000) / 10000 };
}

/** Individual Masaniello overrides everything; global applies only to strategies without an individual override. */
export function resolveMasanielloScope(input: { individual?: { enabled: boolean; mode: string } | null; global?: { enabled: boolean; mode: string } | null; ownManagement: boolean }): 'individual' | 'global' | null {
  const ind = input.individual?.enabled ? input.individual.mode : null;
  if (ind === 'masaniello') return 'individual';
  if (ind && ind !== 'default') return null;
  if (input.ownManagement) return null;
  return input.global?.enabled && input.global.mode === 'masaniello' ? 'global' : null;
}
