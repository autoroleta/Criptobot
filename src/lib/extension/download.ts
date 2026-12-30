import popup from './popup.html?raw';
import script from './popup.js?raw';
import background from './background.js?raw';
import content from './content.js?raw';
import lifecycle from './nativeLifecycle.js?raw';

export const EXTENSION_VERSION = '2.1.2';

const HOUSE_PAGES = ['https://*.1win.lat/*', 'https://*.1wldzp.life/*'];
const GAME_PAGES = [...HOUSE_PAGES, 'https://*.pragmaticplaylive.net/*', 'https://*.pragmaticplay.net/*'];

// Reuse the attached native layout, but replace its old extension messaging
// and startup with the OperAI lifecycle. Keep both in the same isolated scope.
export function buildNativeContent() {
  const endOfLayout = content.indexOf('\nasync function update(force = false) {');
  if (endOfLayout === -1) throw new Error('invalid_native_layout');
  const source = content.slice(0, endOfLayout);
  const startOfHistory = source.indexOf('function applyGameHistory() {');
  const endOfHistory = source.indexOf('function autoRouletteBalanceElements() {', startOfHistory);
  if (startOfHistory === -1 || endOfHistory === -1) throw new Error('invalid_native_history_layout');
  const layout = `${source.slice(0, startOfHistory)}function applyGameHistory() { return renderOperaiGameHistory(); }\n\n${source.slice(endOfHistory)}`
    .replace('function createHistoryGroup(parts, sourceGroup, panel) {', 'function createHistoryGroup(parts, sourceGroup, panel, templateRow) {')
    .replace('  const clonedRows = gameHistoryRows(clone);\n  const rowsHost = clonedRows[0]?.parentElement;', `  const path = [];
  for (let node = templateRow; node && node !== sourceGroup; node = node.parentElement) {
    if (!node.parentElement) return null;
    path.unshift([...node.parentElement.children].indexOf(node));
  }
  if (path.length === 0) return null;
  let rowsHost = path.slice(0, -1).reduce((node, index) => node?.children[index], clone);
  const clonedRows = gameHistoryRows(clone);`)
    .replace('  rowsHost.replaceChildren();', `  if (rowsHost === clone) {
    clonedRows.forEach((row) => row.remove());
    rowsHost = document.createElement('div');
    clone.appendChild(rowsHost);
  } else rowsHost.replaceChildren();`)
    .replace("  rowsHost.style.display = parts.key === currentSaoPauloDayKey() || openGeneratedDays.has(parts.key) ? '' : 'none';", "  rowsHost.style.display = openGeneratedDays.has(parts.key) ? '' : 'none';")
    .replace('const sourceParent = sourceGroup.parentElement;', "clone.removeAttribute('id');\n  const sourceParent = sourceGroup.parentElement;")
    .replace("host === '1win.lat' || host.endsWith('.1win.lat')", "host === '1win.lat' || host.endsWith('.1win.lat') || host === '1wldzp.life' || host.endsWith('.1wldzp.life')")
    .replace('|domingo)-feira,', '|domingo)(?:-feira)?,')
    .replace('MONTHS.indexOf(normalize(values.month))', 'MONTHS.findIndex((month) => normalize(month) === normalize(values.month))')
    .replace('MONTHS.indexOf(normalize(match[3]))', 'MONTHS.findIndex((month) => normalize(month) === normalize(match[3]))')
    .replace("  if (!enabled || !isTransactionsPage() || currentTransactions.length === 0 || !['all', 'casino'].includes(activeCategory)) {", "  if (!enabled || !isTransactionsPage() || !['all', 'casino'].includes(activeCategory)) {")
    .replace('  if (!templates.in || !templates.out || houseRows.length === 0) return;', "  if (!houseRows.length || visible.some((item) => !templates[item.direction])) return;")
    .replace("    if (dayKey && rowsHost instanceof HTMLElement) rowsHost.style.display = dayKey === currentDayKey ? '' : 'none';", "    if (dayKey && rowsHost instanceof HTMLElement && group.hasAttribute(GAME_HISTORY_GROUP_ATTR)) rowsHost.style.display = dayKey === currentDayKey ? '' : 'none';")
    .replace("  const sourceParent = sourceGroup.parentElement;", `  clone.addEventListener('click', (event) => {
    if (rowsHost.contains(event.target)) return;
    const opening = rowsHost.style.display === 'none';
    rowsHost.style.display = opening ? '' : 'none';
    if (opening) openGeneratedDays.add(parts.key);
    else openGeneratedDays.delete(parts.key);
  });
  const sourceParent = sourceGroup.parentElement;`)
    .replace('    headerTotal.textContent = positiveMoney(total);', "    const formattedTotal = total < 0 ? signedMoney(total) : positiveMoney(total);\n    if (headerTotal.textContent !== formattedTotal) headerTotal.textContent = formattedTotal;")
    .replace('    const clone = template.cloneNode(true);\n    if (!(clone instanceof HTMLElement)) return;\n    replaceCloneFields', '    const clone = template.cloneNode(true);\n    if (!(clone instanceof HTMLElement)) return;\n    clone.removeAttribute(\'id\');\n    clone.title = \'OperAI · Transação simulada\';\n    replaceCloneFields')
    .replace("(text.includes('casino') || ROULETTE_NAME.test(text) || text.includes('aprovado'));", "(text.includes('casino') || ROULETTE_NAME.test(text) || text.includes('aprovado') || document.querySelector(`[${HIDDEN_HOUSE_ROW_ATTR}]`));")
    // The demo must not present simulated funds as available for withdrawal.
    .replace('of withdrawalBalanceElements()) {', 'of []) {')
    .replace("      if (!ORIGINAL.has(element)) ORIGINAL.set(element, element.textContent || '');\n      const displayedBalance", `      if (element.closest('[class*="saque" i], [id*="saque" i], [class*="withdraw" i], [class*="cashier" i], [data-testid*="withdraw" i], [class*="deposit" i], [class*="transaction" i], [class*="history" i]')) continue;
      if (!element.matches('[class*="adaptive-balance_number"]') && !contextIsSafe(element)) continue;
      if (!ORIGINAL.has(element) || element.textContent !== lastDisplayedBalances.get(element)) ORIGINAL.set(element, element.textContent || '');
      const displayedBalance`)
    .replace('      if (element.textContent !== displayedBalance) element.textContent = displayedBalance;', '      if (element.textContent !== displayedBalance) element.textContent = displayedBalance;\n      lastDisplayedBalances.set(element, displayedBalance);')
    .replace("  if (signature === renderedTransactions && document.querySelector(`[${TRANSACTION_ROW_ATTR}]`)) return;", "  if (signature === renderedTransactions && document.querySelector(`[${HIDDEN_HOUSE_ROW_ATTR}]`) && !transactionRows().some(row => !row.closest(`[${TRANSACTION_ROW_ATTR}]`)) && document.querySelectorAll(`[${TRANSACTION_ROW_ATTR}]`).length === visible.length) return;");
  return `(() => {\n'use strict';\nconst lastDisplayedBalances = new WeakMap();\n${layout}\n${lifecycle}\n})();`;
}

const installGuide = `OperAI • Real Simulado — 1win (v${EXTENSION_VERSION})

O saldo e os históricos simulados aparecem nos campos nativos da 1win neste navegador, sem painel flutuante. Não representam dinheiro disponível e não movimentam a conta. A visualização depende dos campos e linhas nativas disponíveis na página.

1. Extraia OperAI-Chrome.zip.
2. Abra chrome://extensions e habilite o Modo do desenvolvedor.
3. Se já tem a extensão OperAI, substitua os arquivos da pasta original e clique em Recarregar. Caso contrário, clique em Carregar sem compactação e selecione a pasta extraída.
4. Fixe o ícone OperAI. Se ainda não estiver conectado, cole a chave de Ajustes → Extensão do OperAI e clique em Conectar.
5. Recarregue a 1win e abra o Histórico na 1win Portuguese Roulette ou na 1win Auto Roulette. As rodadas simuladas das duas mesas aparecem com o nome correto.
6. Para voltar à exibição original, remova a chave pelo ícone ou desative a extensão e recarregue a página.
`;

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ZIP (STORE): the small UTF-8 files need no compression or external library.
function packageFiles(files: Record<string, string>) {
  const encoder = new TextEncoder();
  const entries = Object.entries(files).map(([filename, text]) => ({
    name: encoder.encode(filename), data: encoder.encode(text),
  }));
  const directory = entries.reduce((n, file) => n + 30 + file.name.length + file.data.length, 0);
  const directorySize = entries.reduce((n, file) => n + 46 + file.name.length, 0);
  const bytes = new Uint8Array(directory + directorySize + 22);
  const view = new DataView(bytes.buffer);
  const u16 = (offset: number, value: number) => view.setUint16(offset, value, true);
  const u32 = (offset: number, value: number) => view.setUint32(offset, value, true);
  let local = 0;
  let central = directory;
  for (const { name, data } of entries) {
    u32(local, 0x04034b50);
    u16(local + 4, 20); // ZIP 2.0
    u16(local + 6, 0x0800); // UTF-8
    u16(local + 12, 0x0021); // DOS date 1980-01-01
    u32(local + 14, crc32(data));
    u32(local + 18, data.length);
    u32(local + 22, data.length);
    u16(local + 26, name.length);
    bytes.set(name, local + 30);
    bytes.set(data, local + 30 + name.length);

    u32(central, 0x02014b50);
    u16(central + 4, 20);
    // The fields from version needed through extra field length are identical.
    bytes.set(bytes.subarray(local + 4, local + 30), central + 6);
    u32(central + 42, local);
    bytes.set(name, central + 46);
    local += 30 + name.length + data.length;
    central += 46 + name.length;
  }
  u32(central, 0x06054b50);
  u16(central + 8, entries.length);
  u16(central + 10, entries.length);
  u32(central + 12, directorySize);
  u32(central + 16, directory);
  return bytes;
}

// Only the same public project key used by the web app may enter the ZIP.
// Never package an account token, extension key or service-role credential.
function isPublicKey(key: string) {
  if (/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)) return true;
  if (!/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return false;
  try {
    const payload = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).role === 'anon';
  } catch { return false; }
}

export function buildExtensionZip(projectUrl: string, publicKey: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  const url = new URL(projectUrl);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('invalid_project');
  if (!isPublicKey(publicKey)) throw new Error('invalid_public_key');
  const endpoint = new URL('/rest/v1/rpc/operai_extension_roulette_snapshot', url.origin);
  const manifest = {
    manifest_version: 3,
    name: 'OperAI • Real Simulado',
    version: EXTENSION_VERSION,
    description: 'Exibe o saldo e o histórico do Real Simulado nos campos nativos da 1win.',
    minimum_chrome_version: '115',
    action: { default_popup: 'popup.html', default_title: 'OperAI • Real Simulado' },
    permissions: ['storage'],
    host_permissions: [...HOUSE_PAGES, `${url.origin}/*`],
    background: { service_worker: 'background.js' },
    content_scripts: [{ matches: GAME_PAGES, js: ['content.js'], all_frames: true, run_at: 'document_start' }],
  };
  return packageFiles({
    'manifest.json': JSON.stringify(manifest, null, 2),
    'popup.html': popup,
    'popup.js': script,
    'background.js': background.replace('__OPERAI_ENDPOINT__', endpoint.href).replace('__OPERAI_PUBLIC_KEY__', publicKey),
    'content.js': buildNativeContent(),
    'LEIA-ME.txt': installGuide,
  });
}

export function downloadExtension() {
  const bytes = buildExtensionZip(import.meta.env.VITE_SUPABASE_URL);
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'OperAI-Chrome.zip';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
