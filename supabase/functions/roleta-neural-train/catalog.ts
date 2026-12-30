import { advancedNumbers, type AdvancedKind } from '../_shared/advancedBets.ts';

export type Item = { key: string; label: string; numbers: number[] };
const range = (start: number, size: number) => Array.from({ length: size }, (_, i) => start + i);
const choice = (key: string, label: string, numbers: number[]): Item => ({ key: `choice:${key}`, label, numbers });
const positive = range(1, 36);
const red = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const groups: Record<string, Item[]> = {
  dozen: range(0,3).map(i => choice(`duzia_${i+1}`, `${i+1}ª dúzia`, range(i*12+1,12))),
  column: range(0,3).map(i => choice(`coluna_${i+1}`, `${i+1}ª coluna`, positive.filter(n => (n-1)%3 === i))),
  color: [choice('vermelho','Vermelho',red), choice('preto','Preto',positive.filter(n => !red.includes(n)))],
  high_low: [choice('baixo','Baixo',range(1,18)), choice('alto','Alto',range(19,18))],
  parity: [choice('par','Par',positive.filter(n => n%2 === 0)), choice('impar','Ímpar',positive.filter(n => n%2 !== 0))],
};
const straight = range(0,37).map(n => ({ key:`number:${n}`, label:`Número ${n}`, numbers:[n] }));
const sectors: Record<string, number[]> = {
  race_voisins:[22,18,29,7,28,12,35,3,26,0,32,15,19,4,21,2,25], race_tiers:[27,13,36,11,30,8,23,10,5,24,16,33],
  race_orphelins:[17,34,6,1,20,14,31,9], race_jeu_zero:[12,35,3,26,0,32,15],
};
const units: Record<string, Item[]> = { number:straight, dozen:groups.dozen, column:groups.column };
function inside(type:string, native:AdvancedKind, label:string, sets:number[][]) {
  units[type] = sets.filter(ns => advancedNumbers(native, ns.join('_'))).map(ns => choice(`${native}:${ns.join('_')}`,`${label} ${ns.join('/')}`,ns));
}
inside('split','split','Cavalo',[...range(1,3).map(n=>[0,n]),...positive.flatMap(n=>[[n,n+1],[n,n+3]])]);
inside('street','street','Rua',positive.map(n=>range(n,3)));
inside('corner','corner','Canto',positive.map(n=>[n,n+1,n+3,n+4]));
inside('line','sixline','Linha',positive.map(n=>range(n,6)));
inside('trio','trio','Trio',[[0,1,2],[0,2,3]]);
inside('first_four','firstfour','Primeiros quatro',[[0,1,2,3]]);
export const regions = Object.values(groups).flat();
export const readingPool = [...new Map([...regions,...Object.values(units).flat(),...Object.entries(sectors).map(([key,numbers]) => ({key,label:key,numbers}))].map(it => [it.key,it])).values()];
export const gross = (item:Item, mega:boolean) => item.numbers.length === 1 && mega ? 30 : 36/item.numbers.length;

// Expected gross is additive, including when two winning legs overlap. For a
// fixed leg count the optimal proposal is the top k distinct legal selections.
export function propose(kind:string, probabilities:Float64Array, mega:boolean) {
  const top = (pool:Item[], n:number) => pool.map(item => ({item, score:item.numbers.reduce((s,i)=>s+probabilities[i],0)*gross(item,mega)}))
    .sort((a,b)=>b.score-a.score || a.item.key.localeCompare(b.item.key)).slice(0,n).map(x=>x.item);
  let items:Item[]; let target='outside';
  if (Object.prototype.hasOwnProperty.call(sectors,kind)) { items=sectors[kind].map(n=>straight[n]); target='exact_numbers'; }
  else if (kind==='two_dozens_two_columns') items=[...top(groups.dozen,2),...top(groups.column,2)];
  else if (kind==='two_dozens' || kind==='two_columns') items=top(groups[kind==='two_dozens'?'dozen':'column'],2);
  else if (kind.startsWith('single_') && Object.prototype.hasOwnProperty.call(groups,kind.slice(7))) items=top(groups[kind.slice(7)],1);
  else {
    const combo=/^combo:(dozen|column|color|high_low|parity)\+(dozen|column|color|high_low|parity)$/.exec(kind);
    const multi=/^multi:(number|split|street|corner|line|trio|first_four|dozen|column):([1-9]\d?)$/.exec(kind);
    if (combo && combo[1] < combo[2]) items=[...top(groups[combo[1]],1),...top(groups[combo[2]],1)];
    else if (multi) {
      const pool=units[multi[1]],count=Number(multi[2]);
      if (count>pool.length || count*pool[0].numbers.length>30) return null;
      items=top(pool,count); target=multi[1]==='number'?'exact_numbers':'mixed';
    } else return null;
  }
  items.sort((a,b)=>a.key.localeCompare(b.key));
  return {bet_items:items,bet_target_type:target,bet_key:items.map(i=>i.key).join('+'),bet_label:items.map(i=>i.label).join(' + ')};
}
