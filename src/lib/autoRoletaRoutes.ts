export const AUTOROLETA_CANONICAL_PATH = '/autoroleta';

/**
 * Rotas comerciais do IA Roleta preservadas por compatibilidade.
 * Elas continuam alcançáveis diretamente, mas não pertencem à navegação do AutoRoleta.
 * Checkout, licenças e webhooks associados não devem ser redirecionados para outro produto.
 */
export const LEGACY_COMMERCIAL_ROUTES = [
  { path: '/oferta', kind: 'offer-br' },
  { path: '/roleta/oferta', kind: 'offer-br-alias' },
  { path: '/global', kind: 'offer-global-alias' },
  { path: '/oferta-global', kind: 'offer-global' },
  { path: '/roleta/oferta-global', kind: 'offer-global-alias' },
  { path: '/comunidade', kind: 'community' },
  { path: '/comprar/mensal', kind: 'checkout-monthly' },
  { path: '/comprar/anual', kind: 'checkout-annual' },
  { path: '/comprar/vitalicio', kind: 'checkout-lifetime' },
  { path: '/upgrade', kind: 'upgrade' },
] as const;

/**
 * Somente parâmetros necessários para atribuição, autenticação e retornos de compra
 * atravessam os aliases antigos. Parâmetros desconhecidos são descartados para que a
 * URL canônica permaneça estável. O fragmento é preservado separadamente pelo router.
 */
const PRESERVED_QUERY_KEYS = new Set([
  'plan',
  'upgrade',
  'upgrade_preview',
  'stripe',
  'session_id',
  'code',
  'token',
  'token_hash',
  'type',
  'next',
  'reset',
  'phone',
  'market',
  'lang',
  'locale',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'error',
  'error_code',
  'error_description',
]);

export function buildCanonicalAutoRoletaLocation(search: string, hash: string) {
  const incoming = new URLSearchParams(search);
  const preserved = new URLSearchParams();

  incoming.forEach((value, key) => {
    if (PRESERVED_QUERY_KEYS.has(key)) preserved.append(key, value);
  });

  const query = preserved.toString();
  return {
    pathname: AUTOROLETA_CANONICAL_PATH,
    search: query ? `?${query}` : '',
    hash,
  };
}