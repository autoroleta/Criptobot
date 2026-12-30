/* global chrome */
'use strict';
const endpoint = '__OPERAI_ENDPOINT__';
const apikey = '__OPERAI_PUBLIC_KEY__';
const pending = new Map();
// Keep the account key available to the pop-up and worker, not to content scripts.
const storageReady = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
const keyPattern = /^iab_[a-zA-Z0-9_-]{32,128}$/;
const readKey = async () => (await chrome.storage.local.get('operaiKey')).operaiKey;

function isGameSender(sender) {
  try {
    if (sender.tab?.id == null) return false;
    const url = new URL(sender.url);
    if (url.protocol !== 'https:') return false;
    const isHouse = (host) => /(?:^|\.)(?:1win\.lat|1wldzp\.life)$/.test(host);
    const top = sender.tab.url ? new URL(sender.tab.url) : sender.frameId === 0 ? url : null;
    if (top?.protocol !== 'https:' || !isHouse(top.hostname)) return false;
    return isHouse(url.hostname) || (sender.frameId > 0 &&
      /(?:^|\.)(?:pragmaticplaylive\.net|pragmaticplay\.net)$/.test(url.hostname));
  } catch { return false; }
}

async function fetchSnapshot(key) {
  const headers = { apikey, 'Content-Type': 'application/json' };
  if (!apikey.startsWith('sb_publishable_')) headers.Authorization = `Bearer ${apikey}`;
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers, body: JSON.stringify({ p_key: key }),
      credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.ok !== true) return { ok: false, error: data?.error, http: response.status };
    if (data.simulated !== true || data.house !== '1win' || data.currency !== 'BRL' ||
        data.history_scope !== 'supported_roulette' || !Number.isFinite(data.balance) || data.balance < 0 ||
        !['game_history', 'transactions', 'daily_totals'].every(k => Array.isArray(data[k]))) {
      return { ok: false, error: 'invalid_snapshot' };
    }
    return data;
  } catch { return { ok: false, error: 'network' }; }
}

const cacheAgeMs = 2000;
let cached = null;
function requestSnapshot(key, force) {
  if (pending.has(key)) return pending.get(key);
  if (!force && cached?.key === key && Date.now() < cached.expiresAt) return Promise.resolve(cached.data);
  const request = fetchSnapshot(key).then((data) => {
    cached = data.ok ? { key, data, expiresAt: Date.now() + cacheAgeMs } : null;
    return data;
  }).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

// Adapt the verified OperAI response to the fields used by the native layout.
function displaySnapshot(data) {
  const countByDay = new Map();
  const formatDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' });
  const gameLabels = new Map([
    ['v_pragmatic:1winautoroulette', '1win Auto Roulette'],
    ['v_pragmatic:1winportugueseroulette', '1win Portuguese Roulette'],
  ]);
  const gameHistory = [];
  const rouletteTotals = new Map();
  for (const item of data.game_history) {
    const gameName = gameLabels.get(item?.game);
    if (!gameName || typeof item.bet_id !== 'string' || !Number.isFinite(item.stake) || !Number.isFinite(item.profit)) continue;
    const timestamp = Date.parse(item.settled_at);
    if (!Number.isFinite(timestamp)) continue;
    const day = formatDay.format(timestamp);
    const count = countByDay.get(day) || 0;
    countByDay.set(day, count + 1);
    rouletteTotals.set(day, (rouletteTotals.get(day) || 0) + Math.round(item.profit * 100));
    if (count >= 50) continue;
    gameHistory.push({ id: item.bet_id, game_name: gameName, created_at: item.settled_at, history_amount: item.profit, wager_amount: item.stake });
  }
  return {
    ok: true, house: '1win', balance: data.balance, currency: data.currency,
    transactions: data.transactions.filter(item => item && gameLabels.has(item.game) && typeof item.bet_id === 'string' &&
      Number.isFinite(item.amount) && Number.isFinite(Date.parse(item.created_at))).map(item => ({
      id: `${item.bet_id}-${item.amount < 0 ? 'out' : 'in'}`, amount: Math.abs(item.amount),
      direction: item.amount < 0 ? 'out' : 'in', created_at: item.created_at, game_name: gameLabels.get(item.game),
    })),
    gameHistory,
    // The server totals both supported tables before applying the 50-row daily limit.
    dailyTotals: [...rouletteTotals].map(([day, cents]) => {
      const total = data.daily_totals.find(item => item?.date === day)?.profit;
      return { day, total: Number.isFinite(total) ? total : cents / 100 };
    }),
  };
}

async function readSnapshot(message, fromPopup) {
  await storageReady;
  const key = fromPopup ? message.key : await readKey();
  if (typeof key !== 'string' || !keyPattern.test(key)) {
    return fromPopup ? { ok: false, error: 'invalid_key' } : { ok: false, status: 'missing_key' };
  }
  const data = await requestSnapshot(key, fromPopup || message.force === true);
  if (fromPopup) return data;
  if (await readKey() !== key) return { ok: false, status: 'missing_key' };
  if (!data.ok) {
    const known = ['invalid_key', 'sim_off', 'forbidden'];
    return { ok: false, status: known.includes(data.error) ? data.error : 'unavailable' };
  }
  return displaySnapshot(data);
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return false;
  const fromPopup = sender.url === chrome.runtime.getURL('popup.html');
  const isSnapshotRequest = fromPopup ? message?.type === 'READ_OPERAI_SNAPSHOT' :
    message?.type === 'GET_DISPLAY_BALANCE' && isGameSender(sender);
  if (!isSnapshotRequest) return false;
  readSnapshot(message, fromPopup).then(reply, () => reply({ ok: false, status: 'unavailable' }));
  return true;
});
