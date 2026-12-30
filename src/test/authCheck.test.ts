import { describe, expect, it } from 'vitest';
import { isDefinitiveAuthError } from '@/lib/authCheck';

describe('isDefinitiveAuthError', () => {
  it('sessão ausente leva ao login', () => expect(isDefinitiveAuthError({ name: 'AuthSessionMissingError', status: 400 })).toBe(true));
  it('sessão revogada (403) leva ao login', () => expect(isDefinitiveAuthError({ status: 403, code: 'session_not_found' })).toBe(true));
  it('falha de rede é temporária', () => expect(isDefinitiveAuthError({ name: 'AuthRetryableFetchError', status: 0 })).toBe(false));
  it('erro 504 é temporário', () => expect(isDefinitiveAuthError({ status: 504 })).toBe(false));
  it('excesso de tentativas (429) é temporário', () => expect(isDefinitiveAuthError({ status: 429 })).toBe(false));
});
