import type { AutoMode } from '@/hooks/useAutoStrategies';

export type AutoRoletaBotSession = {
  mode: AutoMode;
  enabled: boolean;
  startedAt: string | null;
  startingBalance: number | null;
  stopReason: 'stop_win' | 'stop_loss' | 'insufficient_balance' | 'safety_error' | null;
  stoppedAt: string | null;
  stoppedBalance: number | null;
};

export function botSessionLimits(session: AutoRoletaBotSession | null, stopWin: number, stopLoss: number, nextBalance: number | null = null) {
  const preview = !session?.enabled;
  // An ended session's starting balance must never become the next session's target.
  const base = preview
    ? nextBalance != null && Number.isFinite(nextBalance) && nextBalance >= 0 ? nextBalance : null
    : session.startingBalance;
  return {
    base,
    preview,
    winTarget: base != null && stopWin > 0 ? Math.round((base + stopWin) * 100) / 100 : null,
    lossFloor: base != null && stopLoss > 0 ? Math.round((base - stopLoss) * 100) / 100 : null,
    pausedByLimit: Boolean(session?.stopReason && !session.enabled),
  };
}
