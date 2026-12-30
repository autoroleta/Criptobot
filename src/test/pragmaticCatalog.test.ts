import { describe, expect, it } from 'vitest';
import { validatePage } from '../../supabase/functions/_shared/pragmaticCatalog';

const source_instance_id = '11111111-1111-4111-8111-111111111111';
const row = (seq: string, game_id: string, number = 17, table_id = '205') => ({
  seq, provider: 'pragmatic', game_type: 'roulette', table_id, table_name: 'Speed_Roulette_2',
  game_id, number, observed_at: '2026-09-29T13:00:10Z',
});

describe('consumo do catálogo Pragmatic', () => {
  it('mantém números consecutivos iguais quando as identidades são diferentes', () => {
    const page = validatePage({ mode: 'incremental', source_instance_id, next_cursor: '1002', has_more: false,
      items: [row('1001', 'exemplo-1001'), row('1002', 'exemplo-1002')] }, 'incremental', ['205'], '1000');
    expect(page.items).toHaveLength(2);
  });
  it('não descarta a mesma identidade em outra mesa', () => {
    const page = validatePage({ mode: 'snapshot', source_instance_id, high_watermark: '1003',
      items: [row('1001', 'mesmo-id'), row('1003', 'mesmo-id', 17, '203')] }, 'snapshot', ['203', '205']);
    expect(page.items).toHaveLength(2);
  });
  it('rejeita identidade repetida com número divergente', () => {
    expect(() => validatePage({ mode: 'snapshot', source_instance_id, high_watermark: '1003',
      items: [row('1001', 'mesmo-id'), row('1003', 'mesmo-id', 8)] }, 'snapshot', ['205'])).toThrow('duplicate_round_conflict');
  });
  it('rejeita IDs ausentes, 00 e cursor que salta uma página', () => {
    for (const invalid of [{ ...row('1', ''), game_id: '' }, { ...row('1', 'a'), number: '00' }]) {
      expect(() => validatePage({ mode: 'snapshot', source_instance_id, high_watermark: '2', items: [invalid] },
        'snapshot', ['205'])).toThrow();
    }
    expect(() => validatePage({ mode: 'incremental', source_instance_id, next_cursor: '3', has_more: true,
      items: [row('2', 'a')] }, 'incremental', ['205'], '1')).toThrow('invalid_pagination');
  });
  it('permite página vazia que avança depois de rodadas de outras mesas', () => {
    expect(validatePage({ mode: 'incremental', source_instance_id, next_cursor: '2000', has_more: false,
      items: [] }, 'incremental', ['205'], '1000').next_cursor).toBe('2000');
  });
});
