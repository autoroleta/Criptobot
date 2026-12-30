import { describe, expect, it } from 'vitest';
import { resetsBetween } from '@/components/roleta/AutomatoOperationsFeed';

const resets = [{ reset_at: '2026-12-02T18:54:43Z', previous_balance: 27606.15, start_balance: 35914.94 }];
describe('marcador de reinício da banca simulada', () => {
  it('aparece entre a última operação antes do reinício e a primeira depois', () => {
    expect(resetsBetween(resets, '2026-12-02T18:53:32Z', '2026-12-02T18:56:25Z')).toHaveLength(1);
  });
  it('não aparece entre duas operações depois do reinício', () => {
    expect(resetsBetween(resets, '2026-12-02T18:56:25Z', '2026-12-02T18:57:58Z')).toHaveLength(0);
  });
  it('aparece no topo quando o reinício é mais novo que todas as operações', () => {
    expect(resetsBetween(resets, '2026-12-02T18:53:32Z', null)).toHaveLength(1);
  });
});
