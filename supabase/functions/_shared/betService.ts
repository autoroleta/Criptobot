// Escolha central do serviço de apostas por conta. A conta de suporte autorizada
// usa exclusivamente o betsvc-next; todas as outras continuam no endpoint atual.
// Sem fallback: se o endpoint isolado faltar, a conta autorizada é recusada.

export const SUPPORT_TEST_USER_ID = '5582f640-3537-4de5-ada1-8406e4cffb07';
export const SUPPORT_TEST_EMAIL = 'suporte@autoroleta.com.br';

const PROD_HOSTS = ['187.77.240.224', '187.77.240.224.nip.io', 'localhost', '127.0.0.1'];
const NEXT_HOSTS = ['187.77.240.224', 'localhost', '127.0.0.1'];
const NEXT_PORTS = ['17037'];

export class BetServiceError extends Error {}

type AccountRow = { user_id: string; username: string | null } | null | undefined;
type Env = (name: string) => string | undefined;

/** Contas autorizadas (user_id + conta 1win vinculada) para betsvc-next e apostas avançadas no Real. */
export const ADVANCED_ACCOUNTS: ReadonlyArray<{ userId: string; email: string }> = [
  { userId: SUPPORT_TEST_USER_ID, email: SUPPORT_TEST_EMAIL },
  { userId: '98589cf1-9e39-4d2a-9239-78675bd8cf57', email: 'datacompy71@gmail.com' },
];

/** Autoriza só pelo user_id autenticado E a conta 1win vinculada lida do banco. */
export function isSupportTestAccount(userId: string | null | undefined, account: AccountRow): boolean {
  if (!userId || !account || account.user_id !== userId) return false;
  const email = (account.username ?? '').trim().toLowerCase();
  return ADVANCED_ACCOUNTS.some((a) => a.userId === userId && a.email === email);
}

export const TEST_ROUTING_USER_ID = '98589cf1-9e39-4d2a-9239-78675bd8cf57';
export const TEST_ROUTING_EMAIL = 'datacompy71@gmail.com';

export type BetService = { kind: 'prod' | 'next' | 'sim'; environment: 'production' | 'test' | 'simulated'; port: string; wsBase: URL; betUrl: URL; balanceUrl: (email: string) => URL };

/** Resolve o endpoint. Lança BetServiceError('betsvc_next_unavailable') sem cair para produção. */
export function resolveBetService(userId: string | null | undefined, account: AccountRow, env: Env = (n) => (globalThis as unknown as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(n), useTest = false): BetService {
  const apiKey = env('BETSVC_API_KEY');
  // Só a conta de teste (user_id + conta 1win vinculada), com o destino Teste escolhido no admin, usa o betsvc-next.
  const next = useTest && userId === TEST_ROUTING_USER_ID && !!account && account.user_id === userId && (account.username ?? '').trim().toLowerCase() === TEST_ROUTING_EMAIL;
  const raw = next ? env('BETSVC_NEXT_WS_URL') : env('BETSVC_WS_URL');
  const fail = () => { throw new BetServiceError(next ? 'betsvc_next_unavailable' : 'service_not_configured'); };
  if (!apiKey || !raw || !/^wss?:\/\//.test(raw)) fail();
  let wsBase: URL;
  try { wsBase = new URL(raw!); } catch { return fail() as never; }
  if (next ? !(NEXT_HOSTS.includes(wsBase.hostname) && NEXT_PORTS.includes(wsBase.port)) : !PROD_HOSTS.includes(wsBase.hostname)) fail();
  if (!next && NEXT_PORTS.includes(wsBase.port)) fail(); // produção nunca aponta para a instância isolada
  const betUrl = new URL(wsBase); betUrl.pathname = '/bet'; betUrl.search = new URLSearchParams({ api_key: apiKey! }).toString();
  const balanceUrl = (email: string) => {
    const u = new URL(wsBase.href.replace(/^ws/, 'http')); u.pathname = '/balance';
    u.search = new URLSearchParams({ email, api_key: apiKey! }).toString(); return u;
  };
  return { kind: next ? 'next' : 'prod', environment: next ? 'test' : 'production', port: wsBase.port || (wsBase.protocol === 'wss:' ? '443' : '80'), wsBase, betUrl, balanceUrl };
}

/** Novos tipos liberados para todo usuário autenticado com a própria conta 1win vinculada. */
export function canUseAdvancedKinds(userId: string | null | undefined, account: AccountRow) {
  return !!userId && !!account && account.user_id === userId;
}

type RoutingDb = { from(t: string): any };

/** Quem pede a rota: a aposta de Roleta, a aposta de Crash ou conexão/saldo/handshake. */
// 'balance' = balance shown/used as session base; follows the simulator while simulated mode is on.
export type BetPurpose = 'roulette_bet' | 'crash_bet' | 'connect' | 'balance';

/** Modo Real Simulado: só esta conta (user_id + e-mail vinculado). Nunca contata a 1win. */
export const SIM_REAL_USER_ID = TEST_ROUTING_USER_ID;
export const SIM_REAL_EMAIL = TEST_ROUTING_EMAIL;

export function isSimulatedRealAccount(userId: string | null | undefined, account: AccountRow): boolean {
  // A conta 1win vinculada pode ter outro e-mail (ex.: @1win.com); vale a linha do próprio user_id.
  return !!userId && userId === SIM_REAL_USER_ID && !!account && account.user_id === userId &&
    (account.username ?? '').trim().length > 3;
}

/**
 * Portão de operação multi-moeda. Operar fora de BRL exige conferência por
 * resultado (a 1win não expõe o saldo absoluto nessas moedas), então enquanto
 * o caminho não estiver validado SÓ as contas abaixo podem operar em outra
 * moeda. Qualquer outra conta é forçada a BRL, mantendo o comportamento atual.
 */
export const MULTI_CURRENCY_USER_IDS: ReadonlySet<string> = new Set([
  '6cc77606-c792-4f86-b5ed-662d897295c9', // datacompy@terra.com.br (conta de teste)
]);

export function multiCurrencyAllowed(userId: string | null | undefined, account: AccountRow): boolean {
  return !!userId && MULTI_CURRENCY_USER_IDS.has(userId) && !!account && account.user_id === userId;
}

/**
 * Moeda efetiva de operação da conta. Devolve a moeda escolhida (maiúscula) só
 * para contas liberadas e com a coluna preenchida; caso contrário, 'BRL'. É o
 * único ponto que decide se uma operação sai do real — todo o resto consulta aqui.
 */
export function effectiveOperatingCurrency(
  userId: string | null | undefined,
  account: AccountRow,
  operatingCurrency: string | null | undefined,
): string {
  const cur = (operatingCurrency ?? '').trim().toUpperCase();
  if (!cur || cur === 'BRL') return 'BRL';
  return multiCurrencyAllowed(userId, account) ? cur : 'BRL';
}

/** Endpoints do simulador (função própria do backend), com chave separada da do betsvc. */
export function simulatedBetService(env: Env = (n) => (globalThis as unknown as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(n)): BetService {
  const base = env('SUPABASE_URL'); const key = env('SIM_BETSVC_KEY');
  if (!base || !key || !/^https:\/\//.test(base)) throw new BetServiceError('simulated_service_not_configured');
  const wsBase = new URL(base.replace(/^https/, 'wss')); wsBase.pathname = '/functions/v1/iautobet-sim-betsvc';
  const betUrl = new URL(wsBase); betUrl.pathname += '/bet'; betUrl.search = new URLSearchParams({ api_key: key }).toString();
  const balanceUrl = (email: string) => {
    const u = new URL(wsBase.href.replace(/^wss/, 'https')); u.pathname += '/balance';
    u.search = new URLSearchParams({ email, api_key: key }).toString(); return u;
  };
  return { kind: 'sim', environment: 'simulated', port: '443', wsBase, betUrl, balanceUrl };
}

/** Lê o destino escolhido no admin; só a conta de teste pode ter "test". Erro de leitura = produção.
 *  Modo Real Simulado ligado: aposta de Roleta vai ao simulador, Crash é recusado,
 *  conexão/saldo seguem no serviço real. Se não der para ler o modo, apostas são recusadas.
 *  A elegibilidade (conta de teste ou influencer) é garantida no banco pelo trigger de guarda
 *  guard_iautobet_simulated_real_user: se existe linha com enabled, a aposta vai ao simulador. */
export async function resolveBetServiceFor(db: RoutingDb, userId: string | null | undefined, account: AccountRow, purpose: BetPurpose = 'connect'): Promise<BetService> {
  if (purpose !== 'connect' && userId) {
    const { data, error } = await db.from('iautobet_simulated_real_mode').select('enabled').eq('user_id', userId).maybeSingle();
    if (error) throw new BetServiceError('simulated_mode_unknown');
    if (data?.enabled === true) {
      if (purpose === 'crash_bet') throw new BetServiceError('simulated_mode_crash_blocked');
      return simulatedBetService();
    }
  }
  let useTest = false;
  if (userId === TEST_ROUTING_USER_ID) {
    const { data } = await db.from('operai_test_routing').select('environment').eq('user_id', userId).maybeSingle();
    useTest = data?.environment === 'test';
  }
  return resolveBetService(userId, account, undefined, useTest);
}
