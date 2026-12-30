import { describe, it, expect } from 'vitest';
import { normalizeBrPhoneDigits } from '@/components/roleta/AutoRoletaRegisterModal';
describe('normalizeBrPhoneDigits', () => {
  it('remove o 55 de quem digita com código do país', () => expect(normalizeBrPhoneDigits('+55 (41) 99639-7358')).toBe('41996397358'));
  it('mantém número normal com DDD', () => expect(normalizeBrPhoneDigits('(75) 98331-6931')).toBe('75983316931'));
});
