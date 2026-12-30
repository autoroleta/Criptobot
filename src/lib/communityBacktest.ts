/**
 * Community strategy backtest. A line-by-line port of the server's Demo engine
 * (`process_iautobet_demo_result`), replayed over catalog rounds already stored in the database.
 *
 * Timing rule (same as the live engine): the round that CONFIRMS the pattern is never bet.
 * Confirmation at round N prepares the entry; the entry settles at N+1, G1 at N+2, and so on.
 * Payouts and the recovery factor come from the server's own SQL functions, never from this file.
 */
import { masanielloStake } from '@/lib/masaniello';

export type BtRound = { id: string; table: string; n: number; t: number; ext?: string | null; round?: string | null; at?: string };
export type BtItem = { key?: string; numbers?: number[] | null; chips?: number | null };
export type BtManagement =
  | { type: 'fixed_multiplier'; stake: number; gale_count: number; cycle_count: number; gale_multiplier: number; cycle_multiplier: number }
  | { type: 'real_loss_recovery'; stake: number; gale_count: number; cycle_count: number; recovery_target_profit: number }
  | { type: 'masaniello'; initial_bank: number; total_entries: number; target_wins: number; gale_count: number; cycle_count: number; min_stake: number; max_stake?: number | null; payout?: number | null };

export type BtInput = {
  snapshot: { reading_mode?: string; reading_count?: number; reading_items?: BtItem[]; bet_items?: BtItem[]; table_names?: string[]; config?: Record<string, unknown>; initial_balance?: number };
  management: BtManagement | null;
  rounds: BtRound[];
  payouts: Record<string, Record<string, number | null>>;
  recovery_factor?: number | null;
  strategy_payout?: number | null;
  initialBank?: number;
};

export type BtEntry = { table: string; signalRoundId: string; entryRoundId: string; stage: string; number: number; stake: number; profit: number; result: 'green' | 'draw' | 'red' };
export type BtResult = {
  rounds: number; tables: Record<string, { rounds: number; ext: string[]; first: string | null; last: string | null }>;
  first_round_at: string | null; last_round_at: string | null;
  signals: number; ignored_signals: number; entries: number; greens: number; draws: number; losses: number; hit_rate: number | null;
  by_gale: number[]; max_green_streak: number; max_loss_streak: number; blocked: number; unknown_keys: string[];
  management_type: string;
  financial: { initial_bank: number; final_bank: number; net: number; max_drawdown: number; total_staked: number; masaniello_series?: { completed: number; failed: number } };
  sample: BtEntry[];
};

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Same as SQL iautobet_round_chip. */
export const roundChip = (v: number) => r2(Math.max(0.1, Math.ceil(((v || 0) - 1e-9) / 0.1) * 0.1));
/** Same as SQL iautobet_item_chips. */
const itemChips = (i: BtItem) => (typeof i.chips === 'number' && Number.isInteger(i.chips) && i.chips >= 1 && i.chips <= 50 ? i.chips : 1);
const nums = (i: BtItem) => (Array.isArray(i.numbers) ? i.numbers.map(Number) : []);
const num = (v: unknown, d: number) => (v == null || v === '' || !Number.isFinite(Number(v)) ? d : Number(v));
const isZeroKey = (k: string) => k === 'number:0' || k === 'choice:zero';

/** Effective config = strategy config with the recommended management applied (as the import does). */
export function effectiveConfig(cfg: Record<string, unknown>, m: BtManagement | null): Record<string, unknown> {
  if (!m) return { ...cfg };
  if (m.type === 'masaniello') return { ...cfg, gale_count: m.gale_count, cycle_count: m.cycle_count, gale_multiplier: 1, cycle_multiplier: 1, zero_gale_multiplier: 1, zero_cycle_multiplier: 1, management_mode: 'masaniello' };
  return { ...cfg, ...m, management_mode: m.type };
}

type TState = { readProg: number; seqProg: number; pending: number | null; cycle: number; cycleBase: number | null; cycleZeroBase: number | null; lastT: number; carry: number; opPnl: number; signalId: string };

export function runBacktest(input: BtInput): BtResult {
  const s = input.snapshot; const tables = s.table_names ?? []; const items = (s.bet_items ?? []).filter((i) => i && typeof i === 'object');
  const reading = s.reading_items ?? []; const cfg = effectiveConfig(s.config ?? {}, input.management);
  const zp = cfg.zero_protection === true || cfg.zero_protection === 'true';
  const galeCount = Math.max(num(cfg.gale_count, 0), 0), galeMult = Math.max(num(cfg.gale_multiplier, 1), 1);
  const cycleCount = Math.max(num(cfg.cycle_count, 0), 0), cycleMult = Math.max(num(cfg.cycle_multiplier, 1), 1);
  const stake = num(cfg.stake, 1); const zeroStake = num(cfg.zero_stake, 0);
  const mode = String(cfg.management_mode ?? 'fixed_multiplier');
  const m = input.management;
  const masa = m?.type === 'masaniello' ? m : null;
  const masaQ = masa ? (masa.payout && masa.payout > 1 ? masa.payout : input.strategy_payout ?? null) : null;
  const totalChips = Math.max(items.reduce((a, i) => a + Math.max(num(i.chips, 1), 1), 0), 1);
  const initialBank = masa ? masa.initial_bank : input.initialBank ?? num(s.initial_balance, 1000);
  let mz = masa ? { bank: masa.initial_bank, n: masa.total_entries, k: masa.target_wins } : null;
  const series = { completed: 0, failed: 0 };

  const st: Record<string, TState> = {};
  const res: BtResult = { rounds: 0, tables: {}, first_round_at: null, last_round_at: null, signals: 0, ignored_signals: 0, entries: 0, greens: 0, draws: 0, losses: 0, hit_rate: null,
    by_gale: new Array(galeCount + 1).fill(0), max_green_streak: 0, max_loss_streak: 0, blocked: 0, unknown_keys: [], management_type: m?.type ?? 'strategy',
    financial: { initial_bank: initialBank, final_bank: initialBank, net: 0, max_drawdown: 0, total_staked: 0 }, sample: [] };
  let bank = initialBank, peak = initialBank, gStreak = 0, lStreak = 0;
  const unknown = new Set<string>();
  const outcome = (won: boolean) => {
    if (won) { gStreak++; lStreak = 0; res.max_green_streak = Math.max(res.max_green_streak, gStreak); }
    else { lStreak++; gStreak = 0; res.max_loss_streak = Math.max(res.max_loss_streak, lStreak); }
  };
  const resetOp = (x: TState) => { x.pending = null; x.readProg = 0; x.seqProg = 0; x.opPnl = 0; };

  for (const r of input.rounds) {
    if (!tables.includes(r.table)) continue;
    res.rounds++;
    const tb = (res.tables[r.table] ??= { rounds: 0, ext: [], first: null, last: null });
    tb.rounds++; if (r.ext && !tb.ext.includes(r.ext)) tb.ext.push(r.ext); tb.first ??= r.at ?? null; tb.last = r.at ?? tb.last;
    res.first_round_at ??= r.at ?? null; res.last_round_at = r.at ?? res.last_round_at;
    const x = (st[r.table] ??= { readProg: 0, seqProg: 0, pending: null, cycle: 0, cycleBase: null, cycleZeroBase: null, lastT: -Infinity, carry: 0, opPnl: 0, signalId: '' });

    if (x.pending != null) {
      if (r.t <= x.lastT) continue; // same guard as the live engine
      const gale = x.pending;
      const base = x.cycleBase ?? stake;
      const zeroBase = x.cycleZeroBase ?? (zeroStake > 0 ? zeroStake : Math.max(0.1, r2(base * 0.1)));
      let main: number | null = roundChip(base * galeMult ** gale);
      let zero = main;
      if (zp) zero = roundChip(zeroBase * Math.max(num(cfg.zero_gale_multiplier, galeMult), 1) ** gale);
      if (masa) {
        const q = masaQ;
        const k = mz && q ? masanielloStake(mz.bank, mz.n, mz.k, q, q, masa.min_stake, masa.max_stake ?? null) : null;
        if (k && k.status !== 'active' && mz) { // plan ended: count it and start a new series (like "Reiniciar série")
          if (k.status === 'completed') series.completed++; else series.failed++;
          mz = { bank: masa.initial_bank, n: masa.total_entries, k: masa.target_wins };
        }
        const k2 = mz && q ? masanielloStake(mz.bank, mz.n, mz.k, q, q, masa.min_stake, masa.max_stake ?? null) : null;
        main = k2?.status === 'active' && k2.stake ? roundChip(k2.stake / totalChips) : null;
      } else if (mode === 'real_loss_recovery') {
        const f = input.recovery_factor ?? null;
        if (f == null || f <= 0) main = null;
        else {
          const cum = x.carry + x.opPnl;
          if (cum >= 0) main = roundChip(stake);
          else {
            const zc = zp ? zero : 0; const req = -cum + Math.max(num(cfg.recovery_target_profit, 1), 0.01);
            let c = Math.max(0.1, Math.ceil(Math.round(((req + zc) / f) * 1e6) / 1e6 * 100) / 100); let i = 0;
            while (c * f - zc < req && i < 100) { c = r2(c + 0.01); i++; }
            main = c * f - zc < req ? null : r2(c);
          }
        }
      }
      if (main == null) { res.blocked++; resetOp(x); x.lastT = r.t; continue; }
      if (!zp) zero = main;
      let zeroUnits = 0, mainUnits = 0;
      for (const i of items) { if (isZeroKey(i.key ?? '')) zeroUnits += itemChips(i); else mainUnits += itemChips(i); }
      if (zp) zeroUnits = 1; else { mainUnits += zeroUnits; zeroUnits = 0; }
      const total = r2(main * mainUnits + zero * zeroUnits);
      let ret = 0;
      for (const i of items) {
        const key = i.key ?? ''; const pay = input.payouts[r.table]?.[key];
        if (pay == null) { unknown.add(key); continue; }
        let hit = nums(i).includes(r.n);
        if (zp && isZeroKey(key)) hit = false;
        if (hit) ret += main * pay * itemChips(i);
      }
      if (zp && r.n === 0) ret += zero * (input.payouts[r.table]?.['number:0'] ?? 36);
      const profit = r2(ret - total);
      const result = profit > 0 ? 'green' : profit === 0 ? 'draw' : 'red';
      bank = r2(bank + profit); peak = Math.max(peak, bank); res.financial.max_drawdown = Math.max(res.financial.max_drawdown, r2(peak - bank));
      res.financial.total_staked = r2(res.financial.total_staked + total);
      if (mz) { mz.bank = r2(mz.bank + profit); mz.n--; if (result === 'green') mz.k--; }
      const stage = gale === 0 ? 'entrada' : `gale${gale}`;
      if (res.sample.length < 30) res.sample.push({ table: r.table, signalRoundId: x.signalId, entryRoundId: r.id, stage, number: r.n, stake: total, profit, result });
      x.opPnl = r2(x.opPnl + profit); x.lastT = r.t;
      if (result !== 'red') {
        res.entries++; if (result === 'green') { res.greens++; res.by_gale[gale]++; outcome(true); } else res.draws++;
        x.cycle = 0; x.cycleBase = null; x.cycleZeroBase = null; x.carry = 0; resetOp(x);
      } else if (gale < galeCount) {
        x.pending = gale + 1;
      } else {
        res.entries++; res.losses++; outcome(false);
        const total2 = x.carry + x.opPnl;
        if (x.cycle < cycleCount) {
          x.cycleBase = roundChip(main * cycleMult); x.cycleZeroBase = roundChip(zero * Math.max(num(cfg.zero_cycle_multiplier, cycleMult), 1)); x.cycle++;
          x.carry = Math.min(total2, 0);
        } else { x.cycle = 0; x.cycleBase = null; x.cycleZeroBase = null; x.carry = 0; }
        resetOp(x);
      }
      continue;
    }

    // Reading the pattern (no bet on this round).
    let confirmed = false;
    if (s.reading_mode === 'repetition' || s.reading_mode === 'absence') {
      const all = new Set(reading.flatMap(nums)); const match = all.has(r.n);
      const p = s.reading_mode === 'repetition' ? (match ? x.readProg + 1 : 0) : (!match ? x.readProg + 1 : 0);
      confirmed = p >= num(s.reading_count, 1); x.readProg = confirmed ? 0 : p;
    } else {
      let p = x.seqProg;
      if (nums(reading[p] ?? {}).includes(r.n)) p++; else p = nums(reading[0] ?? {}).includes(r.n) ? 1 : 0;
      confirmed = p >= reading.length; x.seqProg = confirmed ? 0 : p;
    }
    x.lastT = r.t;
    if (confirmed) {
      res.signals++;
      if (Object.entries(st).some(([t, o]) => t !== r.table && o.pending != null)) { res.ignored_signals++; continue; }
      x.pending = 0; x.opPnl = 0; x.signalId = r.id;
    }
  }
  res.unknown_keys = [...unknown];
  res.hit_rate = res.greens + res.losses > 0 ? Math.round((res.greens / (res.greens + res.losses)) * 1000) / 10 : null;
  res.financial.final_bank = bank; res.financial.net = r2(bank - initialBank);
  if (masa) res.financial.masaniello_series = series;
  return res;
}
