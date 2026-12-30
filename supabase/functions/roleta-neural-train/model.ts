import { hasNeuralSample } from '../_shared/neuralSample.ts';
import { gross, propose, readingPool, regions, type Item } from './catalog.ts';
import { teacher, type Row } from './teacher.ts';
export type Round = { round_id: string; occurred_at: string; numero: number };
function examples(rounds:Round[]) {
  const seen=new Set<string>(); let tail:number[]=[]; const rows:Row[]=[];
  const clean=rounds.filter(r=>r.round_id && Number.isFinite(Date.parse(r.occurred_at)) && Number.isInteger(r.numero) && r.numero>=0 && r.numero<=36 && !seen.has(r.round_id) && seen.add(r.round_id)).sort((a,b)=>Date.parse(a.occurred_at)-Date.parse(b.occurred_at));
  for(let i=0;i<clean.length;i++) {
    const at=Date.parse(clean[i].occurred_at), prev=i?Date.parse(clean[i-1].occurred_at):0;
    if(at-prev>180000) tail=[];
    if(at===prev || (clean[i+1] && at===Date.parse(clean[i+1].occurred_at))) {tail=[];continue;}
    if(tail.length===4) rows.push({x:tail.slice(),y:clean[i].numero,index:i});
    tail=[...tail.slice(-3),clean[i].numero];
  }
  return { rows, total: clean.length };
}
type Mode='absence'|'repetition'|'sequence';
type Rule={mode:Mode;items:Item[];count:number};
// Replay the actual detector: reset on gaps, skip the settlement spin and
// restart the pattern after each entry. Holdout partitions start independently.
function scan(rows:Row[],rule:Rule,onBet:(index:number)=>void) {
  const sets=rule.items.map(i=>new Set(i.numbers)); let progress=0,last=-2,settle=-1;
  for(let i=0;i<rows.length;i++){
    const {index,x}=rows[i];if(index!==last+1)progress=0;last=index;
    if(index===settle)continue;
    const n=x[3];
    if(rule.mode==='sequence')progress=sets[progress].has(n)?progress+1:Number(sets[0].has(n));
    else progress=(sets[0].has(n)===(rule.mode==='repetition'))?progress+1:0;
    if(progress===rule.count){onBet(i);settle=index+1;progress=0;}
  }
}
function triggers(train:Row[]):Rule[] {
  // Bound CPU in the scheduled worker. Rotate the inside/sector representatives
  // by training-set frequency, never by validation/test outcomes.
  const freq=new Uint32Array(37);for(const r of train)freq[r.y]++;
  const byType=new Map<string,Item[]>();for(const i of readingPool){
    if(regions.includes(i))continue;
    const type=i.key.replace(/^choice:/,'').split(':')[0]; const group=byType.get(type)??[];group.push(i);byType.set(type,group);
  }
  const count=(i:Item)=>i.numbers.reduce((s,n)=>s+freq[n],0);
  const pool=[...regions,...[...byType.values()].flatMap(items=>items.sort((a,b)=>count(b)-count(a)).slice(0,2))];
  const rules:Rule[]=[];
  for(const [idx,a] of pool.entries()){
    for(const mode of ['absence','repetition'] as const)for(const n of [1,2,3])rules.push({mode,items:[a],count:n});
    for(const b of [regions[(idx+1)%regions.length],regions[(idx+5)%regions.length]])rules.push({mode:'sequence',items:[a,b],count:2});
  }
  return rules;
}
function histogram(rows:Row[],rule:Rule) {
  const counts=new Uint32Array(37);let bets=0;scan(rows,rule,i=>{counts[rows[i].y]++;bets++;});return {counts,bets};
}
function result(hist:ReturnType<typeof histogram>,items:Item[],mega:boolean){
  const returns=new Float64Array(37);for(const item of items)for(const n of item.numbers)returns[n]+=gross(item,mega);
  let net=0,hits=0;for(let n=0;n<37;n++){const pnl=returns[n]-items.length;net+=hist.counts[n]*pnl;if(pnl>0)hits+=hist.counts[n];}
  return {net,hits,bets:hist.bets};
}
export function distil(rounds:Round[],kinds:string[]=['two_dozens','two_columns'],table='') {
  const {rows,total}=examples(rounds); if(!hasNeuralSample(total,rows.length,4))return [];
  const a=Math.floor(rows.length*.6),b=Math.floor(rows.length*.8),train=rows.slice(0,a),val=rows.slice(a,b),test=rows.slice(b);
  const predict=teacher(train),proposalRows=train.slice(-800),prob=proposalRows.map(e=>predict(e.x)),mega=/mega.*roulette/i.test(table);
  type Winner={rule:Rule;bet:NonNullable<ReturnType<typeof propose>>;ratio:number;bets:number};
  const best=new Map<string,Winner>(); const requested=[...new Set(kinds)];
  for(const rule of triggers(proposalRows)){
    const sums=new Float64Array(37);let seen=0;
    scan(proposalRows,rule,i=>{seen++;for(let n=0;n<37;n++)sums[n]+=prob[i][n];});
    if(!seen)continue;
    const valid=histogram(val,rule);if(!valid.bets)continue;
    for(const kind of requested){
      const bet=propose(kind,sums,mega);if(!bet)continue;
      const {net,bets}=result(valid,bet.bet_items,mega),ratio=net/bets,old=best.get(kind);
      if(!old || ratio>old.ratio || (ratio===old.ratio && bets>old.bets))best.set(kind,{rule,bet,ratio,bets});
    }
  }
  return requested.flatMap(kind=>{
    const w=best.get(kind);if(!w)return [];
    const {rule,bet}=w,s=result(histogram(test,rule),bet.bet_items,mega);
    return [{kind,...bet,reading_mode:rule.mode,reading_count:rule.count,reading_items:rule.items,
      pattern:`gru:v2:${kind}:${rule.mode}:${rule.count}:${rule.items.map(i=>i.key).join('+')}`,
      backtest:{operations:s.bets,hits:s.hits,hit_rate:s.bets?100*s.hits/s.bets:0,profit_units:s.net,rounds:test.length,gales:0,validation_operations:w.bets,validation_net_per_entry:w.ratio}}];
  });
}
