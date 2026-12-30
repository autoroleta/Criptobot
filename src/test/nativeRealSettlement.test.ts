import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(`${process.cwd()}/${path}`, 'utf8');
const stage = read('drizzle/migrations/0091_fix_native_settlement_validation_and_exact_multichip.sql');
const settle = read('drizzle/migrations/0090_settle_native_real_strategy_bet.sql');
const balance = read('drizzle/migrations/0096_hold_native_gale_until_balance_verified.sql');
const payout = read('drizzle/migrations/0097_native_real_payout_reconciliation_guard.sql');
const realPayout = read('drizzle/migrations/0125_native_real_settlement_use_bookmaker_net_payout.sql');
const endpoint = read('supabase/functions/execute-1win-bet/index.ts');
const ingest = read('supabase/functions/ingest-roleta/index.ts');
const frozenManagement = read('drizzle/migrations/0107_freeze_native_real_management_per_operation.sql');
const pendingGuard = read('drizzle/migrations/0117_protect_pending_native_wagers_from_false_timeout.sql');
const managementPriority = read('drizzle/migrations/0118_prioritize_mode_global_management_for_automatic_strategies.sql');
const individualMirror = read('drizzle/migrations/0119_carry_individual_management_on_new_demo_to_real_mirrors.sql');
const recovery = read('drizzle/migrations/0130_recover_confirmed_native_real_results_without_new_bets.sql');
const multiLegRecovery = read('drizzle/migrations/0137_reconcile_native_multi_leg_stake_and_report_pending_reason.sql');
const unfunded = read('drizzle/migrations/0139_0139_order_unfunded_stage_locks_with_recovery.sql');
const feed = read('supabase/functions/ingest-roleta/index.ts');
const staleTimelines = read('drizzle/migrations/0141_close_superseded_real_timelines_without_wagers.sql');
const preserveAccepted = read('drizzle/migrations/0144_preserve_accepted_native_real_wager_on_manual_stop.sql');
const recoverStopped = read('drizzle/migrations/0145_reconcile_accepted_native_wager_after_manual_stop.sql');
const recoverTable = read('drizzle/migrations/0146_match_provider_roulette_to_internal_strategy_table_on_recovery.sql');
const protectStop = read('drizzle/migrations/0147_protect_accepted_real_stage_during_stop_and_auto_recover.sql');
const explicitRejection = read('drizzle/migrations/0148_finalize_explicit_native_provider_rejection.sql');
const supportedChipUnits = read('drizzle/migrations/0151_encode_native_real_stake_with_supported_chip_units.sql');
const recoverMultiChip = read('drizzle/migrations/0152_recover_multi_chip_native_real_result.sql');
const recoverWinWithoutNumber = read('drizzle/migrations/0157_native_win_without_number_settlement.sql');

describe('native Real settlement remains fail-closed', () => {
  it('ends a provider-rejected attempt only when the exact bet ID and negative acknowledgement are recorded', () => {
    expect(explicitRejection).toContain("l.phase IS DISTINCT FROM 'rejected'");
    expect(explicitRejection).toContain("q.gateway_result->>'accepted' IS DISTINCT FROM 'false'");
    expect(explicitRejection).toContain("f->>'id'=p_bet_id::text AND f->>'ok'='false'");
    expect(explicitRejection).toContain("ack_status='failed'");
    expect(explicitRejection).toContain('pending_stage=NULL,operation_id=NULL');
    expect(endpoint).toContain("db.rpc('finalize_rejected_iautobet_native_real_stage'");
    expect(ingest).toContain("rpc('finalize_rejected_iautobet_native_real_stage'");
    expect(endpoint).toContain('providerRejectedAfterQueue = true');
    expect(endpoint).toContain("outcome.error = 'provider_result_rejected'");
    expect(endpoint).toContain('terminalRejected: providerRejectedAfterQueue');
  });
  it('preserves accepted wagers on pause and stop; restores only a verified settled result without another bet', () => {
    expect(preserveAccepted).toContain('q.gateway_request_id IS NOT NULL AND q.acked_at IS NULL');
    expect(preserveAccepted).toContain('l.active');
    expect(preserveAccepted).toContain("CASE WHEN v_claimed THEN 'aviso' ELSE 'cancelada' END");
    expect(recoverStopped).toContain("q.gateway_result->>'betId' IS DISTINCT FROM q.gateway_request_id::text");
    expect(recoverStopped).toContain("NOT bs.enabled");
    expect(recoverStopped).toContain('public.recover_iautobet_native_real_bet(p_signal_id)');
    expect(recoverStopped).not.toContain('iautobet_real_stage_payload');
    expect(recoverTable).toContain("table_name=q.roulette AND operation_mode=''real'' FOR UPDATE");
    expect(protectStop).toContain('q.acked_at IS NULL AND q.gateway_result_at IS NULL');
    expect(protectStop).toContain("v_result->>''diagnostic''=''native_state_mismatch''");
  });
  it('closes only fully settled orphan timelines, preserving financial results and live wagers', () => {
    expect(staleTimelines).toContain("max(a.created_at)<clock_timestamp()-interval '10 minutes'");
    expect(staleTimelines).toContain('st.pending_stage IS NOT NULL');
    expect(staleTimelines).toContain('l.active');
    expect(staleTimelines).toContain('q.acked_at IS NULL');
    expect(staleTimelines).toContain("e.detail->>'native_bet_id'=q.gateway_request_id::text");
    expect(staleTimelines).toContain("'cancelada','Operação sem próxima tentativa registrada");
    expect(staleTimelines).not.toContain('UPDATE public.iautobet_strategy_executions');
    expect(feed).toContain("rpc('close_superseded_iautobet_real_timelines')");
  });
  it('closes an unfunded, unclaimed stage once without sending a wager or changing previous settlements', () => {
    // The account lock is taken before joining the table; an unfunded stage
    // releases that unclaimed lock, then closes before any claim or wager.
    const close = endpoint.indexOf("db.rpc('close_unfunded_iautobet_native_real_stage'");
    expect(endpoint.lastIndexOf('await releaseUnclaimedLock();', close)).toBeGreaterThan(endpoint.indexOf('const betId = crypto.randomUUID()'));
    expect(close).toBeLessThan(endpoint.indexOf("update({ gateway_request_id: betId"));
    expect(close).toBeLessThan(endpoint.indexOf('session.send(betFrame)'));
    expect(unfunded).toContain("q.gateway_request_id IS NOT NULL OR q.acked_at IS NOT NULL");
    expect(unfunded).toContain("a.last_balance IS DISTINCT FROM p_confirmed_balance");
    expect(unfunded).toContain("IF EXISTS (SELECT 1 FROM public.iautobet_native_execution_locks");
    expect(unfunded).toContain("ack_error='insufficient_balance'");
    expect(unfunded).toContain("'realized_profit',v_realized");
    expect(unfunded).toContain("pending_stage=NULL,operation_id=NULL");
    expect(unfunded.indexOf("operation_mode='real' FOR UPDATE")).toBeLessThan(unfunded.indexOf('WHERE signal_id=p_signal_id FOR UPDATE'));
    expect(unfunded).toContain("q.action IS DISTINCT FROM 'bet'");
  });
  it('freezes the management config when the Real operation opens', () => {
    expect(frozenManagement).toContain("operation_config=public.iautobet_effective_management_config(s.user_id,s.management_scope,s.config,''real'')");
    expect(frozenManagement).toContain('native_operation_start_anchor_missing');
    expect(settle).toContain('coalesce(st.operation_config,public.iautobet_effective_management_config');
  });
  it('prioritizes each mode global management for generated strategies while retaining manual scopes and frozen operations', () => {
    expect(managementPriority).toContain("p_origin='automatic' OR coalesce(p_management_scope,'individual')='global'");
    expect(managementPriority).toContain('iautobet_global_management_config(p_user_id,p_mode)');
    expect(managementPriority).toContain("s.config,''demo'',s.origin");
    expect(managementPriority).toContain("s.config,''real'',s.origin");
    expect(settle).toContain('coalesce(st.operation_config,public.iautobet_effective_management_config');
    expect(individualMirror).toContain("v_scope:=CASE WHEN d.management_scope='individual' THEN 'individual' ELSE 'global' END");
    expect(individualMirror).toContain("WHEN v_scope='individual' THEN d.config");
    expect(individualMirror).toContain('IF v_pending THEN RETURN v_id; END IF;');
    expect(individualMirror).not.toContain('config=v_real_config,ready=d.ready');
  });
  it('preserves different main and zero stakes with a single exact denomination', () => {
    expect(stage).toContain('gcd(v_main_cents,v_zero_cents)');
    expect(stage).toContain('v_unit_cents::numeric/100,v_total,v_gateway_roulette');
    expect(stage).toContain('native_chip_count_out_of_range');
    const chip = (a: number, b: number) => {
      const gcd = (x: number, y: number): number => y ? gcd(y, x % y) : x;
      const cents = gcd(Math.round(a * 100), Math.round(b * 100));
      return { unit: cents / 100, main: Math.round(a * 100) / cents, zero: Math.round(b * 100) / cents };
    };
    expect(chip(25, 2.5)).toEqual({ unit: 2.5, main: 10, zero: 1 });
    expect(chip(50, 5)).toEqual({ unit: 5, main: 10, zero: 1 });
    expect(chip(1.3, 0.1)).toEqual({ unit: 0.1, main: 13, zero: 1 });
  });
  it('encodes larger Real stakes as multiple chips of at most R$ 1 without changing the total', () => {
    expect(supportedChipUnits).toContain('gcd(v_main_cents,100)');
    expect(supportedChipUnits).toContain('gcd(v_zero_cents,100)');
    const encoded = (stake: number) => {
      const gcd = (x: number, y: number): number => y ? gcd(y, x % y) : x;
      const cents = Math.round(stake * 100);
      const unitCents = gcd(cents, 100);
      return { unit: unitCents / 100, chips: cents / unitCents, total: stake };
    };
    expect(encoded(9)).toEqual({ unit: 1, chips: 9, total: 9 });
    expect(encoded(10)).toEqual({ unit: 1, chips: 10, total: 10 });
    expect(encoded(2.5)).toEqual({ unit: 0.5, chips: 5, total: 2.5 });
    expect([{ chips: encoded(9).chips }, { chips: encoded(9).chips }]
      .reduce((sum, leg) => sum + leg.chips * encoded(9).unit, 0)).toBe(18);
  });

  it('settles each bet once before advancing a gale, without fabricating balance', () => {
    expect(settle).toContain('iautobet_native_real_execution_signal_once');
    expect(settle).toContain("ack_status='placed'");
    expect(settle).toContain("v_next:='gale'");
    expect(settle).toContain('IF v_stopped THEN');
    expect(settle).toContain('evaluate_iautobet_bot_limits');
    expect(balance).toContain('balance_reconciliation_required');
    expect(payout).toContain('native_payout_mismatch');
    expect(realPayout).toContain('v_profit:=p_payout');
    expect(realPayout).toContain('expected_net_result');
    expect(realPayout).toContain('native_result_disagrees_with_legs');
    expect(realPayout).toContain('native_payout_invalid_precision');
    expect(endpoint).toContain("'recover_iautobet_native_real_bet'");
    expect(endpoint).toContain('settlement_reconciliation_required');
    expect(ingest).toContain("Deno.env.get('IAUTOBET_NATIVE_REAL_DISPATCH_ENABLED') === 'true'");
  });
  it('waits for the native round and verified settlement without routing via Bet Buddy', () => {
    expect(endpoint).toContain('new WebSocket(');
    expect(endpoint).toContain("frame.type === 'betResult'");
    expect(endpoint).toContain("frame.id === betId, Math.max(1, RESULT_MS");
    expect(endpoint).toContain('outcome.roundId = final.roundId');
    expect(endpoint).not.toContain("if (!outcome.roundId) throw new Error('unconfirmed_round')");
    expect(endpoint).not.toContain('prepareBetBuddyRequest');
  });
  it('never cancels an operation after the native wager has been sent', () => {
    expect(pendingGuard).toContain('q.gateway_request_id IS NOT NULL');
    expect(pendingGuard).toContain('AND gateway_request_id IS NULL AND ack_status IS DISTINCT FROM');
  });
  it('persists matched bookmaker evidence before retrying settlement and never resends a bet', () => {
    expect(endpoint.indexOf("state: 'settlement_pending'")).toBeLessThan(endpoint.indexOf("'recover_iautobet_native_real_bet'"));
    expect(endpoint).toContain('const isCanonicallySettled = async');
    expect(endpoint).toContain("providerResult?.state === 'settled'");
    expect(endpoint).toContain("detail?.native_bet_id === betId");
    expect(endpoint).toContain("log('native_settlement_confirmed_after_ambiguous_response')");
    expect(endpoint.indexOf('const confirmed = await isCanonicallySettled')).toBeLessThan(endpoint.indexOf("outcome.error = 'settlement_reconciliation_required'"));
    expect(recovery).toContain("value->>'type'='betResult' AND value->>'id'=q.gateway_request_id::text");
    expect(recovery).toContain("v_stake IS DISTINCT FROM q.total_stake");
    expect(recovery).toContain('public.settle_iautobet_native_real_bet(');
    expect(recovery).toContain("IF q.acked_at IS NOT NULL OR q.gateway_result_at IS NOT NULL THEN RETURN jsonb_build_object('ok',true,'duplicate',true)");
    expect(recovery).toContain("phase='settled'");
    expect(recovery).toContain("interval '7 minutes'");
    expect(recovery).toContain('public.block_unresolved_iautobet_native_real_bet(');
    expect(recovery).toContain('GRANT EXECUTE ON FUNCTION public.recover_iautobet_native_real_pending() TO service_role');
    expect(feed).toContain("supabase.rpc('recover_iautobet_native_real_pending')");
    expect(feed).toContain("url.pathname = '/balance'");
    expect(feed.indexOf("supabase.functions.invoke('execute-1win-bet'")).toBeLessThan(feed.indexOf("supabase.rpc('recover_iautobet_native_real_pending')"));
    expect(feed).toContain('background.waitUntil(dispatchWork)');
    expect(feed).toContain('background.waitUntil(recoveryWork)');
    expect(feed).toContain('Promise.allSettled(dispatch)');
    const rejectedBeforeBet = read('drizzle/migrations/0140_skip_pre_wager_rejections_in_native_recovery.sql');
    expect(rejectedBeforeBet).toContain("l.active=false AND l.phase='rejected'");
    expect(rejectedBeforeBet).toContain("s.gateway_result->>'accepted'='false'");
    expect(rejectedBeforeBet).toContain("s.gateway_result->>'result' IS NULL");
    expect(rejectedBeforeBet).toContain('public.recover_iautobet_native_real_bet(q.signal_id)');
    expect(rejectedBeforeBet).toContain('public.block_unresolved_iautobet_native_real_bet(q.signal_id,q.gateway_request_id)');
  });
  it('reconciles a fully lost stake without inventing an unreported winning number', () => {
    const missingNumber = read('drizzle/migrations/0131_recover_native_loss_without_reported_number.sql');
    const activityLabel = read('drizzle/migrations/0133_label_native_loss_without_reported_number.sql');
    expect(missingNumber).toContain("e->>'result' IS DISTINCT FROM 'loss'");
    expect(missingNumber).toContain('v_payout IS DISTINCT FROM -v_stake');
    expect(missingNumber).toContain("'number_source','not_reported_by_1win'");
    expect(missingNumber).toContain('v_balance,NULL,jsonb_build_object');
    expect(missingNumber).toContain("phase='settled'");
    expect(activityLabel).toContain('não informado pela 1win');
    expect(endpoint).not.toContain("(outcome.crash == null && outcome.result !== 'loss')");
  });
  it('settles an exact correlated provider win without inventing an unreported roulette number', () => {
    expect(recoverWinWithoutNumber).toContain("e->>'result' IS DISTINCT FROM 'win'");
    expect(recoverWinWithoutNumber).toContain("'number_source','not_reported_by_1win'");
    expect(recoverWinWithoutNumber).toContain('payout_positive_required');
    expect(recoverWinWithoutNumber).toContain("phase='settled'");
  });
  it('accepts a provider chip denomination for multiple positions only when the full net loss is confirmed', () => {
    expect(multiLegRecovery).toContain("v_payout IS DISTINCT FROM -q.total_stake");
    expect(multiLegRecovery).toContain('v_total IS DISTINCT FROM q.total_stake');
    expect(multiLegRecovery).toContain('v_stake IS DISTINCT FROM q.chip_value');
    expect(multiLegRecovery).toContain('jsonb_array_length(q.legs)<2');
    expect(multiLegRecovery).toContain('provider_reported_stake');
    expect(multiLegRecovery).toContain('native_recovery_rejected');
    const validLoss = (chip: number, chips: number[], reportedStake: number, payout: number) => {
      const total = Number((chip * chips.reduce((sum, count) => sum + count, 0)).toFixed(2));
      return payout === -total && (reportedStake === total || chips.length > 1 && reportedStake === chip);
    };
    expect(validLoss(1, [1, 1], 1, -2)).toBe(true);
    expect(validLoss(1, [1], 1, -1)).toBe(true);
    expect(validLoss(1, [1, 1], 1, -1)).toBe(false);
    expect(validLoss(1, [1, 1], 0.5, -2)).toBe(false);
    expect(validLoss(1, [1], 0.5, -1)).toBe(false);
  });
  it('recovers a single selection made from multiple chips without confusing denomination and total stake', () => {
    expect(recoverMultiChip).toContain("coalesce((sent_leg.value->>''chips'')::integer,0)>1");
    expect(recoverMultiChip).toContain("v_stake IS DISTINCT FROM q.chip_value");
    expect(recoverMultiChip).toContain('jsonb_array_elements(q.legs)');
  });
});