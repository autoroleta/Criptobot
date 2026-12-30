// Diagonal four-unit GRU. Both the input alphabet and softmax retain all 37
// pockets: unlike a dozen × column cell, this distinguishes a split or a color.
export type Row = { x:number[]; y:number; index:number };
const pockets=37, stride=pockets+2, unit=3*stride;
const sigmoid=(x:number)=>1/(1+Math.exp(-x));
export function teacher(train:Row[]) {
  let seed=1743; const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const init=(n:number)=>Float64Array.from({length:n},()=>.32*(random()-.5));
  const W=init(4*unit), O=init(pockets*5), prob=new Float64Array(pockets);
  const tape=new Float64Array(80), dh=new Float64Array(4), dw=new Float64Array(W.length);
  function pass(x:number[], y?:number) {
    for(let t=0;t<4;t++) for(let u=0;u<4;u++) {
      const i=(t*4+u)*5,b=u*unit,c=x[t],h=t?tape[i-16]:0;
      const z=sigmoid(W[b+c]+W[b+pockets]*h+W[b+pockets+1]);
      const r=sigmoid(W[b+stride+c]+W[b+stride+pockets]*h+W[b+stride+pockets+1]);
      const g=Math.tanh(W[b+2*stride+c]+W[b+2*stride+pockets]*r*h+W[b+2*stride+pockets+1]);
      tape[i]=h;tape[i+1]=z;tape[i+2]=r;tape[i+3]=g;tape[i+4]=z*h+(1-z)*g;
    }
    let sum=0;
    for(let c=0;c<pockets;c++){let v=O[c*5+4];for(let u=0;u<4;u++)v+=O[c*5+u]*tape[64+u*5];sum+=(prob[c]=Math.exp(v));}
    for(let c=0;c<pockets;c++)prob[c]/=sum;
    if(y===undefined)return prob;
    const lr=.012; dh.fill(0);dw.fill(0);
    for(let c=0;c<pockets;c++){
      const e=prob[c]-Number(c===y);for(let u=0;u<4;u++){dh[u]+=e*O[c*5+u];O[c*5+u]-=lr*e*tape[64+u*5];}O[c*5+4]-=lr*e;
    }
    for(let t=3;t>=0;t--)for(let u=0;u<4;u++){
      const i=(t*4+u)*5,b=u*unit,h=tape[i],z=tape[i+1],r=tape[i+2],g=tape[i+3];
      const dg=dh[u]*(1-z)*(1-g*g),dr=dg*W[b+2*stride+pockets]*h*r*(1-r),dz=dh[u]*(h-g)*z*(1-z);
      dh[u]=dh[u]*z+dz*W[b+pockets]+dr*W[b+stride+pockets]+dg*W[b+2*stride+pockets]*r;
      for(let gate=0;gate<3;gate++){
        const offset=b+gate*stride,e=gate===0?dz:gate===1?dr:dg;
        dw[offset+x[t]]+=e;dw[offset+pockets]+=e*(gate===2?r*h:h);dw[offset+pockets+1]+=e;
      }
    }
    for(let i=0;i<W.length;i++)W[i]-=lr*dw[i];
    return prob;
  }
  const fit=train.slice(-2400);
  for(let epoch=0;epoch<4;epoch++){for(let i=fit.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[fit[i],fit[j]]=[fit[j],fit[i]];}for(const e of fit)pass(e.x,e.y);}
  return (x:number[])=>Float64Array.from(pass(x));
}
