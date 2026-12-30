/* global chrome, EXTENSION_ACTIVE, CURRENT_HOUSE, currentBalance, currentTransactions,
          currentGameHistory, currentDailyTotals, enabled, applyMask, restore, normalize,
          activePeriod, activeCategory, renderedTransactions, resetHistoryDaysOnOpen,
          applyGameHistory, deepRoots, restoreGameHistory, renderedGameHistory, historyPanel,
          gameHistoryRows, historyGroup, dayKeyFromText, GAME_HISTORY_GROUP_ATTR,
          GAME_HISTORY_ROWS_ATTR, openGeneratedDays, currentSaoPauloDayKey,
          resetHistoryDayExpansion, isNativeWinningHistoryRow, saoPauloParts,
          createHistoryGroup, replaceHistoryFields, updateDayTotal */

// Keep the house DOM intact under the replacement so turning off the simulator
// immediately reveals the original view (including the house's own listeners).
const nativeHistoryDisplays = new Map();
let lastHistoryPanel = null;
let lastHistoryGroups = [];
let displayedHistoryGroups = [];

function restoreOperaiGameHistory(resetExpansion = false) {
  restoreGameHistory();
  for (const [group, { value, priority }] of nativeHistoryDisplays) {
    if (group.style.getPropertyValue('display') !== 'none' || group.style.getPropertyPriority('display') !== 'important') continue;
    if (value) group.style.setProperty('display', value, priority);
    else group.style.removeProperty('display');
  }
  nativeHistoryDisplays.clear();
  lastHistoryPanel = null;
  lastHistoryGroups = [];
  displayedHistoryGroups = [];
  renderedGameHistory = '';
  if (resetExpansion) openGeneratedDays.clear();
}

function renderOperaiGameHistory() {
  if (!enabled) return false;
  const panel = historyPanel();
  if (!panel) {
    if (lastHistoryPanel) restoreOperaiGameHistory(true);
    return false;
  }
  const rows = gameHistoryRows(panel).filter((row) => !row.closest(`[${GAME_HISTORY_GROUP_ATTR}]`));
  const nativeGroups = [...new Set(rows.map((row) => historyGroup(row, panel)))];
  const templates = nativeGroups.filter((group) => group && group !== panel && dayKeyFromText(group.textContent));
  if (!templates.length || templates.length !== nativeGroups.length) return false;
  const signature = JSON.stringify([currentGameHistory, currentDailyTotals]);
  const reset = resetHistoryDaysOnOpen || panel !== lastHistoryPanel;
  if (reset) {
    openGeneratedDays.clear();
    openGeneratedDays.add(currentSaoPauloDayKey());
    resetHistoryDaysOnOpen = false;
  }
  if (panel === lastHistoryPanel && signature === renderedGameHistory &&
      templates.every((group) => group.style.getPropertyValue('display') === 'none' && group.style.getPropertyPriority('display') === 'important') &&
      templates.length === lastHistoryGroups.length && templates.every((group) => lastHistoryGroups.includes(group)) &&
      displayedHistoryGroups.every((group) => panel.contains(group))) {
    if (reset) resetHistoryDayExpansion(panel);
    return true;
  }

  restoreOperaiGameHistory();
  const winning = rows.find(isNativeWinningHistoryRow) || rows.find((row) => !/-\s*R\$/i.test(row.textContent)) || rows[0];
  const losing = rows.find((row) => /-\s*R\$/i.test(row.textContent)) || rows[0];
  const byDay = new Map();
  const ids = new Set();
  const ordered = [...currentGameHistory].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  for (const item of ordered) {
    if (!item.id || ids.has(item.id) || !Number.isFinite(item.history_amount) || !Number.isFinite(item.wager_amount)) continue;
    const parts = saoPauloParts(item.created_at);
    if (!parts) continue;
    const items = byDay.get(parts.key) || [];
    if (items.length >= 50) continue;
    items.push({ parts, item });
    byDay.set(parts.key, items);
    ids.add(item.id);
  }

  for (const items of byDay.values()) {
    const group = createHistoryGroup(items[0].parts, templates[0], panel, rows.find((row) => templates[0].contains(row)));
    const host = group?.querySelector(`[${GAME_HISTORY_ROWS_ATTR}]`);
    if (!host) { restoreOperaiGameHistory(); return false; }
    for (const { item } of items) {
      const row = (item.history_amount < 0 ? losing : winning).cloneNode(true);
      replaceHistoryFields(row, item);
      host.appendChild(row);
    }
    updateDayTotal(group);
    displayedHistoryGroups.push(group);
  }
  for (const group of templates) {
    nativeHistoryDisplays.set(group, { value: group.style.getPropertyValue('display'), priority: group.style.getPropertyPriority('display') });
    group.style.setProperty('display', 'none', 'important');
  }
  lastHistoryPanel = panel;
  lastHistoryGroups = templates;
  renderedGameHistory = signature;
  return true;
}

// The native DOM can be recreated by the house at any time (SPA or game iframe).
// This lifecycle only consumes snapshots verified by the OperAI service worker.
if (EXTENSION_ACTIVE) {
  const periods = new Map(Object.entries({
    hoje: 'today', ontem: 'yesterday', '7 dias': '7days', 'ultimos 7 dias': '7days',
    '30 dias': '30days', 'ultimos 30 dias': '30days', '90 dias': '90days',
    'ultimos 90 dias': '90days', total: 'total', 'todo o periodo': 'total',
  }));
  const categories = new Map(Object.entries({
    todas: 'all', todos: 'all', 'todas as transacoes': 'all', casino: 'casino',
    cassino: 'casino', depositos: 'other', saques: 'other', esportes: 'other',
  }));
  const observed = new WeakSet();
  let paint = 0;
  let resetTimer = 0;
  let pending = false;
  let generation = 0;
  let expiresAt = 0;
  let warmUntil = 0;
  let page = location.href;

  function clear() {
    clearTimeout(resetTimer);
    enabled = false;
    currentBalance = null;
    currentTransactions = [];
    currentGameHistory = [];
    currentDailyTotals = [];
    expiresAt = 0;
    restoreNativeView();
  }

  function restoreNativeView() {
    restoreOperaiGameHistory(true);
    restore();
  }

  function render() {
    if (page !== location.href) {
      page = location.href;
      activePeriod = 'today';
      activeCategory = 'all';
    }
    if (!enabled || !expiresAt) return;
    if (Date.now() >= expiresAt || document.hidden) { clear(); return; }
    // Do not rewrite the balance while the house shows a sign-in form.
    if ([...document.querySelectorAll('input[type="password"]')].some((input) => input.getClientRects().length)) {
      restoreNativeView();
      return;
    }
    for (const root of deepRoots()) {
      if (observed.has(root)) continue;
      observed.add(root);
      observer.observe(root, { childList: true, characterData: true, subtree: true });
    }
    applyMask();
  }

  function schedule() {
    if (paint) return;
    paint = requestAnimationFrame(() => {
      paint = 0;
      render();
    });
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document, { childList: true, characterData: true, subtree: true });
  observed.add(document);

  async function update(force = false) {
    if (document.hidden || pending) return;
    pending = true;
    const turn = generation;
    try {
      const data = await chrome.runtime.sendMessage({ type: 'GET_DISPLAY_BALANCE', house: CURRENT_HOUSE, force });
      if (turn !== generation) return;
      if (data?.ok !== true || data.house !== CURRENT_HOUSE || !Number.isFinite(data.balance)) { clear(); return; }
      enabled = true;
      currentBalance = data.balance;
      currentTransactions = Array.isArray(data.transactions) ? data.transactions : [];
      currentGameHistory = Array.isArray(data.gameHistory) ? data.gameHistory : [];
      currentDailyTotals = Array.isArray(data.dailyTotals) ? data.dailyTotals : [];
      expiresAt = Date.now() + 15000;
      clearTimeout(resetTimer);
      resetTimer = setTimeout(clear, 15000);
      render();
    } catch {
      if (turn === generation) clear();
    } finally {
      pending = false;
      if (turn !== generation && !document.hidden) void update(true);
    }
  }

  function onNativeControl(event) {
    const target = event.composedPath()[0];
    if (!(target instanceof Element) || !enabled || document.hidden) return;
    const label = normalize(target.closest('button, [role="button"], [role="tab"], a')?.textContent || target.textContent);
    if (label === 'historico' || label === 'history') {
      if (event.type === 'pointerdown' || Date.now() >= warmUntil) resetHistoryDaysOnOpen = true;
      warmUntil = Date.now() + 1000;
      if (!applyGameHistory()) schedule();
    }
    if (event.type !== 'click') return;
    const period = periods.get(label);
    const category = categories.get(label);
    if ((!period || period === activePeriod) && (!category || category === activeCategory)) return;
    if (period) activePeriod = period;
    if (category) activeCategory = category;
    renderedTransactions = '';
    schedule();
  }

  document.addEventListener('pointerdown', onNativeControl, true);
  document.addEventListener('click', onNativeControl, true);
  document.addEventListener('visibilitychange', () => {
    generation++;
    if (document.hidden) clear();
    else void update(true);
  });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('pagehide', () => { generation++; clear(); });
  window.addEventListener('pageshow', () => { void update(); });
  window.setInterval(update, 5000);
  void update();
}
