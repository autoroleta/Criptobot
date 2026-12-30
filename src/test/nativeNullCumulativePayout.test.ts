import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { perBetPayout as current } from '../../docs/proposals/0192_null_cumulative_payout/baseline_perBetPayout';
import { feasibleNets, impliedZeroPayout, perBetPayout as proposedPerBet, type ImpliedZeroInput } from '../../supabase/functions/_shared/nativeBetSocket';
import { groupAutomatoOperations, reviewReasonText, type OperationEvent } from '@/lib/automatoOperations';

const dir = `${process.cwd()}/docs/proposals/0192_null_cumulative_payout`;
const diff = readFileSync(`${dir}/fix.diff`, 'utf8');
const isolated = JSON.parse(readFileSync(`${dir}/isolated/results.json`, 'utf8'));

// Incident 07/10 16:13, Immersive Roulette Deluxe, Aposta Direta 3, same table connection.
const BET = '2c89237a-c081-4e7c-9d9d-a26bca799318';
const legs = ['dozen_1', 'dozen_2', 'column_3', 'column_2'].map(selection => ({ selection, chips: 1, chip_value: 0.5 }));
const incident = (over: Partial<ImpliedZeroInput> = {}, frame: Record<string, unknown> = {}): ImpliedZeroInput => ({
  frame: { id: BET, type: 'betResult', ok: true, result: 'loss', roundId: '18266346614', stake: 0.5, payout: null, crash: null, ...frame },
  betId: BET, chipValue: 0.5, totalStake: 2, legs,
  payoutBase: -1, balanceBase: 42.1, balance: 43.1,
  prevBetId: 'de0f11e2-5a05-4bda-9931-3665f9150171', prevRoundId: '18266343314', ...over,
});

describe('0192: explicit null payout on a reused connection', () => {
  it('the current rule cannot derive the payout (reproduced defect)', () => {
    expect(current(null, -1, 42.1, 43.1)).toEqual({ payout: null, normalized: false });
  });
  it('accepts the exact incident format: +1,00', () => {
    expect(impliedZeroPayout(incident())).toEqual({ payout: 1, reason: 'implied_zero_cumulative_balance_proven', payoutField: 'explicit_null' });
  });
  it('treats an absent payout field as a failure, never as zero', () => {
    const f = incident().frame; delete (f as Record<string, unknown>).payout;
    expect(impliedZeroPayout({ ...incident(), frame: f }).payout).toBeNull();
    expect(impliedZeroPayout({ ...incident(), frame: f }).reason).toBe('payout_absent_treated_as_failure');
  });
  it('refuses when the balance moved by a different amount (other movements)', () => {
    expect(impliedZeroPayout(incident({ balance: 42.6 })).reason).toBe('balance_not_correlated');
    expect(impliedZeroPayout(incident({ balance: 43.2 })).reason).toBe('balance_not_correlated');
  });
  it('refuses an amount the sent positions cannot produce', () => {
    // 4 x 0,50 on dozens/columns can only net -2,00, -0,50 or +1,00
    expect([...feasibleNets(legs, 0.5)!].sort()).toEqual([-0.5, -2, 1].sort());
    expect(impliedZeroPayout(incident({ payoutBase: -2.5, balance: 44.6 })).reason).toBe('net_not_feasible_for_legs');
  });
  it('refuses without a previous settled bet on the same connection', () => {
    expect(impliedZeroPayout(incident({ prevBetId: null })).reason).toBe('no_previous_bet_on_connection');
    expect(impliedZeroPayout(incident({ prevBetId: BET })).reason).toBe('no_previous_bet_on_connection');
    expect(impliedZeroPayout(incident({ payoutBase: null })).reason).toBe('connection_total_or_balance_missing');
    expect(impliedZeroPayout(incident({ balance: null })).reason).toBe('connection_total_or_balance_missing');
  });
  it('refuses another bet, another round, a win label, a reported number or another stake format', () => {
    expect(impliedZeroPayout(incident({}, { id: 'other' })).reason).toBe('frame_not_exact_bet_result');
    expect(impliedZeroPayout(incident({}, { roundId: '18266343314' })).reason).toBe('same_round_as_previous');
    expect(impliedZeroPayout(incident({}, { result: 'win' })).reason).toBe('label_not_loss');
    expect(impliedZeroPayout(incident({}, { crash: 21 })).reason).toBe('crash_reported');
    expect(impliedZeroPayout(incident({}, { stake: 1 })).reason).toBe('stake_format_mismatch');
    expect(impliedZeroPayout(incident({}, { ok: false })).reason).toBe('frame_not_exact_bet_result');
  });
  it('treats an implied zero net result as unproven', () => {
    expect(impliedZeroPayout(incident({ payoutBase: 0, balance: 42.1 })).reason).toBe('implied_zero_net_unproven');
  });
  it('leaves every numeric payout on the existing rule', () => {
    const cases: [number, number | null, number | null, number | null][] = [[-2, null, null, 40.1], [-1, -0.5, 42.6, 42.1], [2, -1, 42.1, 45.1], [-1.5, -1, 42.1, 41.6]];
    for (const args of cases) expect(proposedPerBet(...args)).toEqual(current(...args));
  });
  it('is off by default, anchors only on settled bets and blocks new wagers during review', () => {
    expect(diff).toContain("Deno.env.get('IAUTOBET_IMPLIED_ZERO_PAYOUT') === 'enabled'");
    expect(diff).toContain("if (session) { session.payoutBase = null; session.balanceBase = null; }");
    expect(diff).toContain("'unresolved_review_required'");
    expect(diff).toContain(".eq('gateway_result->>state', 'review_required')");
    expect(diff.indexOf("'unresolved_review_required'")).toBeLessThan(diff.indexOf('rawResultFrame = final'));
  });
});

describe('0192: isolated database replay', () => {
  it('reproduces the incident: refused, review required, nothing recorded', () => {
    const r = isolated['1_reproduce'];
    expect(r.endpointRpc.error).toBe('null_payout_balance_mismatch');
    expect(r.after.executions).toEqual([]);
    expect(r.after.queue.state).toBe('review_required');
    expect(r.after.lock.active).toBe(false);
  });
  it('fixed evidence settles once at +1,00 and duplicates/late events change nothing', () => {
    const r = isolated['2_fixed_real_on'];
    expect(r.after.executions).toEqual([{ result: 'green', profit: '1', balance_after: '43.1' }]);
    expect(r.duplicate).toEqual({ ok: true, duplicate: true });
    expect(r.duplicateWinPath).toEqual({ ok: true, duplicate: true });
    expect(r.lateLossPath.error).toBe('not_applicable');
    expect(r.after.sequence).toMatchObject({ status: 'active', completed_rounds: 3, wins: 1 });
    expect(r.after.nextSignal).toHaveLength(1); // Real on: round 4 is prepared
  });
  it('with Real off: recorded once, sequence closed, no new entry', () => {
    const r = isolated['3_fixed_real_off'];
    expect(r.after.executions).toHaveLength(1);
    expect(r.after.sequence).toMatchObject({ status: 'finished', end_reason: 'desligado' });
    expect(r.after.nextSignal).toEqual([]);
  });
  it('other bet ID or other round is refused', () => {
    expect(isolated['4_other_bet'].settle.error).toBe('evidence_missing');
    expect(isolated['5_other_round'].settle.error).toBe('result_evidence_mismatch');
    expect(isolated['4_other_bet'].after.executions).toEqual([]);
  });
  it('the old operation is untouched by the recovery sweep and matched by the exposure guard', () => {
    const r = isolated['6_old_operation_untouched'];
    expect(r.sweep).toEqual({ failed: 0, blocked: 0, recovered: 0 });
    expect(r.exposureGuardMatches).toBe(1);
    expect(r.after.executions).toEqual([]);
  });
});

describe('review required on the operation card', () => {
  const op = '68ffaf60-54ab-49b0-9e46-2ccb6ef0cc0a';
  const ev = (kind: string, at: string, meta: OperationEvent['meta'] = {}): OperationEvent =>
    ({ id: `${kind}-${at}`, operation_id: op, created_at: at, kind, message: '', table_name: 'Immersive_Roulette_Deluxe', strategy_id: 's', meta });
  it('closes the card without leaving it open as review', () => {
    const [operation] = groupAutomatoOperations([
      ev('entrada_preparada', '2026-10-07T19:13:14Z'),
      ev('aviso', '2026-10-07T19:14:15Z', { reason: 'review_required', diagnostic: 'null_payout_balance_mismatch' }),
    ]);
    expect(operation.status).toBe('blocked');
    expect(operation.review).toBe(false);
    expect(reviewReasonText('null_payout_balance_mismatch')).toContain('Nenhum valor foi estimado');
  });
});
