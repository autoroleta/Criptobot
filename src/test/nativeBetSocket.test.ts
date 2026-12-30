import { describe, expect, it } from 'vitest';
import { NativeBetSocket, parseNativeFrame } from '../../supabase/functions/_shared/nativeBetSocket';

const email = 'test@example.test';
const roleta = 'v_pragmatic:autoroulette';
class FakeSocket extends EventTarget {
  readyState = 1;
  sent: Record<string, unknown>[] = [];
  send(raw: string) { this.sent.push(JSON.parse(raw)); }
  close() { this.readyState = 3; this.dispatchEvent(new Event('close')); }
  emit(frame: Record<string, unknown>, binary: 'text' | 'buffer' | 'arraybuffer' = 'text') {
    const text = JSON.stringify(frame);
    const bytes = new TextEncoder().encode(text);
    this.dispatchEvent(new MessageEvent('message', { data: binary === 'text' ? text : binary === 'buffer' ? bytes : bytes.buffer }));
  }
}

async function run(result: 'win' | 'loss', queued = false, binary: 'text' | 'buffer' | 'arraybuffer' = 'text', close = false) {
  const socket = new FakeSocket();
  const betId = 'a-native-bet';
  const session = new NativeBetSocket(socket as unknown as WebSocket, betId);
  session.phase = 'cleaning';
  session.send({ id: 'clean', action: 'operate', email, roleta, inOperation: false });
  socket.emit({ id: 'clean', ok: true });
  await session.wait(f => f.id === 'clean', 100, 'clean_timeout');
  session.phase = 'waiting_on_table';
  session.send({ id: 'operate', action: 'operate', email, roleta, inOperation: true });
  socket.emit({ id: 'operate', ok: true, inOperation: true });
  await session.wait(f => f.id === 'operate', 100, 'activate_timeout');
  socket.emit({ type: 'status', email: 'other@example.test', game: roleta, onTable: true });
  socket.emit({ type: 'status', email, game: roleta, onTable: true });
  await session.wait(f => f.type === 'status' && f.email === email && f.game === roleta && f.onTable === true, 100, 'table_timeout');
  session.phase = 'sending';
  session.betSent = true;
  session.send({ id: betId, email, roleta, chipValue: 0.5, legs: [{ kind: 'number', selection: 1, chips: 1 }] });
  socket.emit({ id: betId, ok: true, queued, roundId: 'round-1' });
  const ack = await session.wait(f => f.id === betId && f.ok === true, 100, 'ack_timeout');
  session.accepted = true;
  session.phase = queued ? 'queued' : 'waiting_result';
  expect(ack.queued).toBe(queued);
  socket.emit({ type: 'status', email, game: roleta, onTable: true });
  socket.emit({ type: 'status', email, game: roleta, onTable: true });
  if (close) {
    socket.close();
    await expect(session.wait(f => f.type === 'betResult' && f.id === betId, 100, 'result_timeout'))
      .rejects.toThrow('result_pending_connection_closed');
    expect(session.resultReceived).toBe(false);
    expect(session.betSent).toBe(true);
    expect(socket.sent.filter(f => f.id === betId)).toHaveLength(1);
    return;
  }
  socket.emit({ type: 'betResult', id: 'another-bet', ok: true, result: 'loss', roundId: 'wrong' });
  socket.emit({ type: 'betResult', id: betId, ok: true, result, roundId: 'round-1', stake: 0.5, payout: result === 'win' ? 1 : 0, crash: 1 }, binary);
  const final = await session.wait(f => f.type === 'betResult' && f.id === betId, 100, 'result_timeout');
  session.resultReceived = true;
  expect(final.result).toBe(result);
  expect(final.id).toBe(betId);
  expect(socket.sent.filter(f => f.id === betId)).toHaveLength(1);
  session.send({ id: 'deactivate', action: 'operate', email, roleta, inOperation: false });
  expect(socket.sent.at(-1)?.inOperation).toBe(false);
  expect(session.finish()).toBe(true);
  expect(session.finish()).toBe(false);
  expect(socket.readyState).toBe(1);
  socket.close();
}

describe('native 1win simulated socket; never sends a real wager', () => {
  it('A: waits past statuses and settles a win on the same bet id', () => run('win'));
  it('B: settles a loss only from a correlated betResult', () => run('loss'));
  it('C: queued acceptance never ends the socket wait', () => run('win', true));
  it('D: reads a binary betResult as a Buffer view', () => run('win', false, 'buffer'));
  it('D: reads a binary betResult as ArrayBuffer', () => run('win', false, 'arraybuffer'));
  it('E: ignores another bet id while waiting for this bet', () => run('win'));
  it('F: closure after acceptance is pending, never loss and never resent', () => run('win', true, 'text', true));
  it('rejects malformed binary data', () => { expect(parseNativeFrame(new Uint8Array([0xff]))).toBeNull(); });
});
import { isNotInOperation } from '../../supabase/functions/_shared/nativeBetSocket';
describe('recusa por conta fora de operação', () => {
  it('reconhece a recusa real da 1win', () => {
    expect(isNotInOperation({ ok: false, error: 'usuário não está em operação (ative com action=operate)' })).toBe(true);
    expect(isNotInOperation({ ok: false, reason: 'user not in operation' })).toBe(true);
  });
  it('não confunde outras recusas nem aceites', () => {
    expect(isNotInOperation({ ok: true, message: 'usuário não está em operação' })).toBe(false);
    expect(isNotInOperation({ ok: false, error: 'janela fechada' })).toBe(false);
    expect(isNotInOperation({ ok: false, error: 'chipValue acima do teto' })).toBe(false);
  });
});

describe('table connection handoff to the next stage', () => {
  it('resets bet state but keeps the open connection and window state', () => {
    const socket = new FakeSocket();
    const session = new NativeBetSocket(socket as unknown as WebSocket, 'stage-1');
    session.betSent = true; session.accepted = true; session.resultReceived = true; session.finish();
    socket.emit({ type: 'status', betsOpen: true });
    session.prepareNextBet();
    expect(session.betSent).toBe(false);
    expect(session.accepted).toBe(false);
    expect(session.resultReceived).toBe(false);
    expect(session.finish()).toBe(true);
    expect(session.windowOpen).toBe(true);
    expect(session.inbox).toHaveLength(0);
  });
});

import { perBetPayout } from '../../supabase/functions/_shared/nativeBetSocket';

describe('perBetPayout (handed-off table connection)', () => {
  it('derives the gale payout from the cumulative total when the balance proves it', () => {
    // entry -0.50 then gale -1.00 reported as -1.50; balance 66.73 -> 65.73
    expect(perBetPayout(-1.5, -0.5, 66.73, 65.73)).toEqual({ payout: -1, normalized: true });
  });
  it('derives a winning gale the same way', () => {
    expect(perBetPayout(1.5, -0.5, 66.73, 68.73)).toEqual({ payout: 2, normalized: true });
  });
  it('keeps the raw payout on a fresh connection or without balance proof', () => {
    expect(perBetPayout(-1, null, null, 65.73)).toEqual({ payout: -1, normalized: false });
    expect(perBetPayout(-1.5, -0.5, 66.73, null)).toEqual({ payout: -1.5, normalized: false });
    expect(perBetPayout(-1.5, -0.5, 66.73, 64.73)).toEqual({ payout: -1.5, normalized: false });
  });
  it('keeps a per-bet payout the service already reported per bet', () => {
    expect(perBetPayout(-1, -0.5, 66.73, 65.73)).toEqual({ payout: -1, normalized: false });
  });
});
