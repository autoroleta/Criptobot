// A small trainable GRU. Inputs: one-hot dozen/column, or zero. Its softmax predicts
// the nine dozen × column intersections and zero, so the six pair probabilities agree.
import { type Example } from './neuralRouletteData';
const H = 6, X = 7, D = X + H, C = 10;
const zeros = (n: number) => new Float64Array(n);
const sig = (n: number) => 1 / (1 + Math.exp(-n));
const cell = (n: number) => n === 0 ? 9 : 3 * Math.floor((n - 1) / 12) + (n - 1) % 3;
function weights() { return { z: zeros(H*D), r: zeros(H*D), g: zeros(H*D), bz: zeros(H), br: zeros(H), bg: zeros(H), o: zeros(C*H), bo: zeros(C) }; }
type Weights = ReturnType<typeof weights>;
type Step = { input: Float64Array; z: Float64Array; r: Float64Array; g: Float64Array; masked: Float64Array };
function dot(w: Float64Array, i: number, v: Float64Array) { let s = 0; for (let j = 0; j < v.length; j++) s += w[i*v.length+j]*v[j]; return s; }
function forward(w: Weights, x: number[], tape?: Step[]) {
  let h = zeros(H);
  for (const n of x) {
    const input = zeros(D); input.set(h, X);
    if (n === 0) input[6] = 1; else { input[Math.floor((n-1)/12)] = 1; input[3+(n-1)%3] = 1; }
    const z = zeros(H), r = zeros(H), g = zeros(H), masked = input.slice();
    for (let i = 0; i < H; i++) { z[i] = sig(dot(w.z,i,input)+w.bz[i]); r[i] = sig(dot(w.r,i,input)+w.br[i]); masked[X+i] *= r[i]; }
    const next = zeros(H);
    for (let i = 0; i < H; i++) { g[i] = Math.tanh(dot(w.g,i,masked)+w.bg[i]); next[i] = z[i]*h[i]+(1-z[i])*g[i]; }
    tape?.push({ input,z,r,g,masked }); h = next;
  }
  const prob = zeros(C); for (let c=0;c<C;c++) prob[c] = dot(w.o,c,h)+w.bo[c];
  const max = Math.max(...prob); let sum = 0;
  for (let c=0;c<C;c++) sum += (prob[c] = Math.exp(prob[c]-max));
  for (let c=0;c<C;c++) prob[c] /= sum;
  return { prob, h };
}
// Cross entropy differentiated through all gates and every timestep (BPTT).
function accumulate(w: Weights, d: Weights, {x,y}: Example) {
  const tape: Step[] = []; const { prob,h } = forward(w,x,tape); prob[cell(y)]--;
  let dh = zeros(H);
  for (let c=0;c<C;c++) { d.bo[c]+=prob[c]; for(let i=0;i<H;i++) { d.o[c*H+i]+=prob[c]*h[i]; dh[i]+=w.o[c*H+i]*prob[c]; } }
  for(let t=tape.length-1;t>=0;t--) {
    const { input,z,r,g,masked } = tape[t]; const prev = zeros(H), drh = zeros(H);
    for(let i=0;i<H;i++) {
      const dg=dh[i]*(1-z[i])*(1-g[i]*g[i]); d.bg[i]+=dg;
      for(let j=0;j<D;j++) { d.g[i*D+j]+=dg*masked[j]; if(j>=X) drh[j-X]+=w.g[i*D+j]*dg; }
    }
    for(let i=0;i<H;i++) {
      const hi=input[X+i], dz=dh[i]*(hi-g[i])*z[i]*(1-z[i]), dr=drh[i]*hi*r[i]*(1-r[i]);
      d.bz[i]+=dz; d.br[i]+=dr; prev[i]+=dh[i]*z[i]+drh[i]*r[i];
      for(let j=0;j<D;j++) { const k=i*D+j; d.z[k]+=dz*input[j]; d.r[k]+=dr*input[j]; if(j>=X) prev[j-X]+=w.z[k]*dz+w.r[k]*dr; }
    }
    dh=prev;
  }
}
export function createGru(seed = 31743) {
  const rand = () => { seed = (Math.imul(1664525,seed)+1013904223)>>>0; return seed / 4294967296; };
  const w = weights();
  for (const key of ['z','r','g','o'] as const) for (let i=0;i<w[key].length;i++) w[key][i]=(rand()-.5)*.55;
  w.bo[9]=Math.log(.25); // prior: each nonzero intersection contains four pockets
  const predict = (x: number[]) => {
    const {prob} = forward(w,x); const pairs = zeros(6);
    for (let c=0;c<9;c++) for(let j=0;j<3;j++) { if(Math.floor(c/3)!==j) pairs[j]+=prob[c]; if(c%3!==j) pairs[3+j]+=prob[c]; }
    const probability=Math.max(...pairs); return { pair:pairs.indexOf(probability), probability };
  };
  const train = (rows: Example[], progress?: (epoch: number) => void) => {
    const order=rows.map((_,i)=>i), keys=Object.keys(w) as (keyof Weights)[];
    for(let epoch=1;epoch<=5;epoch++) {
      for(let i=order.length-1;i>0;i--) { const j=Math.floor(rand()*(i+1)); [order[i],order[j]]=[order[j],order[i]]; }
      for(let offset=0;offset<order.length;offset+=32) {
        const batch=Math.min(32,order.length-offset), d=weights();
        for(let k=0;k<batch;k++) accumulate(w,d,rows[order[offset+k]]);
        for(const key of keys) for(let i=0;i<w[key].length;i++) w[key][i]-=.09*Math.max(-1,Math.min(1,d[key][i]/batch));
      }
      progress?.(epoch);
    }
  };
  return { train,predict };
}
