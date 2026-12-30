const ORIGINAL = new WeakMap();
const ORIGINAL_STYLE = new WeakMap();
const ORIGINAL_FONT_SIZE = new WeakMap();
const MASKED_ATTR = 'data-iaroleta-saldo';
const TRANSACTION_ROW_ATTR = 'data-iaroleta-transaction-row';
const HIDDEN_HOUSE_ROW_ATTR = 'data-iaroleta-hidden-house-row';
const GAME_HISTORY_ROW_ATTR = 'data-iaroleta-game-history-row';
const GAME_HISTORY_GROUP_ATTR = 'data-iaroleta-game-history-group';
const GAME_HISTORY_ROWS_ATTR = 'data-iaroleta-game-history-rows';
const CURRENT_HOUSE = '1win';
function frameBelongsToHouse() {
  const hosts = [location.hostname];
  try { for (const origin of window.location.ancestorOrigins || []) hosts.push(new URL(origin).hostname); } catch {}
  try { if (document.referrer) hosts.push(new URL(document.referrer).hostname); } catch {}
  return hosts.some((host) => host === '1win.lat' || host.endsWith('.1win.lat'));
}
const EXTENSION_ACTIVE = frameBelongsToHouse();
const CANDIDATE_SELECTORS = [
  '[data-testid*="balance" i]', '[data-test*="balance" i]', '[data-qa*="balance" i]',
  '[aria-label*="saldo" i]', '[aria-label*="balance" i]',
  '[class*="balance" i]', '[class*="saldo" i]', '[id*="balance" i]', '[id*="saldo" i]'
];
const BLOCKED_CONTEXT = /deposit|depósito|deposito|saque|withdraw|cashout|aposta|bet slip|ganho|win|histórico|historico|transaç|bonus|bônus/i;
let currentBalance = null;
let currentTransactions = [];
let currentGameHistory = [];
let currentDailyTotals = [];
let enabled = true;
let applying = false;
let refreshTimer = null;
let activePeriod = 'today';
let activeCategory = 'all';
let renderedTransactions = '';
let renderedGameHistory = '';
let mutationTimer = null;
let historyOpenTimer = null;
let historyAnimationFrame = null;
let historyApplying = false;
let historyWarmUntil = 0;
const openGeneratedDays = new Set();
let resetHistoryDaysOnOpen = false;
let blockedHistoryClickUntil = 0;

function money(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function deepRoots(root = document) {
  const roots = [root];
  for (let index = 0; index < roots.length; index += 1) {
    roots[index].querySelectorAll('*').forEach((element) => {
      if (element.shadowRoot && !roots.includes(element.shadowRoot)) roots.push(element.shadowRoot);
    });
  }
  return roots;
}

function queryAllDeep(selector, root = document) {
  return deepRoots(root).flatMap((scope) => [...scope.querySelectorAll(selector)]);
}

function fitBalanceText(element, growWithGame = false) {
  if (!(element instanceof HTMLElement)) return;
  if (!ORIGINAL_STYLE.has(element)) ORIGINAL_STYLE.set(element, element.getAttribute('style'));
  if (!ORIGINAL_FONT_SIZE.has(element)) {
    ORIGINAL_FONT_SIZE.set(element, Number.parseFloat(window.getComputedStyle(element).fontSize) || 14);
  }
  element.style.whiteSpace = 'nowrap';
  element.style.maxWidth = '100%';
  element.style.boxSizing = 'border-box';
  const parentWidth = element.parentElement?.getBoundingClientRect().width || 0;
  const available = Math.max(44, parentWidth - 2);
  const originalSize = ORIGINAL_FONT_SIZE.get(element) || 14;
  const viewportScale = growWithGame ? Math.min(1.8, Math.max(1, window.innerWidth / 1144)) : 1;
  const responsiveSize = growWithGame ? Math.min(22, originalSize * viewportScale) : originalSize;
  element.style.fontSize = `${responsiveSize}px`;
  const measured = Math.max(element.scrollWidth, element.getBoundingClientRect().width);
  if (measured > available) {
    element.style.fontSize = `${Math.max(10, Math.floor(responsiveSize * available / measured * 10) / 10)}px`;
  }
}

function textLooksLikeMoney(text) {
  return /(?:R\$\s*)?\d{1,3}(?:\.\d{3})*(?:,\d{2})|R\$\s*\d+(?:[.,]\d{2})?/.test(text.trim());
}

function contextIsSafe(element) {
  if (element.closest(`[${TRANSACTION_ROW_ATTR}], [${HIDDEN_HOUSE_ROW_ATTR}]`)) return false;
  let ancestor = element.parentElement;
  for (let depth = 0; ancestor && depth < 8; depth += 1, ancestor = ancestor.parentElement) {
    const text = normalize(ancestor.textContent);
    const rect = ancestor.getBoundingClientRect();
    if (text.includes('aprovado') && (text.includes('casino') || HOUSE_DATE_PATTERN.test(ancestor.textContent || ''))
      && rect.height >= 35 && rect.height <= 120) return false;
  }
  const blockedContainer = element.closest('[class*="deposit" i], [class*="withdraw" i], [class*="cashout" i], [class*="history" i], [class*="transaction" i], [class*="betslip" i], [data-testid*="deposit" i], [data-testid*="withdraw" i]');
  if (blockedContainer) return false;
  const localText = `${element.textContent || ''} ${element.parentElement?.textContent || ''}`.slice(0, 160);
  return !BLOCKED_CONTEXT.test(localText.replace(element.textContent || '', ''));
}

function candidateElements() {
  const found = new Set();
  for (const selector of CANDIDATE_SELECTORS) {
    document.querySelectorAll(selector).forEach((element) => {
      if (!(element instanceof HTMLElement) || !element.offsetParent) return;
      const selfText = element.childElementCount === 0 ? element.textContent || '' : '';
      if (selfText && textLooksLikeMoney(selfText) && contextIsSafe(element)) found.add(element);
      element.querySelectorAll('span, strong, p, div').forEach((child) => {
        if (!(child instanceof HTMLElement) || child.childElementCount > 0 || !child.offsetParent) return;
        if (textLooksLikeMoney(child.textContent || '') && contextIsSafe(child)) found.add(child);
      });
    });
  }

  // Algumas versões da ApostaOnline usam classes geradas sem a palavra "saldo".
  // Nesse caso, o saldo principal continua sendo o único valor monetário no topo.
  if (found.size === 0) {
    document.querySelectorAll('span, strong, p, div').forEach((element) => {
      if (!(element instanceof HTMLElement) || element.childElementCount > 0 || !element.offsetParent) return;
      const rect = element.getBoundingClientRect();
      if (rect.top < 0 || rect.top > 110 || rect.width < 35 || rect.width > 180 || rect.height > 70) return;
      if (textLooksLikeMoney(element.textContent || '') && contextIsSafe(element)) found.add(element);
    });
  }
  return [...found].slice(0, 3);
}

function houseBalanceElements() {
  const found = new Set();

  // O saldo principal da 1win usa uma classe CSS com sufixo variável.
  // Altere somente o span numérico nativo, sem tocar no contêiner ou no estilo.
  queryAllDeep('[class*="adaptive-balance_number"]').forEach((element) => {
    if (!(element instanceof HTMLElement) || !element.offsetParent || element.childElementCount > 0) return;
    if (/^\d{1,3}(?:\.\d{3})*,\d{2}$/.test((element.textContent || '').trim())) found.add(element);
  });

  if (found.size > 0) return [...found];

  // Apoio conservador para outras áreas nativas de saldo da 1win.
  queryAllDeep('[data-testid*="balance" i], [data-test*="balance" i], [data-qa*="balance" i], [aria-label*="balance" i], [class*="adaptive-balance_"]').forEach((container) => {
    if (!(container instanceof HTMLElement) || !container.offsetParent) return;
    const candidates = container.childElementCount === 0 ? [container] : [...container.querySelectorAll('span, strong, p, div')];
    candidates.forEach((element) => {
      if (!(element instanceof HTMLElement) || !element.offsetParent || element.childElementCount > 0) return;
      if (/^\d{1,3}(?:\.\d{3})*,\d{2}$/.test((element.textContent || '').trim())) found.add(element);
    });
  });

  if (found.size > 0) return [...found].slice(0, 4);

  queryAllDeep('span, strong, p, div').forEach((currencyLabel) => {
    if (!(currencyLabel instanceof HTMLElement) || !currencyLabel.offsetParent) return;
    if (normalize(currencyLabel.textContent) !== 'brl') return;
    const labelRect = currencyLabel.getBoundingClientRect();
    if (labelRect.top < 0 || labelRect.top > 180) return;

    let container = currencyLabel.parentElement;
    for (let depth = 0; container && depth < 4; depth += 1, container = container.parentElement) {
      const containerRect = container.getBoundingClientRect();
      if (containerRect.width > 220 || containerRect.height > 110) break;
      container.querySelectorAll('span, strong, p, div').forEach((element) => {
        if (!(element instanceof HTMLElement) || element === currencyLabel || element.childElementCount > 0 || !element.offsetParent) return;
        const text = (element.textContent || '').trim();
        const rect = element.getBoundingClientRect();
        const isNativeAmount = /^\d{1,3}(?:\.\d{3})*,\d{2}$/.test(text);
        const isNearCurrency = rect.top >= labelRect.top - 8 && rect.top <= labelRect.bottom + 55;
        if (isNativeAmount && isNearCurrency) found.add(element);
      });
      if (found.size > 0) break;
    }
  });
  return [...found].slice(0, 4);
}

function withdrawalBalanceElements() {
  const found = new Set();
  document.querySelectorAll('div, section, form, p, span').forEach((container) => {
    if (!(container instanceof HTMLElement) || !container.offsetParent) return;
    const text = normalize(container.textContent);
    if (!text.includes('disponivel para saque') || text.length > 180) return;

    container.querySelectorAll('span, strong, b, p, div').forEach((element) => {
      if (!(element instanceof HTMLElement) || element.childElementCount > 0 || !element.offsetParent) return;
      const valueText = element.textContent || '';
      if (textLooksLikeMoney(valueText) && !normalize(valueText).includes('saque minimo')) found.add(element);
    });

    if (container.childElementCount === 0 && textLooksLikeMoney(container.textContent || '')) {
      found.add(container);
    }
  });
  return [...found];
}

function restore() {
  queryAllDeep(`[${MASKED_ATTR}]`).forEach((element) => {
    const original = ORIGINAL.get(element);
    if (typeof original === 'string') element.textContent = original;
    const originalStyle = ORIGINAL_STYLE.get(element);
    if (originalStyle === null) element.removeAttribute('style');
    else if (typeof originalStyle === 'string') element.setAttribute('style', originalStyle);
    element.removeAttribute(MASKED_ATTR);
  });
  restoreTransactions();
  restoreGameHistory();
  renderedTransactions = '';
  renderedGameHistory = '';
}

function cleanupLegacyRows() {
  document.querySelectorAll('[data-iaroleta-transactions]').forEach((element) => element.remove());
  document.querySelectorAll('[data-iaroleta-transaction-value]').forEach((element) => {
    const original = ORIGINAL.get(element);
    if (typeof original === 'string') element.textContent = original;
    element.removeAttribute('data-iaroleta-transaction-value');
  });
}

function restoreTransactions() {
  document.querySelectorAll(`[${TRANSACTION_ROW_ATTR}]`).forEach((element) => element.remove());
  document.querySelectorAll(`[${HIDDEN_HOUSE_ROW_ATTR}]`).forEach((element) => {
    if (element instanceof HTMLElement) {
      element.style.display = element.dataset.iaroletaOriginalDisplay || '';
      delete element.dataset.iaroletaOriginalDisplay;
    }
    element.removeAttribute(HIDDEN_HOUSE_ROW_ATTR);
  });
  cleanupLegacyRows();
}

function restoreGameHistory() {
  queryAllDeep(`[${GAME_HISTORY_ROW_ATTR}], [${GAME_HISTORY_GROUP_ATTR}]`).forEach((element) => element.remove());
}

function normalize(text) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function isTransactionsPage() {
  const text = normalize(document.body?.innerText).slice(0, 16000);
  return (text.includes('transacoes') || text.includes('historico de transacoes')) && (text.includes('casino') || ROULETTE_NAME.test(text) || text.includes('aprovado'));
}

function periodStart() {
  const now = new Date();
  if (activePeriod === 'total') return null;
  if (activePeriod === 'yesterday') {
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return { start: new Date(end.getTime() - 86400000), end };
  }
  const days = activePeriod === '7days' ? 7 : activePeriod === '30days' ? 30 : activePeriod === '90days' ? 90 : 1;
  return { start: new Date(now.getTime() - (days - 1) * 86400000).setHours(0, 0, 0, 0), end: null };
}

function visibleTransactions() {
  const range = periodStart();
  if (!range) return currentTransactions;
  const start = range.start instanceof Date ? range.start.getTime() : Number(range.start);
  const end = range.end instanceof Date ? range.end.getTime() : Infinity;
  return currentTransactions.filter((item) => {
    const time = new Date(item.created_at).getTime();
    return Number.isFinite(time) && time >= start && time < end;
  });
}

function transactionRows() {
  const matches = new Set();
  document.querySelectorAll('span, strong, p, div').forEach((value) => {
    if (!(value instanceof HTMLElement) || value.childElementCount > 0 || !value.offsetParent) return;
    if (!/^R\$\s*\d/i.test((value.textContent || '').trim())) return;
    let row = value.parentElement;
    for (let depth = 0; row && depth < 8; depth += 1, row = row.parentElement) {
      const text = normalize(row.textContent);
      const rect = row.getBoundingClientRect();
      if ((text.includes('casino') || ROULETTE_NAME.test(text)) && (text.includes('aprovado') || HISTORY_TIME_PATTERN.test(row.textContent || '')) && rect.height >= 30 && rect.height <= 120) {
        matches.add(row);
        break;
      }
    }
  });
  return [...matches].filter((row) => row instanceof HTMLElement)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
}

function colorDirection(element) {
  let redScore = 0;
  let greenScore = 0;
  const rowRect = element.getBoundingClientRect();
  const iconBoundary = rowRect.left + Math.min(90, rowRect.width * 0.14);
  [element, ...element.querySelectorAll('*')].forEach((node) => {
    if (!(node instanceof Element)) return;
    const rect = node.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || rect.left + rect.width / 2 > iconBoundary) return;
    const style = getComputedStyle(node);
    for (const color of [style.color, style.backgroundColor, style.fill, style.stroke]) {
      const match = color.match(/rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/i);
      if (!match) continue;
      const red = Number(match[1]);
      const green = Number(match[2]);
      const blue = Number(match[3]);
      if (green > red * 1.25 && green > blue * 1.1) greenScore += green - Math.max(red, blue);
      if (red > green * 1.25 && red > blue * 1.1) redScore += red - Math.max(green, blue);
    }
  });
  const text = element.textContent || '';
  if (/[↑⬆⇧]/.test(text)) greenScore += 500;
  if (/[↓⬇⇩]/.test(text)) redScore += 500;
  return greenScore > redScore ? 'in' : redScore > greenScore ? 'out' : null;
}

function transactionTemplates(rows) {
  const templates = { in: null, out: null };
  for (const row of rows) {
    const direction = colorDirection(row);
    if (direction && !templates[direction]) templates[direction] = row;
  }
  return templates;
}

function leafElements(root) {
  return [...root.querySelectorAll('*')]
    .filter((element) => element instanceof HTMLElement && element.childElementCount === 0);
}

const HOUSE_DATE_PATTERN = /\d{2}\/\d{2}\/\d{4}\s*,?\s*\d{2}:\d{2}:\d{2}/;

function formatHouseTimestamp(value) {
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) return null;
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(timestamp);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.day}/${values.month}/${values.year}, ${values.hour}:${values.minute}:${values.second}`;
}

function replaceHouseDate(row, value) {
  const formatted = formatHouseTimestamp(value);
  if (!formatted) return;
  const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (HOUSE_DATE_PATTERN.test(node.nodeValue || '')) {
      node.nodeValue = (node.nodeValue || '').replace(HOUSE_DATE_PATTERN, formatted);
      return;
    }
    node = walker.nextNode();
  }
}

function replaceCloneFields(row, transaction) {
  const leaves = leafElements(row);
  const gameLabel = leaves.find((element) => EXACT_ROULETTE_NAME.test(normalize(element.textContent)));
  if (gameLabel && EXACT_ROULETTE_NAME.test(normalize(transaction.game_name))) gameLabel.textContent = transaction.game_name;
  const amount = leaves.find((element) => /^R\$\s*\d/i.test((element.textContent || '').trim()));
  if (amount) amount.textContent = money(Number(transaction.amount));
  replaceHouseDate(row, transaction.created_at);

  const id = leaves.find((element) => /[a-f0-9]{7,}(?:-[a-f0-9-]+)?/i.test((element.textContent || '').trim()));
  if (id) {
    const originalLength = (id.textContent || '').trim().length;
    const displayId = String(transaction.id || '').replace(/-(?:in|out)$/, '');
    id.textContent = displayId.slice(0, Math.max(8, originalLength));
  }
  row.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
  row.setAttribute(TRANSACTION_ROW_ATTR, String(transaction.id || 'true'));
}

const HISTORY_TIME_PATTERN = /([01]\d|2[0-3]):[0-5]\d:[0-5]\d/;
const HISTORY_DAY_PATTERN = /(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)-feira,\s*(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})/i;
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function saoPauloParts(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    key: `${values.year}-${String(MONTHS.indexOf(normalize(values.month)) + 1).padStart(2, '0')}-${values.day}`,
    label: `${values.weekday}, ${Number(values.day)} de ${values.month} de ${values.year}`,
    time: `${values.hour}:${values.minute}:${values.second}`,
  };
}

const ROULETTE_NAME = /1win\s+(?:auto|portuguese)\s+roulette/i;
const EXACT_ROULETTE_NAME = new RegExp(`^${ROULETTE_NAME.source}$`, 'i');
const ALL_ROULETTE_NAMES = new RegExp(ROULETTE_NAME.source, 'gi');

function historyPanel() {
  for (const title of queryAllDeep('div, span, strong, h1, h2, h3, header')) {
    if (!(title instanceof HTMLElement) || normalize(title.textContent) !== 'historico') continue;
    let panel = title.parentElement;
    for (let depth = 0; panel && panel !== document.body && depth < 12; depth += 1, panel = panel.parentElement) {
      const text = panel.textContent || '';
      if (ROULETTE_NAME.test(text) && HISTORY_TIME_PATTERN.test(text) && gameHistoryRows(panel).length) return panel;
    }
  }
  return null;
}

function gameHistoryRows(root) {
  const rows = new Set();
  queryAllDeep('div, span, strong', root).forEach((label) => {
    if (!(label instanceof HTMLElement) || !EXACT_ROULETTE_NAME.test(normalize(label.textContent))) return;
    let node = label.parentElement;
    let completeRow = null;
    for (let depth = 0; node && node !== root && depth < 8; depth += 1, node = node.parentElement) {
      if (!(node instanceof HTMLElement) || node.hasAttribute(GAME_HISTORY_ROW_ATTR)) break;
      const text = node.textContent || '';
      const gameCount = text.match(ALL_ROULETTE_NAMES)?.length || 0;
      const moneyCount = text.match(/[+-]?\s*R\$\s*[\d.]+,\d{2}/gi)?.length || 0;
      const rect = node.getBoundingClientRect();
      const hidden = node.offsetParent === null;
      if (HISTORY_DAY_PATTERN.test(text) || gameCount !== 1 || (!hidden && rect.height > 96)) break;
      if (HISTORY_TIME_PATTERN.test(text) && moneyCount >= 2 && (hidden || rect.height >= 36)) completeRow = node;
    }
    if (completeRow) rows.add(completeRow);
  });
  return [...rows].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
}

function historyGroup(row, panel) {
  let node = row.parentElement;
  for (let depth = 0; node && node !== panel && depth < 6; depth += 1, node = node.parentElement) {
    if (HISTORY_DAY_PATTERN.test(node.textContent || '')) return node;
  }
  return row.parentElement;
}

function dayKeyFromText(text) {
  const normalizedText = normalize(text);
  if (/^hoje\b/.test(normalizedText)) return currentSaoPauloDayKey();
  if (/^ontem\b/.test(normalizedText)) return saoPauloParts(new Date(Date.now() - 86400000))?.key || null;
  const match = String(text || '').match(HISTORY_DAY_PATTERN);
  if (!match) return null;
  const month = MONTHS.indexOf(normalize(match[3]));
  if (month < 0) return null;
  return `${match[4]}-${String(month + 1).padStart(2, '0')}-${String(match[2]).padStart(2, '0')}`;
}

function currentSaoPauloDayKey() {
  return saoPauloParts(new Date())?.key || null;
}

function historyRowsHost(group) {
  if (!(group instanceof HTMLElement)) return null;
  return group.querySelector(`[${GAME_HISTORY_ROWS_ATTR}]`) || gameHistoryRows(group)[0]?.parentElement || null;
}

function historyGroups(panel) {
  const groups = new Set();
  gameHistoryRows(panel).forEach((row) => {
    const group = historyGroup(row, panel);
    if (group instanceof HTMLElement) groups.add(group);
  });
  panel.querySelectorAll(`[${GAME_HISTORY_GROUP_ATTR}]`).forEach((group) => {
    if (group instanceof HTMLElement) groups.add(group);
  });
  return [...groups];
}

function reconcileHistoryGroups(panel) {
  const byDay = new Map();
  historyGroups(panel).forEach((group) => {
    const dayKey = group.getAttribute(GAME_HISTORY_GROUP_ATTR) || dayKeyFromText(group.textContent);
    if (!dayKey) return;
    const canonical = byDay.get(dayKey);
    if (!canonical) {
      byDay.set(dayKey, group);
      return;
    }

    // Grupos criados em atualizações anteriores podem reaparecer quando a casa
    // reconstrói o painel. Reaproveite suas linhas no único grupo daquele dia.
    const generated = group.hasAttribute(GAME_HISTORY_GROUP_ATTR) ? group
      : canonical.hasAttribute(GAME_HISTORY_GROUP_ATTR) ? canonical : null;
    const destinationGroup = generated === canonical ? group : canonical;
    if (generated) {
      const destination = historyRowsHost(destinationGroup);
      if (destination) {
        generated.querySelectorAll(`[${GAME_HISTORY_ROW_ATTR}]`).forEach((row) => destination.appendChild(row));
      }
      generated.remove();
      byDay.set(dayKey, destinationGroup);
    }
  });

  // A criação de dias acontece em momentos diferentes. Ordenar todos os grupos
  // irmãos pela chave evita sequências como 23, 24, 23 após uma reconstrução.
  const groupsByParent = new Map();
  [...byDay.entries()].forEach(([dayKey, group]) => {
    const parent = group.parentElement;
    if (!parent) return;
    if (!groupsByParent.has(parent)) groupsByParent.set(parent, []);
    groupsByParent.get(parent).push({ dayKey, group });
  });
  groupsByParent.forEach((entries, parent) => {
    if (entries.length < 2) return;
    const marker = document.createComment('iaroleta-history-order');
    parent.insertBefore(marker, entries[0].group);
    entries.sort((a, b) => b.dayKey.localeCompare(a.dayKey));
    entries.forEach(({ group }) => parent.insertBefore(group, marker));
    marker.remove();
  });

  return byDay;
}

function resetHistoryDayExpansion(panel) {
  const currentDayKey = currentSaoPauloDayKey();
  if (!currentDayKey) return;
  openGeneratedDays.clear();
  openGeneratedDays.add(currentDayKey);

  historyGroups(panel).forEach((group) => {
    const dayKey = group.getAttribute(GAME_HISTORY_GROUP_ATTR) || dayKeyFromText(group.textContent);
    const rowsHost = historyRowsHost(group);
    if (dayKey && rowsHost instanceof HTMLElement) rowsHost.style.display = dayKey === currentDayKey ? '' : 'none';
  });
}

function replaceHistoryDayLabel(group, label) {
  const walker = document.createTreeWalker(group, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (HISTORY_DAY_PATTERN.test(node.nodeValue || '')) {
      node.nodeValue = (node.nodeValue || '').replace(HISTORY_DAY_PATTERN, label);
      return true;
    }
    node = walker.nextNode();
  }
  return false;
}

function createHistoryGroup(parts, sourceGroup, panel) {
  const clone = sourceGroup.cloneNode(true);
  if (!(clone instanceof HTMLElement)) return null;
  const clonedRows = gameHistoryRows(clone);
  const rowsHost = clonedRows[0]?.parentElement;
  if (!rowsHost || !replaceHistoryDayLabel(clone, parts.label)) return null;

  // O molde pode conter esqueletos de carregamento que não são reconhecidos como operações.
  // Esvaziar a área inteira evita linhas puladas antes da primeira atualização do novo dia.
  rowsHost.replaceChildren();
  clone.querySelectorAll(`[${GAME_HISTORY_ROW_ATTR}], [id]`).forEach((element) => {
    element.removeAttribute(GAME_HISTORY_ROW_ATTR);
    element.removeAttribute('id');
  });
  clone.setAttribute(GAME_HISTORY_GROUP_ATTR, parts.key);
  rowsHost.setAttribute(GAME_HISTORY_ROWS_ATTR, 'true');
  rowsHost.style.display = parts.key === currentSaoPauloDayKey() || openGeneratedDays.has(parts.key) ? '' : 'none';

  const sourceParent = sourceGroup.parentElement;
  if (!sourceParent || !panel.contains(sourceGroup)) return null;
  sourceParent.insertBefore(clone, sourceGroup);
  return clone;
}

function removeDayHeaderFromHistoryRow(row) {
  const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  const matches = [];
  let node = walker.nextNode();
  while (node) {
    if (HISTORY_DAY_PATTERN.test(node.nodeValue || '')) matches.push(node);
    node = walker.nextNode();
  }
  matches.forEach((textNode) => {
    const parent = textNode.parentElement;
    if (!parent) return;
    let removable = parent;
    while (removable.parentElement && removable.parentElement !== row) {
      const parentText = normalize(removable.parentElement.textContent);
      if (ROULETTE_NAME.test(parentText) || HISTORY_TIME_PATTERN.test(parentText)) break;
      removable = removable.parentElement;
    }
    const removableText = normalize(removable.textContent);
    if (!ROULETTE_NAME.test(removableText) && !HISTORY_TIME_PATTERN.test(removableText)) removable.remove();
    else textNode.nodeValue = '';
  });
}

function signedMoney(value) {
  const amount = Math.abs(Number(value));
  if (!Number.isFinite(amount)) return money(0);
  return `${Number(value) >= 0 ? '' : '-'}${money(amount)}`;
}

function positiveMoney(value) {
  const amount = Math.abs(Number(value));
  return `+${money(Number.isFinite(amount) ? amount : 0)}`;
}

function isNativeWinAmount(element) {
  if (!(element instanceof HTMLElement)) return false;
  const color = getComputedStyle(element).color;
  const match = color.match(/rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/i);
  if (!match) return false;
  const red = Number(match[1]);
  const green = Number(match[2]);
  const blue = Number(match[3]);
  return green > red * 1.2 && green > blue * 1.05 && green - Math.max(red, blue) > 20;
}

function isNativeWinningHistoryRow(row) {
  const amount = leafElements(row).find((element) =>
    /^[+]?\s*R\$\s*[\d.]+,\d{2}$/i.test((element.textContent || '').trim())
  );
  return isNativeWinAmount(amount);
}

function replaceHistoryFields(row, transaction) {
  removeDayHeaderFromHistoryRow(row);
  const parts = saoPauloParts(transaction.created_at);
  if (!parts) return;
  const leaves = leafElements(row);
  const gameLabel = leaves.find((element) => EXACT_ROULETTE_NAME.test(normalize(element.textContent)));
  if (gameLabel && EXACT_ROULETTE_NAME.test(normalize(transaction.game_name))) gameLabel.textContent = transaction.game_name;
  const moneyLeaves = leaves.filter((element) => /[+-]?\s*R\$\s*[\d.]+,\d{2}/i.test((element.textContent || '').trim()));
  const historyAmount = Number.isFinite(Number(transaction.history_amount))
    ? Number(transaction.history_amount)
    : transaction.direction === 'in' ? Number(transaction.amount) : -Number(transaction.amount);
  const primary = signedMoney(historyAmount);
  const wager = money(Number(transaction.wager_amount || Math.abs(Number(transaction.amount))));
  if (moneyLeaves[0]) moneyLeaves[0].textContent = primary;
  if (moneyLeaves[1]) moneyLeaves[1].textContent = wager;
  const timeLeaf = leaves.find((element) => HISTORY_TIME_PATTERN.test(element.textContent || ''));
  if (timeLeaf) timeLeaf.textContent = (timeLeaf.textContent || '').replace(HISTORY_TIME_PATTERN, parts.time);
  row.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
  row.setAttribute(GAME_HISTORY_ROW_ATTR, String(transaction.id || 'true'));
}

function nativeHistoryFingerprint(row, dayKey) {
  const text = row.textContent || '';
  const amountMatch = text.match(/([+-]?)\s*R\$\s*([\d.]+,\d{2})/i);
  const timeMatch = text.match(HISTORY_TIME_PATTERN);
  if (!amountMatch || !timeMatch) return null;
  const amount = Number(amountMatch[2].replace(/\./g, '').replace(',', '.')) * (amountMatch[1] === '-' ? -1 : 1);
  return `${dayKey}:${timeMatch[0].trim()}:${amount.toFixed(2)}`;
}

function updateDayTotal(group) {
  const rows = gameHistoryRows(group).concat([...group.querySelectorAll(`[${GAME_HISTORY_ROW_ATTR}]`)]);
  const visibleTotal = rows.reduce((sum, row) => {
    const match = (row.textContent || '').match(/([+-]?)\s*R\$\s*([\d.]+,\d{2})/i);
    if (!match) return sum;
    const value = Number(match[2].replace(/\./g, '').replace(',', '.'));
    return sum + (match[1] === '-' ? -value : value);
  }, 0);
  const dayKey = group.getAttribute(GAME_HISTORY_GROUP_ATTR) || dayKeyFromText(group.textContent);
  const recordedTotal = currentDailyTotals.find((item) => item?.day === dayKey);
  const total = Number.isFinite(Number(recordedTotal?.total)) ? Number(recordedTotal.total) : visibleTotal;
  const leaves = leafElements(group);
  const headerTotal = leaves.find((element) => {
    const text = (element.textContent || '').trim();
    const belongsToRow = rows.some((row) => row === element || row.contains(element));
    return !belongsToRow && /^[+-]?\s*R\$\s*[\d.]+,\d{2}$/i.test(text) && !HISTORY_TIME_PATTERN.test(text);
  });
  if (headerTotal) {
    if (!ORIGINAL.has(headerTotal)) ORIGINAL.set(headerTotal, headerTotal.textContent || '');
    // A 1win mantém o sinal do total em uma camada separada do valor.
    // Ele pode estar em um primo do valor, não apenas em um irmão direto.
    // Remover sinais isolados somente do cabeçalho e escrever um único sinal
    // no valor evita tanto "++R$" quanto "-+R$".
    const walker = document.createTreeWalker(group, NodeFilter.SHOW_TEXT);
    let signNode = walker.nextNode();
    while (signNode) {
      const owner = signNode.parentElement;
      const belongsToRow = owner && rows.some((row) => row === owner || row.contains(owner));
      if (!belongsToRow && owner !== headerTotal && !headerTotal.contains(owner) && /^[-+]$/.test((signNode.nodeValue || '').trim())) {
        signNode.nodeValue = '';
      }
      signNode = walker.nextNode();
    }
    headerTotal.textContent = positiveMoney(total);
    headerTotal.setAttribute(MASKED_ATTR, 'true');
  }
}

function applyGameHistory() {
  if (historyApplying) return false;
  if (!enabled || currentGameHistory.length === 0) {
    restoreGameHistory();
    renderedGameHistory = '';
    return false;
  }
  const panel = historyPanel();
  if (!panel) return false;
  const nativeRows = gameHistoryRows(panel);
  if (nativeRows.length === 0) return false;
  historyApplying = true;
  try {
  if (resetHistoryDaysOnOpen) {
    resetHistoryDayExpansion(panel);
    resetHistoryDaysOnOpen = false;
  }
  const signature = currentGameHistory.map((item) => `${item.id}:${item.history_amount}:${item.created_at}`).join('|');
  if (signature === renderedGameHistory && panel.querySelector(`[${GAME_HISTORY_ROW_ATTR}]`)) return true;

  // Na 1win, uma entrada sem sinal negativo nem sempre é vitória. A vitória
  // real é identificada pelo verde nativo do valor principal da operação.
  const positiveTemplate = nativeRows.find(isNativeWinningHistoryRow)
    || nativeRows.find((row) => /(?:^|\s)R\$\s*[\d.]+,\d{2}/i.test(row.textContent || '') && !/-\s*R\$/i.test(row.textContent || ''))
    || nativeRows[0];
  const negativeTemplate = nativeRows.find((row) => /-\s*R\$/i.test(row.textContent || '')) || nativeRows[0];
  let groups = reconcileHistoryGroups(panel);
  const nativeFingerprints = new Set();
  nativeRows.forEach((row) => {
    const group = historyGroup(row, panel);
    if (!group) return;
    const key = dayKeyFromText(group.textContent);
    if (!key) return;
    const fingerprint = nativeHistoryFingerprint(row, key);
    if (fingerprint) nativeFingerprints.add(fingerprint);
  });
  const sourceGroup = nativeRows
    .map((row) => historyGroup(row, panel))
    .find((group) => group instanceof HTMLElement && !group.hasAttribute(GAME_HISTORY_GROUP_ATTR));
  const expectedIds = new Set(currentGameHistory.map((item) => String(item.id || 'true')));
  const generatedRows = new Map();
  panel.querySelectorAll(`[${GAME_HISTORY_ROW_ATTR}]`).forEach((row) => {
    if (!(row instanceof HTMLElement)) return;
    const id = row.getAttribute(GAME_HISTORY_ROW_ATTR);
    if (!id || !expectedIds.has(id)) {
      row.remove();
      return;
    }
    if (generatedRows.has(id)) row.remove();
    else generatedRows.set(id, row);
  });

  currentGameHistory.slice().sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).forEach((transaction) => {
    const parts = saoPauloParts(transaction.created_at);
    if (!parts) return;
    const signedAmount = Number.isFinite(Number(transaction.history_amount))
      ? Number(transaction.history_amount)
      : transaction.direction === 'in' ? Number(transaction.amount) : -Number(transaction.amount);
    const fingerprint = `${parts.key}:${parts.time}:${signedAmount.toFixed(2)}`;
    if (nativeFingerprints.has(fingerprint)) return;
    const existing = generatedRows.get(String(transaction.id || 'true'));
    if (existing) {
      replaceHistoryFields(existing, transaction);
      nativeFingerprints.add(fingerprint);
      return;
    }
    let group = groups.get(parts.key);
    if (!group && sourceGroup) {
      group = createHistoryGroup(parts, sourceGroup, panel);
      if (group) groups.set(parts.key, group);
    }
    if (!group) return;
    const template = signedAmount >= 0 ? positiveTemplate : negativeTemplate;
    const clone = template.cloneNode(true);
    if (!(clone instanceof HTMLElement)) return;
    replaceHistoryFields(clone, transaction);
    const groupRows = gameHistoryRows(group).concat([...group.querySelectorAll(`[${GAME_HISTORY_ROW_ATTR}]`)]);
    const before = groupRows.find((row) => {
      const match = (row.textContent || '').match(HISTORY_TIME_PATTERN);
      return match && match[0].trim() < parts.time;
    });
    if (before?.parentElement) before.parentElement.insertBefore(clone, before);
    else if (groupRows[0]?.parentElement) groupRows[0].parentElement.appendChild(clone);
    else group.querySelector(`[${GAME_HISTORY_ROWS_ATTR}]`)?.appendChild(clone);
    nativeFingerprints.add(fingerprint);
    generatedRows.set(String(transaction.id || 'true'), clone);
  });
  groups = reconcileHistoryGroups(panel);
  new Set(groups.values()).forEach(updateDayTotal);
  renderedGameHistory = signature;
  return true;
  } finally {
    historyApplying = false;
  }
}

function autoRouletteBalanceElements() {
  const found = new Set();
  queryAllDeep('div, span').forEach((label) => {
    if (!(label instanceof HTMLElement) || !label.offsetParent || normalize(label.textContent) !== 'auto roulette') return;
    let container = label.parentElement;
    for (let depth = 0; container && depth < 7; depth += 1, container = container.parentElement) {
      const rect = container.getBoundingClientRect();
      if (rect.height > 130 || rect.width > 600) continue;
      container.querySelectorAll('span, strong, div, p').forEach((element) => {
        if (!(element instanceof HTMLElement) || element.childElementCount > 0 || !element.offsetParent) return;
        if (/^R\$\s*[\d.]+,\d{2}$/i.test((element.textContent || '').trim())) found.add(element);
      });
    }
  });
  return [...found];
}

function applyTransactions() {
  cleanupLegacyRows();
  if (!enabled || !isTransactionsPage() || currentTransactions.length === 0 || !['all', 'casino'].includes(activeCategory)) {
    restoreTransactions();
    renderedTransactions = '';
    return;
  }
  const visible = visibleTransactions();
  const signature = `${activeCategory}:${activePeriod}:${visible.map((item) => `${item.id}:${item.amount}:${item.created_at}`).join('|')}`;
  if (signature === renderedTransactions && document.querySelector(`[${TRANSACTION_ROW_ATTR}]`)) return;

  restoreTransactions();
  const houseRows = transactionRows();
  const templates = transactionTemplates(houseRows);
  if (!templates.in || !templates.out || houseRows.length === 0) return;
  const parent = houseRows[0].parentElement;
  if (!parent || !houseRows.every((row) => row.parentElement === parent)) return;

  const fragment = document.createDocumentFragment();
  visible.forEach((transaction) => {
    const template = transaction.direction === 'in' ? templates.in : templates.out;
    const clone = template.cloneNode(true);
    if (!(clone instanceof HTMLElement)) return;
    replaceCloneFields(clone, transaction);
    fragment.appendChild(clone);
  });
  parent.insertBefore(fragment, houseRows[0]);
  houseRows.forEach((row) => {
    row.dataset.iaroletaOriginalDisplay = row.style.display;
    row.style.display = 'none';
    row.setAttribute(HIDDEN_HOUSE_ROW_ATTR, 'true');
  });
  renderedTransactions = signature;
}

function applyMask() {
  if (applying || !enabled || !Number.isFinite(currentBalance)) return;
  applying = true;
  try {
    const formatted = money(currentBalance);
    const nativeBalanceElements = houseBalanceElements();
    const balanceElements = nativeBalanceElements.length > 0 ? nativeBalanceElements : candidateElements();
    for (const element of balanceElements) {
      if (!ORIGINAL.has(element)) ORIGINAL.set(element, element.textContent || '');
      const displayedBalance = formatted.replace(/^R\$\s*/, '');
      if (element.textContent !== displayedBalance) element.textContent = displayedBalance;
      
      element.setAttribute(MASKED_ATTR, 'true');
    }
    for (const element of withdrawalBalanceElements()) {
      if (!ORIGINAL.has(element)) ORIGINAL.set(element, element.textContent || '');
      const original = ORIGINAL.get(element) || '';
      const nextText = normalize(original).includes('disponivel para saque')
        ? original.replace(/R\$\s*\d{1,3}(?:\.\d{3})*(?:,\d{2})|R\$\s*\d+(?:[.,]\d{2})?/, formatted)
        : formatted;
      if (element.textContent !== nextText) element.textContent = nextText;
      fitBalanceText(element, true);
      element.setAttribute(MASKED_ATTR, 'true');
    }
    for (const element of autoRouletteBalanceElements()) {
      if (!ORIGINAL.has(element)) ORIGINAL.set(element, element.textContent || '');
      if (element.textContent !== formatted) element.textContent = formatted;
      fitBalanceText(element);
      element.setAttribute(MASKED_ATTR, 'true');
    }
    applyTransactions();
    // O histórico pode existir oculto no DOM. Preencha-o antes do primeiro clique.
    applyGameHistory();
  } finally {
    applying = false;
  }
}

async function update(force = false) {
  try {
    const result = await chrome.runtime.sendMessage({ type: 'GET_DISPLAY_BALANCE', force, house: CURRENT_HOUSE });
    if (result?.ok) {
      enabled = true;
      currentBalance = Number(result.balance);
      currentTransactions = Array.isArray(result.transactions) ? result.transactions : [];
      currentGameHistory = Array.isArray(result.gameHistory) ? result.gameHistory : [];
      currentDailyTotals = Array.isArray(result.dailyTotals) ? result.dailyTotals : [];
      applyMask();
    } else if (result?.status === 'paused' || result?.status === 'missing_key' || result?.status === 'invalid_key') {
      enabled = false;
      restore();
    }
  } catch {
    // Mantém a página original se a extensão estiver sendo recarregada.
  }
}

async function hydrateFromStorage() {
  try {
    const state = await chrome.storage.local.get(['enabled', 'houseData']);
    const cached = state.houseData || {};
    enabled = state.enabled !== false;
    if (Number.isFinite(cached.balance)) currentBalance = Number(cached.balance);
    currentTransactions = Array.isArray(cached.transactions) ? cached.transactions : [];
    currentGameHistory = Array.isArray(cached.gameHistory) ? cached.gameHistory : [];
    currentDailyTotals = Array.isArray(cached.dailyTotals) ? cached.dailyTotals : [];
    applyMask();
  } catch {
    // A atualização pela rede continua normalmente se o cache não estiver disponível.
  }
}

function warmHistoryOpening(resetDays = true) {
  if (historyOpenTimer !== null) window.clearInterval(historyOpenTimer);
  if (historyAnimationFrame !== null) window.cancelAnimationFrame(historyAnimationFrame);
  if (resetDays) {
    resetHistoryDaysOnOpen = true;
    renderedGameHistory = '';
  }
  historyWarmUntil = Date.now() + 20000;
  const applyBeforePaint = () => {
    const populated = applyGameHistory();
    if (populated || Date.now() >= historyWarmUntil) {
      historyAnimationFrame = null;
      return;
    }
    historyAnimationFrame = window.requestAnimationFrame(applyBeforePaint);
  };
  applyBeforePaint();
}

const observer = new MutationObserver(() => {
  if (applying) return;
  // O painel é criado de forma preguiçosa pela casa. Durante a abertura,
  // preencher as linhas nesta própria microtarefa evita que a lista nativa
  // parcial chegue ao próximo quadro visível.
  if (currentGameHistory.length > 0 && Date.now() < historyWarmUntil) applyGameHistory();
  if (mutationTimer !== null) return;
  mutationTimer = window.setTimeout(() => {
    mutationTimer = null;
    applyMask();
    // Se a casa criar o painel apenas ao clicar, esta mutação o preenche no
    // primeiro ciclo visual com os dados que já estavam carregados.
    if (currentGameHistory.length > 0) applyGameHistory();
  }, 150);
});
if (EXTENSION_ACTIVE) {
observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const houseChange = changes.houseData?.newValue;
  if (houseChange) {
    if (Number.isFinite(houseChange.balance)) currentBalance = Number(houseChange.balance);
    currentTransactions = Array.isArray(houseChange.transactions) ? houseChange.transactions : [];
    currentGameHistory = Array.isArray(houseChange.gameHistory) ? houseChange.gameHistory : [];
    currentDailyTotals = Array.isArray(houseChange.dailyTotals) ? houseChange.dailyTotals : [];
    renderedGameHistory = '';
    applyMask();
    // Atualizações em tempo real não devem redefinir quais dias o usuário abriu.
    warmHistoryOpening(false);
  }
  if (changes.enabled) {
    enabled = changes.enabled.newValue !== false;
    if (!enabled) restore();
  }
});

function toggleHistoryDay(event) {
  const target = event.target instanceof Element ? event.target : null;
  const panel = historyPanel();
  const clickedGroup = panel && target
    ? historyGroups(panel)
      .filter((group) => group.contains(target))
      .sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height)[0]
    : null;
  const clickedRows = clickedGroup ? historyRowsHost(clickedGroup) : null;
  if (clickedGroup && clickedRows && !clickedRows.contains(target)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const isClosed = clickedRows.style.display === 'none';
    clickedRows.style.display = isClosed ? '' : 'none';
    const dayKey = clickedGroup.getAttribute(GAME_HISTORY_GROUP_ATTR) || dayKeyFromText(clickedGroup.textContent);
    if (dayKey) {
      if (isClosed) openGeneratedDays.add(dayKey);
      else openGeneratedDays.delete(dayKey);
    }
    blockedHistoryClickUntil = Date.now() + 700;
    return true;
  }
  return false;
}

document.addEventListener('pointerdown', (event) => {
  if (toggleHistoryDay(event)) return;
  const target = event.target instanceof Element ? event.target : null;
  const label = normalize(target?.closest('button, [role="button"], a, div')?.textContent);
  if (label === 'historico' || label === 'histórico') warmHistoryOpening();
}, true);

document.addEventListener('click', (event) => {
  if (Date.now() < blockedHistoryClickUntil) {
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  const target = event.target instanceof Element ? event.target : null;
  if (toggleHistoryDay(event)) return;
  const label = normalize(target?.closest('button, [role="button"], a, div')?.textContent);
  if (label === 'historico' || label === 'histórico') {
    warmHistoryOpening(false);
  }
  const period = label === 'hoje' ? 'today'
    : label === 'ontem' ? 'yesterday'
    : label === '7 dias' ? '7days'
    : label === '30 dias' ? '30days'
    : label === '90 dias' ? '90days'
    : label === 'total' ? 'total' : null;
  if (period) {
    activePeriod = period;
    renderedTransactions = '';
    window.setTimeout(applyTransactions, 100);
  }
  const category = label === 'todas' ? 'all'
    : label === 'casino' ? 'casino'
    : label === 'depositos' ? 'deposits'
    : label === 'saques' ? 'withdrawals'
    : label === 'esporte' ? 'sports' : null;
  if (category) {
    activeCategory = category;
    renderedTransactions = '';
    window.setTimeout(applyTransactions, 100);
  }
}, true);

void hydrateFromStorage().then(() => {
  // Procura e prepara o painel nativo desde a entrada na Auto Roulette,
  // inclusive quando ele já existe oculto antes do primeiro clique.
  warmHistoryOpening(false);
  return update(false);
});
refreshTimer = window.setInterval(() => void update(false), 2000);
window.addEventListener('pagehide', () => {
  window.clearInterval(refreshTimer);
  if (mutationTimer !== null) window.clearTimeout(mutationTimer);
  if (historyOpenTimer !== null) window.clearInterval(historyOpenTimer);
  if (historyAnimationFrame !== null) window.cancelAnimationFrame(historyAnimationFrame);
}, { once: true });

window.addEventListener('resize', () => {
  if (enabled && Number.isFinite(currentBalance)) applyMask();
});
}
