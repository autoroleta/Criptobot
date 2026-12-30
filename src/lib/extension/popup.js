/* global chrome */
'use strict';
const el = (id) => document.getElementById(id);
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const stamp = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
const gameNames = new Map([
  ['v_pragmatic:1winautoroulette', '1win Auto Roulette'],
  ['v_pragmatic:1winportugueseroulette', '1win Portuguese Roulette'],
]);
const captions = {
  game_history: 'Resultado líquido · até 50 rodadas por dia nos últimos 30 dias',
  transactions: 'Até 100 movimentações em 30 dias',
  daily_totals: 'Resultado líquido diário · últimos 30 dias',
};
const types = { bet: 'Aposta', win: 'Retorno', refund: 'Estorno' };
const errors = {
  invalid_key: 'Chave inválida ou revogada. Cole a chave de Ajustes → Extensão.',
  forbidden: 'Acesso à extensão não autorizado para esta conta.',
  sim_off: 'Real Simulado desligado. Peça ao administrador para ativá-lo.',
  invalid_target: 'Baixe a versão atual da extensão no OperAI.',
  invalid_snapshot: 'O servidor não confirmou os dados simulados. Atualize a extensão.',
  auth_unavailable: 'Não foi possível validar a chave agora. Tente novamente.',
  balance_unavailable: 'Saldo simulado indisponível. Tente novamente.',
  state_unavailable: 'Não foi possível consultar o Real Simulado. Tente novamente.',
  data_unavailable: 'Não foi possível sincronizar os dados. Atualize em instantes.',
};
let view = 'game_history';
let snapshot;
let savedKey = '';
let loading = false;

function render() {
  const history = el('history');
  const scroll = history.scrollTop;
  history.replaceChildren();
  el('caption').textContent = captions[view] + ' · Brasília';
  if (!snapshot[view].length) history.textContent = 'Sem registros neste período.';
  for (const item of snapshot[view]) {
    const row = document.createElement('div');
    row.className = 'row';
    const label = document.createElement('div');
    const detail = document.createElement('small');
    const value = document.createElement('strong');
    const amount = view === 'transactions' ? item.amount : item.profit;
    if (view === 'daily_totals') {
      label.textContent = item.date.split('-').reverse().join('/');
      detail.textContent = `${item.bets} aposta(s) · ${money.format(item.stake)}`;
    } else if (view === 'transactions') {
      label.textContent = `${types[item.type]} · ${gameNames.get(item.game) ?? item.game}`;
      detail.textContent = stamp(item.created_at);
    } else {
      label.textContent = `${gameNames.get(item.game) ?? item.game} · Nº ${item.number ?? '—'}`;
      detail.textContent = `${stamp(item.settled_at)} · ${money.format(item.stake)}`;
    }
    value.className = amount > 0 ? 'gain' : amount < 0 ? 'loss' : '';
    value.textContent = money.format(amount);
    label.append(detail);
    row.append(label, value);
    history.append(row);
  }
  history.scrollTop = scroll;
}

for (const button of document.querySelectorAll('[data-view]')) {
  button.onclick = () => {
    view = button.dataset.view;
    for (const tab of document.querySelectorAll('[data-view]')) {
      tab.setAttribute('aria-pressed', String(tab === button));
    }
    el('history').scrollTop = 0;
    render();
  };
}

async function forget() {
  await chrome.storage.local.remove('operaiKey');
  savedKey = '';
  snapshot = null;
  el('history').replaceChildren();
  el('balance').textContent = '';
  el('panel').hidden = el('controls').hidden = true;
  el('setup').hidden = false;
  el('key').value = '';
  el('feedback').textContent = 'Chave removida deste navegador. Para revogar o acesso, use Ajustes → Extensão.';
}

function busy(value) {
  loading = value;
  for (const id of ['connect', 'refresh', 'forget', 'key']) el(id).disabled = value;
}

async function sync(key) {
  if (loading) return;
  if (!/^iab_[a-zA-Z0-9_-]{32,128}$/.test(key)) {
    el('feedback').textContent = 'Confira se copiou a chave inteira, incluindo iab_.';
    return;
  }
  busy(true);
  el('feedback').textContent = snapshot ? '' : 'Conectando…';
  try {
    const data = await chrome.runtime.sendMessage({ type: 'READ_OPERAI_SNAPSHOT', key });
    if (data?.ok !== true) {
      el('panel').hidden = true;
      snapshot = null;
      if (data?.error === 'invalid_key' || data?.error === 'forbidden') await forget();
      el('feedback').textContent = errors[data?.error] || (data?.http === 404
        ? 'Consulta indisponível (404). Confira a versão em Ajustes → Extensão e tente novamente.'
        : data?.http ? `Serviço indisponível (HTTP ${data.http}). Tente novamente.`
        : 'Sem resposta do OperAI. Verifique a internet e tente novamente.');
      return;
    }
    if (!savedKey) {
      try { await chrome.storage.local.set({ operaiKey: key }); }
      catch { el('feedback').textContent = 'O Chrome não conseguiu salvar a chave neste perfil.'; return; }
      savedKey = key;
    }
    snapshot = data;
    el('key').value = '';
    el('setup').hidden = true;
    el('panel').hidden = el('controls').hidden = false;
    el('feedback').textContent = '';
    el('balance').textContent = money.format(data.balance);
    el('sync').textContent = `Sincronizado às ${new Date().toLocaleTimeString('pt-BR')}`;
    render();
  } catch {
    el('panel').hidden = true;
    snapshot = null;
    el('feedback').textContent = 'Sem resposta do OperAI. Verifique a internet e tente novamente.';
  } finally { busy(false); }
}

el('setup').onsubmit = (event) => { event.preventDefault(); void sync(el('key').value.trim()); };
el('refresh').onclick = () => sync(savedKey);
el('forget').onclick = async () => {
  busy(true);
  try { await forget(); }
  catch { el('feedback').textContent = 'Não foi possível remover a chave. Tente novamente.'; }
  finally { busy(false); }
};
busy(true);
chrome.storage.local.get('operaiKey').then(({ operaiKey }) => {
  busy(false);
  if (!operaiKey) return;
  savedKey = operaiKey;
  el('setup').hidden = true;
  el('controls').hidden = false;
  void sync(savedKey);
}).catch(() => {
  busy(false);
  el('feedback').textContent = 'Não foi possível ler a chave salva no Chrome.';
});
setInterval(() => { if (savedKey && snapshot && !document.hidden) void sync(savedKey); }, 15000);
