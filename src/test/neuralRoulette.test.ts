import { describe, expect, it } from 'vitest';
import { experiment } from '@/lib/neuralRouletteExperiment';
import { PAIRS, WINDOW, blankScore, lower95, netUnits, pairHits, prepareRounds, tally } from '@/lib/neuralRouletteData';
import { createGru } from '@/lib/rouletteGru';

const row = (i:number) => ({ round_id:`r${i}`, occurred_at:new Date(i*30000).toISOString(),numero:i%37 });
describe('laboratório neural da roleta',()=>{
  it('cada par cobre exatamente 24 casas; zero perde até na primeira entrada',()=>{
    for(let i=0;i<PAIRS.length;i++) {
      expect(Array.from({length:37},(_,n)=>pairHits(n,i)).filter(Boolean)).toHaveLength(24);
      expect(pairHits(0,i)).toBe(false);
    }
    const s=blankScore(); tally(s,0,18); tally(s,0,0); tally(s,-1,0);
    expect(s).toEqual({opportunities:3,bets:2,wins:1}); expect(netUnits(s)).toBe(-1);
    expect(lower95(s)).toBeLessThan(.5);
  });
  it('ordena, deduplica e não usa o próprio alvo nem cruza uma interrupção do feed',()=>{
    const first=Array.from({length:WINDOW+1},(_,i)=>row(i));
    const later=Array.from({length:WINDOW+1},(_,i)=>row(50+i));
    const p=prepareRounds([...later,...first,first[1]].reverse());
    expect(p.rounds).toBe(2*(WINDOW+1)); expect(p.examples).toHaveLength(2);
    expect(p.examples[0].x).toEqual(first.slice(0,WINDOW).map(r=>r.numero));
    expect(p.examples[0].y).toBe(first[WINDOW].numero);
    expect(p.examples[1].x).toEqual(later.slice(0,WINDOW).map(r=>r.numero));
  });
  it('inicia o teste com 500 rodadas únicas, contando os giros de contexto',()=>{
    const rounds=Array.from({length:500},(_,i)=>row(i));
    expect(experiment([...rounds.slice(0,499),rounds[0]])).toMatchObject({state:'collecting',total:499});
    expect(experiment(rounds)).toMatchObject({state:'tested',total:500,usable:500-WINDOW});
  });
  it('continua coletando se uma interrupção deixa poucas sequências válidas',()=>{
    const rounds=Array.from({length:500},(_,i)=>row(i<250?i:i+10));
    expect(experiment(rounds)).toMatchObject({state:'collecting',total:500,usable:500-2*WINDOW});
  });
  it('a GRU atualiza sua previsão após treino com um padrão sintético',()=>{
    const model=createGru(), x=Array(WINDOW).fill(18) as number[];
    const before=model.predict(x); expect(createGru().predict(x)).toEqual(before);
    model.train(Array.from({length:256},(_,at)=>({x,y:18,at})));
    const after=model.predict(x);
    expect(after.probability).toBeGreaterThan(before.probability);
    expect(pairHits(18,after.pair)).toBe(true);
  });
});
