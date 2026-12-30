import { numbersForBetChoice, payoutForBetChoice } from './rouletteBets.ts';

export type NativeFrame = Record<string, unknown>;
export type NativePhase = 'connecting' | 'cleaning' | 'activating' | 'waiting_on_table' | 'sending' | 'accepted' | 'queued' | 'waiting_result' | 'completed' | 'failed';

export function parseNativeFrame(raw: unknown): NativeFrame | null {
  try {
    let text: string;
    if (typeof raw === 'string') text = raw;
    else if (Object.prototype.toString.call(raw) === '[object ArrayBuffer]') text = new TextDecoder().decode(raw as ArrayBuffer);
    else if (ArrayBuffer.isView(raw)) text = new TextDecoder().decode(raw);
    else return null;
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value as NativeFrame : null;
  } catch { return null; }
}

/** Reads only explicit window flags; never guesses from timing. */
export function bettingWindowState(frame: NativeFrame): boolean | null {
  for (const key of ['betsOpen', 'bettingOpen', 'betOpen', 'windowOpen', 'canBet', 'open']) {
    if (typeof frame[key] === 'boolean') return frame[key] as boolean;
  }
  for (const key of ['window', 'betWindow', 'tableState', 'state', 'phase', 'gameState']) {
    const v = frame[key];
    if (typeof v !== 'string') continue;
    const s = v.toLowerCase().replace(/[^a-z]/g, '');
    if (['betsopen', 'open', 'opened', 'betting', 'aberta', 'aberto'].includes(s)) return true;
    if (['betsclosed', 'closed', 'close', 'fechada', 'fechado', 'spinning', 'result', 'noMoreBets'.toLowerCase()].includes(s)) return false;
  }
  return null;
}

/** Explicit pre-acceptance refusal: the account was switched out of the table. */
export function isNotInOperation(frame: NativeFrame): boolean {
  if (frame.ok === true) return false;
  const text = [frame.error, frame.reason, frame.message].filter(v => typeof v === 'string').join(' ').toLowerCase();
  return /n[aã]o est[aá] em opera[cç][aã]o|not in operation/.test(text);
}

export class NativeBetSocket {
  phase: NativePhase = 'connecting';
  accepted = false;
  betSent = false;
  resultReceived = false;
  finished = false;
  received = 0;
  discardedBetFrames = 0;
  readonly types: Record<string, number> = {};
  readonly inbox: NativeFrame[] = [];
  private wake: (() => void) | null = null;
  private closed: Error | null = null;
  closeCode: number | null = null;
  closeReason: string | null = null;
  /** Explicit betting-window state reported by the service; null = never reported. */
  windowOpen: boolean | null = null;
  windowSeenAt = 0;
  lastStatusAt = 0;
  statusSample: string[] | null = null;
  readonly windowChanges: { open: boolean; at: string }[] = [];
  private statusWake: (() => void) | null = null;
  /** Raw provider payout and confirmed balance of the previous settled bet on this
   *  same table connection. 1win's service reports payout cumulatively per
   *  connection, so a handed-off stage must subtract it. Kept across prepareNextBet. */
  payoutBase: number | null = null;
  balanceBase: number | null = null;
  /** Identity of this table connection and the previous bet settled on it. */
  readonly connectionId = crypto.randomUUID();
  settledOnConnection = 0;
  prevBetId: string | null = null;
  prevRoundId: string | null = null;

  /** Waits for an explicitly reported open window. Returns false on timeout/unknown. */
  async waitWindowOpen(timeout: number): Promise<boolean> {
    const until = Date.now() + timeout;
    while (this.windowOpen !== true) {
      if (this.closed) throw this.closed;
      const remaining = until - Date.now();
      if (remaining <= 0) return false;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => { this.statusWake = null; resolve(); }, remaining);
        this.statusWake = () => { clearTimeout(timer); this.statusWake = null; resolve(); };
      });
    }
    return true;
  }

  constructor(readonly socket: WebSocket, public betId: string) {
    socket.addEventListener('message', event => {
      const frame = parseNativeFrame(event.data);
      this.received++;
      if (!frame) { this.discardedBetFrames++; return; }
      const type = typeof frame.type === 'string' ? frame.type : 'ack';
      this.types[type] = (this.types[type] ?? 0) + 1;
      if (type === 'status') {
        const window = bettingWindowState(frame);
        this.lastStatusAt = Date.now();
        if (window !== null) {
          if (window !== this.windowOpen) this.windowChanges.push({ open: window, at: new Date().toISOString() });
          if (this.windowChanges.length > 20) this.windowChanges.shift();
          this.windowOpen = window;
          this.windowSeenAt = Date.now();
          this.statusWake?.();
        }
        if (!this.statusSample) this.statusSample = Object.keys(frame).slice(0, 40);
      }
      // Status can confirm the table, but cannot settle an already placed wager.
      if (type === 'status' && this.phase !== 'waiting_on_table') return;
      this.inbox.push(frame);
      if (this.inbox.length > 100) this.inbox.shift();
      this.wake?.();
    });
    socket.addEventListener('close', event => {
      this.closeCode = typeof event.code === 'number' ? event.code : null;
      this.closeReason = typeof event.reason === 'string' ? event.reason.slice(0, 120) : null;
      this.closed = new Error(this.accepted && !this.resultReceived ? 'result_pending_connection_closed' : 'connection_lost');
      this.wake?.();
    });
    socket.addEventListener('error', () => {
      this.closed = new Error(this.accepted && !this.resultReceived ? 'result_pending_connection_closed' : 'connection_lost');
      this.wake?.();
    });
  }

  async open(timeout = 15_000): Promise<void> {
    if (this.socket.readyState === WebSocket.OPEN) return;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => { cleanup(); reject(new Error('connection_timeout')); }, timeout);
      const success = () => { cleanup(); resolve(); };
      const failure = () => { cleanup(); reject(this.closed ?? new Error('connection_lost')); };
      const cleanup = () => {
        clearTimeout(timer);
        this.socket.removeEventListener('open', success);
        this.socket.removeEventListener('close', failure);
        this.socket.removeEventListener('error', failure);
      };
      this.socket.addEventListener('open', success);
      this.socket.addEventListener('close', failure);
      this.socket.addEventListener('error', failure);
    });
  }

  send(frame: NativeFrame): void {
    if (this.socket.readyState !== WebSocket.OPEN) throw new Error('connection_lost');
    this.socket.send(JSON.stringify(frame));
  }

  async wait(predicate: (frame: NativeFrame) => boolean, timeout: number, label: string): Promise<NativeFrame> {
    const until = Date.now() + timeout;
    for (;;) {
      const index = this.inbox.findIndex(predicate);
      if (index >= 0) return this.inbox.splice(index, 1)[0];
      if (this.closed) throw this.closed;
      const remaining = until - Date.now();
      if (remaining <= 0) throw new Error(label);
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => { this.wake = null; resolve(); }, remaining);
        this.wake = () => { clearTimeout(timer); this.wake = null; resolve(); };
      });
    }
  }

  /** Reuse a still-open table connection for the next stage's own bet. */
  prepareNextBet(): void {
    this.phase = 'activating';
    this.accepted = false;
    this.betSent = false;
    this.resultReceived = false;
    this.finished = false;
    this.inbox.length = 0;
  }

  finish(): boolean {
    if (this.finished) return false;
    this.finished = true;
    return true;
  }
}
const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * 1win's service reports `payout` cumulatively per table connection. When a stage
 * reuses the previous stage's connection, the per-bet payout is the difference to
 * the previous raw payout, and it is accepted only when the confirmed 1win balance
 * moved by exactly that amount. Otherwise the raw value is kept (and settlement
 * safeguards decide), so nothing is ever estimated.
 */
export function perBetPayout(raw: number | null, payoutBase: number | null, balanceBase: number | null, balance: number | null):
  { payout: number | null; normalized: boolean } {
  if (raw == null || payoutBase == null || balanceBase == null || balance == null) return { payout: raw, normalized: false };
  const delta = cents(raw - payoutBase);
  const moved = cents(balance - balanceBase);
  if (delta === moved && cents(raw) !== moved) return { payout: delta, normalized: true };
  return { payout: raw, normalized: false };
}

export type ImpliedZeroLeg = { selection?: unknown; chips?: unknown; chip_value?: unknown };
export type ImpliedZeroInput = {
  frame: NativeFrame; betId: string; chipValue: number; totalStake: number; legs: ImpliedZeroLeg[];
  payoutBase: number | null; balanceBase: number | null; balance: number | null;
  prevBetId: string | null; prevRoundId: string | null;
};
export type ImpliedZeroDecision = { payout: number | null; reason: string; payoutField: 'explicit_null' | 'absent' | 'numeric' };

/** Every net result the sent legs can produce on a European wheel; null when any leg is unknown. */
export function feasibleNets(legs: ImpliedZeroLeg[], chipValue: number): Set<number> | null {
  if (!legs.length) return null;
  const parsed: { numbers: number[]; mult: number; stake: number }[] = [];
  let total = 0;
  for (const leg of legs) {
    const numbers = typeof leg.selection === 'string' ? numbersForBetChoice(leg.selection) : null;
    const mult = typeof leg.selection === 'string' ? payoutForBetChoice(leg.selection) : null;
    const chips = Number(leg.chips);
    if (!numbers || !mult || !Number.isInteger(chips) || chips < 1) return null;
    const stake = cents(chips * chipValue);
    parsed.push({ numbers, mult, stake });
    total = cents(total + stake);
  }
  const nets = new Set<number>();
  for (let n = 0; n <= 36; n++) {
    const gross = parsed.reduce((sum, leg) => sum + (leg.numbers.includes(n) ? leg.stake * leg.mult : 0), 0);
    nets.add(cents(gross - total));
  }
  return nets;
}

/**
 * Strict, proven incident format only: on a reused connection whose previous bet was
 * settled with a numeric cumulative payout, 1win sent an explicit `payout: null` with
 * `result: "loss"` for the exact bet ID and a new round. The implied cumulative total 0
 * is accepted only if the balance read right after this result moved from the balance
 * read right after the previous result by exactly that non-zero amount, and that amount
 * is a net result the sent legs can actually produce. Anything else returns null
 * (manual review). Never reads the public feed number.
 */
export function impliedZeroPayout(i: ImpliedZeroInput): ImpliedZeroDecision {
  const f = i.frame;
  const has = Object.prototype.hasOwnProperty.call(f, 'payout');
  const payoutField = !has ? 'absent' : f.payout === null ? 'explicit_null' : 'numeric';
  const no = (reason: string): ImpliedZeroDecision => ({ payout: null, reason, payoutField });
  if (payoutField !== 'explicit_null') return no(payoutField === 'absent' ? 'payout_absent_treated_as_failure' : 'payout_present');
  if (f.type !== 'betResult' || f.id !== i.betId || f.ok !== true) return no('frame_not_exact_bet_result');
  if (f.result !== 'loss') return no('label_not_loss');
  if (f.crash != null) return no('crash_reported');
  if (typeof f.roundId !== 'string' || !f.roundId) return no('round_missing');
  if (!i.prevBetId || i.prevBetId === i.betId || !i.prevRoundId) return no('no_previous_bet_on_connection');
  if (f.roundId === i.prevRoundId) return no('same_round_as_previous');
  if (typeof f.stake !== 'number' || (cents(f.stake) !== cents(i.chipValue) && cents(f.stake) !== cents(i.totalStake))) return no('stake_format_mismatch');
  if (i.payoutBase == null || i.balanceBase == null || i.balance == null) return no('connection_total_or_balance_missing');
  const implied = cents(0 - i.payoutBase);
  if (implied === 0) return no('implied_zero_net_unproven');
  if (cents(i.balance - i.balanceBase) !== implied) return no('balance_not_correlated');
  const nets = feasibleNets(i.legs, i.chipValue);
  if (!nets) return no('legs_unknown');
  if (!nets.has(implied)) return no('net_not_feasible_for_legs');
  return { payout: implied, reason: 'implied_zero_cumulative_balance_proven', payoutField };
}

/** Resolves on the next BetSVC frame with `event: "timer"` and `timerValid: true`
 *  on this connection (the real start of the betting window, which precedes
 *  `betsopen`), or after `timeout` ms (safety fallback). Returns true if it arrived. */
export function waitBetsOpen(socket: WebSocket | null, timeout = 20_000, closedFallbackMs = 2500): Promise<boolean> {
  if (!socket || socket.readyState !== WebSocket.OPEN) return new Promise(r => setTimeout(() => r(false), closedFallbackMs));
  return new Promise<boolean>((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      socket.removeEventListener('message', onMessage);
      socket.removeEventListener('close', onClose);
      resolve(ok);
    };
    const onMessage = (event: MessageEvent) => {
      const frame = parseNativeFrame(event.data);
      if (frame && frame.event === 'timer' && frame.timerValid === true) done(true);
    };
    const onClose = () => done(false);
    const timer = setTimeout(() => done(false), timeout);
    socket.addEventListener('message', onMessage);
    socket.addEventListener('close', onClose);
  });
}
