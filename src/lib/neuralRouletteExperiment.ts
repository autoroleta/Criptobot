import { blankScore, lower95, hasNeuralSample, netUnits, pairHits, PAIRS, prepareRounds, tally, WINDOW, type Example, type NeuralRound, type Score } from './neuralRouletteData';
import { createGru } from './rouletteGru';

type Pick = { pair: number; probability: number };
const thresholds = [2/3, .68, .70, .72, .75];
const accuracy = (s: Score) => s.bets ? s.wins/s.bets : 0;
function measure(predictions: Pick[], rows: Example[], threshold: number) {
  const s = blankScore();
  predictions.forEach((p,i) => tally(s, p.probability > threshold ? p.pair : -1, rows[i].y));
  return s;
}
// Frozen first-entry reference: select pair and absence length (1–12) by historical
// net units on training only. After a signal, consume the settlement spin and reset.
function absenceScore(rows: Example[], pair: number, length: number) {
  const s = blankScore(); let streak=0, prevAt=0;
  for (const e of rows) {
    if (!prevAt || e.at-prevAt > 180_000) { streak=0; for(const n of e.x) streak=pairHits(n,pair)?0:streak+1; }
    const enter = streak >= length;
    tally(s,enter ? pair : -1,e.y);
    streak = enter || pairHits(e.y,pair) ? 0 : streak+1; prevAt=e.at;
  }
  return s;
}
function fitReference(train: Example[]) {
  let best=-Infinity, pair=0, length=1;
  for(let p=0;p<PAIRS.length;p++) for(let k=1;k<=12;k++) {
    const s=absenceScore(train,p,k), net=netUnits(s);
    if(s.bets>=20 && net>best) { best=net; pair=p; length=k; }
  }
  return { pair,length };
}
export function experiment(rounds: NeuralRound[], progress?: (epoch:number)=>void) {
  const {examples, tail, rounds:total, lastAt}=prepareRounds(rounds);
  if (!hasNeuralSample(total, examples.length, WINDOW)) return { state:'collecting' as const, total, usable:examples.length, lastAt };
  const i=Math.floor(.6*examples.length), j=Math.floor(.8*examples.length);
  const train=examples.slice(0,i), val=examples.slice(i,j), test=examples.slice(j);
  const gru=createGru(); gru.train(train,progress);
  const ref=fitReference(train);
  const vals=val.map(e=>gru.predict(e.x));
  // Choose the cut-off on validation, never on the final test block. Keep the
  // preset floor for diagnostics if no candidate has enough support.
  let threshold=thresholds[0], best=-Infinity;
  for(const cut of thresholds) {
    const s=measure(vals,val,cut), lower=lower95(s);
    if(s.bets>=100 && lower>best) { best=lower; threshold=cut; }
  }
  const validation=measure(vals,val,threshold);
  const predictions=test.map(e=>gru.predict(e.x));
  const neural=measure(predictions,test,threshold), reference=absenceScore(test,ref.pair,ref.length);
  const middle=Math.floor(test.length/2);
  const blocks=[measure(predictions.slice(0,middle),test.slice(0,middle),threshold),measure(predictions.slice(middle),test.slice(middle),threshold)];
  const supported=validation.bets>=100 && netUnits(validation)>0 && neural.bets>=100 && lower95(neural)>2/3 && reference.bets>=20 && accuracy(neural)>accuracy(reference) && blocks.every(s=>s.bets>=30 && netUnits(s)>0);
  const next=tail.length===WINDOW ? gru.predict(tail) : null;
  const samples=test.flatMap((e,k)=>predictions[k].probability>threshold ? [{at:e.at,x:e.x, pair:predictions[k].pair,hit:pairHits(e.y,predictions[k].pair),outcome:e.y}] : []).slice(-3).reverse();
  return {state:'tested' as const,total,usable:examples.length,lastAt,trainSize:i,valSize:j-i,validation,neural,reference,ref,blocks,threshold,supported,tail,samples,
    from:test[0].at,to:test.at(-1)!.at,nextPair:supported && next && next.probability>threshold ? next.pair : -1};
}
export type ExperimentResult = ReturnType<typeof experiment>;
export type NeuralMessage = { epoch:number } | { result:ExperimentResult } | { error:string };
