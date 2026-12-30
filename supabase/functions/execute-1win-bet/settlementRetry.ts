// Settlement RPCs lock the queue row and return {duplicate:true} once settled,
// so re-calling them with the same signal/bet is safe. Retry only transient
// database timeouts; any business refusal goes to the recovery sweeper.
export const SETTLEMENT_RETRY_DELAYS_MS = [300, 800];

export function isTransientSettlementError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '57014') return true;
  const msg = (error.message ?? '').toLowerCase();
  return msg.includes('statement timeout') || msg.includes('canceling statement')
    || msg.includes('timed out') || msg.includes('fetch failed') || msg.includes('connection reset');
}
