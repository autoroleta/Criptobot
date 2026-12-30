import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dispatchNativeSignal, internalDispatchSignature, selectParallelAccounts, verifyInternalDispatch } from '../../supabase/functions/_shared/nativeDispatch';

describe('Native 1win execution (offline; never sends a wager)', () => {
  it('uses the private betting WebSocket with the same account, table, and strategy legs', () => {
    const edge = readFileSync(`${process.cwd()}/supabase/functions/execute-1win-bet/index.ts`, 'utf8');
    expect(edge).toContain('resolveBetService(userId');
    expect(edge).toContain('const wsUrl = service.betUrl');
    expect(edge).toContain('await operate(false, `cleanup-');
    expect(edge).toContain('await operate(true, `operate-');
    expect(edge).toContain('frame.id === id');
    expect(edge).toContain('status.onTable !== true');
    expect(edge).toContain('&& !matchesTable(status, payload.roleta)');
    expect(edge).toContain('frame.game ?? frame.roleta');
    expect(edge).toContain('hasTable(status)');
    expect(edge).toContain('ack.game != null');
    expect(edge).toContain("frame.type === 'betResult'");
    expect(edge).toContain('const RESULT_MS = 300_000');
    expect(edge).toContain('frame.id === betId, Math.max(1, RESULT_MS');
    expect(edge).toContain("socket.binaryType = 'arraybuffer'");
    expect(edge).toContain("provider: 'native_1win'");
    expect(edge).not.toContain('BET_TRIGGER_TOKEN');
    expect(edge).not.toContain('prepareBetBuddyRequest');
  });
  it('binds internal authorization to the exact signal, without exposing its signing key', async () => {
    const key = 'TEST_ONLY_INTERNAL_KEY';
    const signed = await internalDispatchSignature('signal-1', key);
    expect(signed).toMatch(/^[a-f0-9]{64}$/);
    expect(signed).not.toContain(key);
    expect(await verifyInternalDispatch('signal-1', signed, key)).toBe(true);
    expect(await verifyInternalDispatch('signal-2', signed, key)).toBe(false);
    expect(await verifyInternalDispatch('signal-1', signed, 'wrong')).toBe(false);
    expect(await verifyInternalDispatch('signal-1', null, key)).toBe(false);
  });
  it('starts one queued signal per account without delaying other accounts', () => {
    const signals = [
      { user_id: 'alice', signal: 'first' },
      { user_id: 'alice', signal: 'second' },
      { user_id: 'bob', signal: 'third' },
      { user_id: 'carol', signal: 'fourth' },
    ];
    expect(selectParallelAccounts(signals)).toEqual([signals[0], signals[2], signals[3]]);
    expect(selectParallelAccounts(signals, 2)).toEqual([signals[0], signals[2]]);
    expect(selectParallelAccounts([])).toEqual([]);
  });
  it('uses one shared server-side dispatcher for ingest and immediate post-settlement gales', () => {
    const ingest = readFileSync(`${process.cwd()}/supabase/functions/ingest-roleta/index.ts`, 'utf8');
    const execution = readFileSync(`${process.cwd()}/supabase/functions/execute-1win-bet/index.ts`, 'utf8');
    expect(typeof dispatchNativeSignal).toBe('function');
    expect(ingest).toContain('dispatchNativeSignal(supabase, signal');
    expect(execution).toContain('dispatchNativeSignal(db, next, `settlement:${attempt + 1}`)');
    expect(execution).toContain(".eq('operation_id', signal.operation_id)");
    const release = execution.indexOf("phase: outcome.result ? 'settled' : 'rejected'");
    expect(execution.indexOf('const nextStage = wakeNextStage()', release)).toBeGreaterThan(release);
  });
});