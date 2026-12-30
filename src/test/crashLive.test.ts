import { describe, expect, it } from 'vitest';
import { applyLiveEvent, crashTier, expireCrashed, splitSse } from '@/lib/crashLive';

describe('crashLive', () => {
  it('separa os jogos pelo campo game', () => {
    let s = applyLiveEvent({}, { type: 'tick', game: 'luckyjet', current: 2.88 }, 0);
    s = applyLiveEvent(s, { type: 'tick', game: 'rocketx', current: 30.6 }, 0);
    expect(s.lucky_jet?.current).toBe(2.88);
    expect(s.rocket_x?.current).toBe(30.6);
  });

  it('mostra o valor final por 2 segundos e depois volta para 1.00', () => {
    const s = applyLiveEvent({}, { type: 'result', game: 'crash', crash: 2.8 }, 1000);
    expect(s.crash?.phase).toBe('crashed');
    expect(s.crash?.current).toBe(2.8);
    expect(expireCrashed(s, 2999).crash?.phase).toBe('crashed');
    const after = expireCrashed(s, 3000).crash!;
    expect(after.phase).toBe('waiting');
    expect(after.current).toBe(1);
    expect(after.history[0]).toBe(2.8);
  });

  it('snapshot carrega o histórico com a vela mais recente primeiro', () => {
    const s = applyLiveEvent({}, { type: 'snapshot', games: [{ id: 'luckyjet', current: 1, recent: [{ crash: 1.5 }, { crash: 3.67 }] }] }, 0);
    expect(s.lucky_jet?.history).toEqual([3.67, 1.5]);
  });

  it('faixas de cor: abaixo de 2x, 2x a 5x, 5x a 10x, acima de 10x', () => {
    expect(crashTier(1.99)).toBe('low');
    expect(crashTier(2)).toBe('mid');
    expect(crashTier(5)).toBe('high');
    expect(crashTier(10)).toBe('top');
  });

  it('lê eventos SSE completos e guarda o resto', () => {
    const r = splitSse('data: {"a":1}\n\ndata: {"b"');
    expect(r.events).toEqual(['{"a":1}']);
    expect(r.rest).toBe('data: {"b"');
  });
});
