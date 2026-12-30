import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildExtensionZip } from '@/lib/extension/download';

const strFromU8 = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);

// Read the central directory independently, validating local headers and CRC via zlib.
function unzipSync(bytes: Uint8Array) {
  const zip = Buffer.from(bytes);
  const end = zip.length - 22;
  expect(zip.readUInt32LE(end)).toBe(0x06054b50);
  const entryCount = zip.readUInt16LE(end + 10);
  expect(zip.readUInt16LE(end + 8)).toBe(entryCount);
  let cursor = zip.readUInt32LE(end + 16);
  expect(cursor + zip.readUInt32LE(end + 12)).toBe(end);
  const files: Record<string, Uint8Array> = {};
  for (let i = 0; i < entryCount; i++) {
    expect(zip.readUInt32LE(cursor)).toBe(0x02014b50);
    expect(zip.readUInt16LE(cursor + 10)).toBe(0);
    const size = zip.readUInt32LE(cursor + 24);
    expect(zip.readUInt32LE(cursor + 20)).toBe(size);
    const length = zip.readUInt16LE(cursor + 28);
    const name = zip.toString('utf8', cursor + 46, cursor + 46 + length);
    const local = zip.readUInt32LE(cursor + 42);
    expect(zip.readUInt32LE(local)).toBe(0x04034b50);
    expect(zip.toString('utf8', local + 30, local + 30 + length)).toBe(name);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + size);
    const gzip = gzipSync(data);
    const crc = gzip.readUInt32LE(gzip.length - 8);
    expect(zip.readUInt32LE(cursor + 16)).toBe(crc);
    expect(zip.readUInt32LE(local + 14)).toBe(crc);
    files[name] = data;
    cursor += 46 + length + zip.readUInt16LE(cursor + 30) + zip.readUInt16LE(cursor + 32);
  }
  expect(cursor).toBe(end);
  return files;
}

describe('Download da extensão OperAI', () => {
  it('empacota o pop-up, a consulta ao OperAI e o script da roleta em um ZIP instalável', () => {
    const files = unzipSync(buildExtensionZip('https://project.supabase.co/', 'sb_publishable_test'));
    expect(Object.keys(files).sort()).toEqual(['LEIA-ME.txt', 'background.js', 'content.js', 'manifest.json', 'popup.html', 'popup.js']);
    const manifest = JSON.parse(strFromU8(files['manifest.json']));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.version).toBe('2.1.2');
    expect(manifest.permissions).toEqual(['storage']);
    expect(manifest.host_permissions).toEqual(['https://*.1win.lat/*', 'https://*.1wldzp.life/*', 'https://project.supabase.co/*']);
    expect(manifest.background).toEqual({ service_worker: 'background.js' });
    expect(manifest.content_scripts).toEqual([{
      matches: ['https://*.1win.lat/*', 'https://*.1wldzp.life/*', 'https://*.pragmaticplaylive.net/*', 'https://*.pragmaticplay.net/*'],
      js: ['content.js'], all_frames: true, run_at: 'document_start',
    }]);
    const html = strFromU8(files[manifest.action.default_popup]);
    expect(html).toContain('Real Simulado');
    expect(html).toContain('src="popup.js"');
    const worker = strFromU8(files['background.js']);
    expect(worker).toContain('https://project.supabase.co/rest/v1/rpc/operai_extension_roulette_snapshot');
    expect(worker).toContain("data.history_scope !== 'supported_roulette'");
    expect(worker).not.toContain('/functions/v1/');
    expect(worker).toContain('sb_publishable_test');
    expect(worker).toContain("method: 'POST'");
    expect(worker).toContain('JSON.stringify({ p_key: key })');
    expect(worker).toContain('data.simulated !== true');
    expect(worker).toContain('TRUSTED_CONTEXTS');
    const content = strFromU8(files['content.js']);
    expect(content).toContain('adaptive-balance_number');
    expect(content).toContain('data-iaroleta-game-history-row');
    expect(content).toContain("host === '1wldzp.life'");
    expect(content).not.toContain('attachShadow(');
    expect(content).not.toMatch(/operaiKey|sb_publishable_test|fetch\(/);
    for (const name of ['background.js', 'content.js', 'popup.js']) {
      const source = strFromU8(files[name]);
      expect(source).not.toMatch(/__OPERAI_|iab_[a-z0-9_-]{32,}/i);
      expect(() => new Function(source)).not.toThrow();
    }
  });

  it('aceita consultas da roleta no novo domínio sem liberar domínios parecidos', async () => {
    const files = unzipSync(buildExtensionZip('https://project.supabase.co/', 'sb_publishable_test'));
    type Sender = { id: string; tab: { id: number; url: string }; url: string; frameId: number };
    type Listener = (message: { type: string }, sender: Sender, reply: (data: unknown) => void) => boolean;
    let listener: Listener | undefined;
    const chrome = {
      runtime: {
        id: 'operai-test', getURL: (path: string) => `chrome-extension://operai-test/${path}`,
        onMessage: { addListener: (registered: Listener) => { listener = registered; } },
      },
      storage: { local: { setAccessLevel: async () => {}, get: async () => ({}) } },
    };
    new Function('chrome', strFromU8(files['background.js']))(chrome);
    const request = (url: string, top = url, frameId = 0) => new Promise((resolve) => {
      const accepted = listener!({ type: 'GET_DISPLAY_BALANCE' }, {
        id: chrome.runtime.id, url, tab: { id: 1, url: top }, frameId,
      }, resolve);
      if (!accepted) resolve(false);
    });
    const house = 'https://1wldzp.life/pt/?p=lign';
    const frame = 'https://live.pragmaticplaylive.net/game';
    const keyRequired = { ok: false, status: 'missing_key' };
    await expect(request(house)).resolves.toEqual(keyRequired);
    await expect(request(frame, house, 1)).resolves.toEqual(keyRequired);
    await expect(request('https://1wldzp.life.example.org/')).resolves.toBe(false);
    await expect(request(frame, 'https://1wldzp.life.example.org/', 1)).resolves.toBe(false);
  });

  it('preserva a mesa de cada rodada e usa o total diário calculado no servidor', () => {
    const files = unzipSync(buildExtensionZip('https://project.supabase.co/', 'sb_publishable_test'));
    const chrome = { storage: { local: { setAccessLevel: async () => {} } }, runtime: { onMessage: { addListener: () => {} } } };
    const display = new Function('chrome', `${strFromU8(files['background.js'])}\nreturn displaySnapshot;`)(chrome);
    const day = '2026-12-16';
    const time = `${day}T15:00:00Z`;
    const games = ['v_pragmatic:1winportugueseroulette', 'v_pragmatic:1winautoroulette', 'v_pragmatic:other'];
    const result = display({
      balance: 50, currency: 'BRL',
      game_history: games.map((game, i) => ({ game, bet_id: `bet-${i}`, stake: 10, profit: 5, settled_at: time })),
      transactions: games.map((game, i) => ({ game, bet_id: `bet-${i}`, amount: -10, created_at: time })),
      daily_totals: [{ date: day, profit: 230 }],
    });
    const labels = ['1win Portuguese Roulette', '1win Auto Roulette'];
    expect(result.gameHistory.map((row: { game_name: string }) => row.game_name)).toEqual(labels);
    expect(result.transactions.map((row: { game_name: string }) => row.game_name)).toEqual(labels);
    expect(result.dailyTotals).toEqual([{ day, total: 230 }]);
  });

  it('aceita a chave pública antiga, mas não empacota chaves privadas nem tokens de sessão', () => {
    const url = 'https://project.supabase.co';
    const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.test`;
    expect(() => buildExtensionZip(url, jwt('anon'))).not.toThrow();
    for (const key of ['sb_secret_test', jwt('service_role'), jwt('authenticated'), 'iab_' + 'f'.repeat(64)]) {
      expect(() => buildExtensionZip(url, key)).toThrow('invalid_public_key');
    }
  });

  it('não gera pacote com endereço inseguro ou credenciais na URL', () => {
    expect(() => buildExtensionZip('http://example.org')).toThrow();
    expect(() => buildExtensionZip('https://user:pass@example.org')).toThrow();
  });
});
