// Distingue sessão inválida (definitiva: mostrar login) de falha temporária
// (rede/5xx: preservar sessão e oferecer nova tentativa).
type AuthLikeError = { name?: string; status?: number; code?: string } | null | undefined;

const DEFINITIVE_CODES = new Set([
  'session_not_found', 'refresh_token_not_found', 'refresh_token_already_used',
  'user_not_found', 'bad_jwt', 'no_authorization', 'session_expired',
]);

export function isDefinitiveAuthError(error: AuthLikeError): boolean {
  if (!error) return false;
  if (error.name === 'AuthSessionMissingError') return true;
  if (error.code && DEFINITIVE_CODES.has(error.code)) return true;
  const status = Number(error.status ?? 0);
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}
