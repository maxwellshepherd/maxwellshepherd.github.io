import { frames } from './synth-index.js';

const sr=44100;
// Index the source at its native rate even on a 48 or 96 kHz device.
export async function readMaterial(ctx){
  const response=await fetch(new URL('./synth-material.flac',import.meta.url));
  if(!response.ok)throw Error('Unavailable instrument material');
  const decoded=await ctx.decodeAudioData(await response.arrayBuffer());
  const src=decoded.getChannelData(0), r=decoded.sampleRate/sr;
  if(decoded.numberOfChannels!==1)throw Error('Expected mono instrument material');
  const material={};
  for(const [id,[start,n]] of Object.entries(frames)){
    if((start+n)*r>=src.length)throw Error('Incomplete instrument material');
    const x=new Float32Array(n);
    for(let i=0;i<n;i++){
      const pos=(start+i)*r,j=Math.floor(pos);
      x[i]=src[j]+(src[j+1]-src[j])*(pos-j);
    }
    material[id]=x;
  }
  return material;
}

// Overlap two-period windows centred on consecutive glottal pulses.
// The read head moves in whole 160-frame source periods. Spacing controls
// pitch, window rate sets the vowel colour, travel controls articulation.
export function sing(out,x,hz,colour,gain,start,speed){
  const period=sr/hz;
  let at=0;
  while(at<out.length+period){
    const t=at/sr;
    const pos=t*speed+start;
    const travel=pos<.52?pos:.52-.17*(1-Math.cos((pos-.52)*7));
    const mid=160*Math.round(Math.min(x.length-450,Math.max(450,travel*sr))/160);
    const rate=colour*(1-.3*Math.exp(-t*15)+.14*Math.sin(t*9+start*6)*Math.exp(-t*1.87)+.045*Math.sin(t*15));
    const a=Math.max(0,Math.ceil(at-period)),b=Math.min(out.length,Math.ceil(at+period));
    for(let j=a;j<b;j++){
      const delta=j-at,k=mid+delta*rate,i=Math.floor(k);
      if(i<0||i+1>=x.length)continue;
      const w=Math.abs(delta/period);
      out[j]+=gain*(x[i]+(x[i+1]-x[i])*(k-i))*(1-w*w*(3-2*w));
    }
    at+=period;
  }
}

export function strike(out,material,key,amount){
  const m=[59,62,65,69,72,76,83].reduce((a,b)=>Math.abs(b-key)<Math.abs(a-key)?b:a);
  const x=material['p'+m], rate=2**((key-m)/12);
  for(let j=0;j<out.length && j*rate<x.length-1;j++){
    const pos=j*rate,i=Math.floor(pos);
    out[j]+=amount*(x[i]+(x[i+1]-x[i])*(pos-i))*Math.exp(-j/6500);
  }
}
