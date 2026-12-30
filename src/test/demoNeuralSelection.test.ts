import { describe, expect, it } from 'vitest';
import { distil } from '../../supabase/functions/roleta-neural-train/model';
import { propose, gross } from '../../supabase/functions/roleta-neural-train/catalog';
import { ENTRY_KIND_OPTIONS, MULTI_TYPES, multiMaxCount } from '@/components/roleta/EntryKindPicker';

// Each eligible trigger in the holdout is followed by zero (both legs lose).
// Repeated zeros are separate, contiguous rounds, not missing observations.
const rounds = (count: number) => Array.from({length: count}, (_, i) => ({
  round_id: String(i), occurred_at: new Date(Date.UTC(2026, 0, 1) + i * 30000).toISOString(),
  numero: i < 300 ? 1 : 0,
}));

describe('seleção neural relativa no Demo', () => {
  it('aguarda as 500 rodadas', () => expect(distil(rounds(499))).toEqual([]));
  it('constrói todos os tipos do seletor e respeita quantidade, geometria e teto', () => {
    const p=Float64Array.from({length:37},(_,i)=>i+1);
    for(const {id} of ENTRY_KIND_OPTIONS) expect(propose(id,p,false)?.bet_items.length).toBeGreaterThan(0);
    for(const {id} of MULTI_TYPES) for(let n=1;n<=multiMaxCount(id);n++) {
      const items=propose(`multi:${id}:${n}`,p,false)!.bet_items;
      expect(new Set(items.map(i=>i.key)).size).toBe(n);
      expect(new Set(items.flatMap(i=>i.numbers)).size).toBeLessThanOrEqual(30);
    }
    expect(propose('multi:split:16',p,false)).toBeNull();
    expect(gross(propose('multi:number:1',p,true)!.bet_items[0],true)).toBe(30);
  });
  it('destila seleções heterogêneas sem substituir um tipo por outro', () => {
    const kinds=['combo:color+dozen','race_tiers','multi:split:13','single_parity','two_dozens_two_columns'];
    const candidates=distil(rounds(500),kinds);
    expect(candidates.map(c=>c.kind)).toEqual(kinds);
    expect(candidates.map(c=>c.bet_items.length)).toEqual([2,12,13,1,4]);
    expect(candidates.every(c=>c.pattern.startsWith('gru:v2:') && c.backtest.validation_operations>0)).toBe(true);
  });
  it('mantém uma alternativa de cada família mesmo com retorno negativo', () => {
    const candidates = distil(rounds(500));
    expect(candidates.map(c => c.kind)).toEqual(['two_dozens','two_columns']);
    expect(candidates.every(c => c.backtest.operations > 0 && c.backtest.profit_units < 0)).toBe(true);
  });
});
