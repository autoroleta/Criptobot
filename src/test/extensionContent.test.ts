import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildNativeContent } from '@/lib/extension/download';

const snapshot = { ok: true, house: '1win', balance: 50, transactions: [], gameHistory: [], dailyTotals: [] };
const cleanup: (() => void)[] = [];
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

function mount(host = '1win.lat', ancestorOrigins: string[] = [], html = '', data: Record<string, unknown> = snapshot) {
  vi.useFakeTimers();
  document.body.innerHTML = '<header><span class="adaptive-balance_number_test">2,00</span><button>Depositar</button></header>' + html;
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) {
    return this.closest('[data-native-history]') ? null : this.parentElement;
  });
  const location = { hostname: host, ancestorOrigins, href: `https://${host}/pt/?p=lign` };
  const sendMessage = vi.fn().mockResolvedValue(data);
  const listeners = new AbortController();
  const observer = vi.fn();
  class Observer { observe = observer; }
  const scopedDocument = {
    querySelectorAll: document.querySelectorAll.bind(document),
    createElement: document.createElement.bind(document),
    createTreeWalker: document.createTreeWalker.bind(document),
    body: document.body, referrer: '', get hidden() { return document.hidden; },
    addEventListener: (name: string, fn: EventListener, capture: boolean) => document.addEventListener(name, fn, { capture, signal: listeners.signal }),
  };
  const frame = { location, addEventListener: vi.fn(), setInterval: window.setInterval.bind(window) };
  cleanup.push(() => listeners.abort());
  new Function('document', 'window', 'location', 'chrome', 'MutationObserver', 'requestAnimationFrame', buildNativeContent())(
    scopedDocument, frame, location, { runtime: { sendMessage } }, Observer, vi.fn(),
  );
  return { sendMessage, balance: () => document.querySelector('.adaptive-balance_number_test')?.textContent };
}

afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('Real Simulado nos campos nativos da 1win', () => {
  it.each(['1win.lat', '1wldzp.life'])('troca somente o valor no elemento nativo em %s', async (host) => {
    const fixture = mount(host);
    const original = document.querySelector('header span');
    await flush();
    expect(fixture.sendMessage).toHaveBeenCalledWith({ type: 'GET_DISPLAY_BALANCE', house: '1win', force: false });
    expect(fixture.balance()).toBe('50,00');
    expect(document.querySelector('header span')).toBe(original);
    expect(document.querySelector('header button')?.textContent).toBe('Depositar');
  });

  it('restaura o saldo original quando não há mais confirmação do simulador', async () => {
    const fixture = mount();
    await flush();
    expect(fixture.balance()).toBe('50,00');
    fixture.sendMessage.mockResolvedValue({ ok: false, status: 'sim_off' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(fixture.balance()).toBe('2,00');
  });

  it.each(['1win Auto Roulette', '1win Portuguese Roulette'])('exibe as duas mesas no histórico nativo de %s e restaura ao sair', async (nativeGame) => {
    const fixture = mount('1win.lat', [], `
      <section data-native-history>
        <h2>Histórico</h2>
        <section data-house-day>
          <header><span>domingo, 14 de março de 2027</span><span>+</span><strong>R$ 777,00</strong></header>
          <div>
            <div><span>${nativeGame}</span><span>15:23:00</span><span>R$ 777,00</span><span>R$ 1,00</span></div>
            <div><span>${nativeGame}</span><span>15:22:00</span><span>-R$ 1,00</span><span>R$ 1,00</span></div>
          </div>
        </section>
      </section>`, {
      ...snapshot,
      gameHistory: [
        { id: 'older', game_name: '1win Auto Roulette', created_at: '2027-03-13T18:00:00Z', history_amount: -5, wager_amount: 5 },
        { id: 'latest', game_name: '1win Portuguese Roulette', created_at: '2027-03-14T18:00:00Z', history_amount: 10, wager_amount: 5 },
      ],
      dailyTotals: [{ day: '2027-03-14', total: 12 }],
    });
    vi.setSystemTime(new Date('2027-03-14T20:00:00Z'));
    await flush();
    const nativeDay = document.querySelector<HTMLElement>('[data-house-day]:not([data-iaroleta-game-history-group])')!;
    const groups = [...document.querySelectorAll('[data-iaroleta-game-history-group]')];
    expect(groups.map(group => group.getAttribute('data-iaroleta-game-history-group'))).toEqual(['2027-03-14', '2027-03-13']);
    expect(nativeDay.style.display).toBe('none');
    expect(groups[0].textContent).not.toContain('777,00');
    expect(groups[0].querySelector('[data-iaroleta-game-history-row="latest"]')?.textContent).toContain('1win Portuguese Roulette');
    expect(groups[1].querySelector('[data-iaroleta-game-history-row="older"]')?.textContent).toContain('1win Auto Roulette');
    expect(groups[0].querySelector('header')?.textContent).toMatch(/\+R\$\s*12,00/);
    expect(groups[0].querySelector('header')?.textContent?.match(/\+/g)).toHaveLength(1);
    const olderRows = groups[1].querySelector<HTMLElement>('[data-iaroleta-game-history-rows]')!;
    expect(olderRows.style.display).toBe('none');
    groups[1].querySelector('header')?.click();
    expect(olderRows.style.display).toBe('');
    fixture.sendMessage.mockResolvedValue({ ok: false, status: 'sim_off' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(nativeDay.style.display).toBe('');
    expect(document.querySelector('[data-iaroleta-game-history-group]')).toBeNull();
    expect(nativeDay.textContent).toContain('777,00');
  });

  it('não solicita saldo para um frame do provedor fora da 1win', async () => {
    const fixture = mount('live.pragmaticplaylive.net', ['https://example.org']);
    await flush();
    expect(fixture.sendMessage).not.toHaveBeenCalled();
    expect(fixture.balance()).toBe('2,00');
  });
});
