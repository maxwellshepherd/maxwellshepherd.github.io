// Build the moving parts of a sound into the same stereo buffer as its
// oscillators. Only the beat-synced and touch-sensitive curves run live.
import { sing, strike } from './synth-material.js';

const sr=44100, tau=Math.PI*2;
const {sin,cos,exp,tanh}=Math;

function dust(L,R,hz,rand){
  // Scattered grains share the note and its octaves. Each grain has its
  // own pitch drift, duration and stereo position above the slower bed.
  const rate=tau*hz/sr;
  for(let i=0;i<L.length;i++){
    const p=i*rate,core=.59*sin(p);
    L[i]=core+.28*sin(.995*p+.3)+.19*sin(2.008*p);
    R[i]=core+.28*sin(1.005*p-.3)+.19*sin(1.992*p);
  }
  for(let at=0;at<L.length;at+=Math.round(sr*(.023+rand()*.08))){
    const n=Math.floor(sr*(.09+rand()*.39));
    const m=[1,2,2,4,4,8][Math.floor(rand()*6)];
    const step=rate*m*(.991+rand()*.018),phase=tau*rand();
    const pan=rand()*1.8-.9, vol=(.24+rand()*.42)/m**.22;
    const l=vol*Math.sqrt(1-pan),r=vol*Math.sqrt(1+pan);
    for(let j=0;j<n&&at+j<L.length;j++){
      const x=j/n,w=4*x*(1-x),p=phase+j*step+1.25*sin(x*tau);
      const tone=w*w*(sin(p)+.27*sin(2.003*p));
      L[at+j]+=l*tone;
      R[at+j]+=r*tone;
    }
  }
}

// Two moving vocal resonances on a wide, harmonically rich carrier.
// Interpolate the resonator coefficients to keep the vowel change smooth.
function vowels(channel,phase){
  let x1=0,x2=0,a1=0,a2=0,b1=0,b2=0,da=0,db=0,a=0,b=0;
  const r=.987,s=.983;
  for(let i=0;i<channel.length;i++){
    if((i&63)===0){
      const t=i/sr;
      const shape=.5+.5*sin(phase+t*2.76+.28*sin(t*7.7));
      const ca=2*r*cos(tau*(350+510*shape)/sr);
      const cb=2*s*cos(tau*(2440-1350*shape)/sr);
      if(!i){a=ca;b=cb;}
      da=(ca-a)/64;db=(cb-b)/64;
    }
    a+=da;b+=db;
    const x=channel[i];
    const u=(1-r)*(x-x2)+a*a1-r*r*a2;
    const v=(1-s)*(x-x2)+b*b1-s*s*b2;
    x2=x1;x1=x;
    a2=a1;a1=u;b2=b1;b1=v;
    channel[i]=.27*x+2.25*u+3.42*v;
  }
}

function piano(L,R,hz,rand,key,material){
  // Pairs of slightly stiff strings. The hammer excites the upper
  // partials for a moment, while the lower pair stay under the pedal.
  if(material){strike(L,material,key,.56);R.set(L);}
  const rate=tau*hz/sr;
  for(let k=1;k<=8;k++){
    const speed=k*rate*Math.sqrt(1+.00038*k*k),phase=rand()*.65;
    const decay=exp(-.54*(k-1)/sr),detune=.0009+rand()*.0019;
    let level=[0,1,.61,.42,.24,.11,.07,.06,.025][k];
    for(let i=0;i<L.length&&level>.0004;i++){
      const p=i*speed+phase,mid=.64*sin(p);
      L[i]+=level*(mid+.53*sin(p*(1+detune)+.18));
      R[i]+=level*(mid+.5*sin(p*(1-detune)-.18));
      level*=decay;
    }
  }
}

function vocal(L,R,hz,rand,key,material){
  // Short sampled syllables with a lower, buzzing synthetic carrier.
  const pitch=hz*.5,rate=tau*pitch/sr;
  if(material){
    const sample=material['v'+(Math.round(key/4)%7)];
    // Keep the consonant on the downbeat and spread the sung vowel.
    sing(L,sample,hz*.997,1.23,1.35,.007,1.52);
    sing(R,sample,hz*1.003,1.17,1.35,.009,1.49);
    const speed=pitch*160/sr;
    for(let i=0;i<L.length&&i*speed<sample.length-1;i++){
      const pos=i*speed,k=pos|0;
      const x=sample[k]+(sample[k+1]-sample[k])*(pos-k);
      L[i]+=x;R[i]+=x;
    }
  }
  for(let i=0;i<L.length;i++){
    const p=i*rate;
    const x=.14*sin(2*p)+.1*sin(p+.78*sin(2*p))+.046*sin(5*p);
    L[i]+=x;R[i]+=x;
  }
}

function muted(L,R,hz,rand){
  // A low course of damped strings driven into soft saturation, with
  // the pick scraping the winding for the first few milliseconds.
  const rate=Math.PI*hz/sr;
  let noise=0;
  for(let i=0;i<L.length;i++){
    const p=i*rate,t=i/sr;
    noise+=.55*(rand()-.5-noise);
    const scrape=exp(-t*163)*(noise*1.73+.19*sin(6.16*p));
    const bite=exp(-t*25);
    const core=sin(p)+.47*sin(2.001*p+.28)+.44*bite*sin(3.016*p)+scrape;
    L[i]=tanh((1.4+bite)*core+.44*sin(p*.994+.35))+.18*sin(2*p);
    R[i]=tanh((1.4+bite)*core+.44*sin(p*1.006-.35))+.18*sin(2*p);
  }
}

function flute(L,R,hz,rand){
  const rate=tau*hz/sr;
  let slow=0,fast=0,waver=0;
  for(let i=0;i<L.length;i++){
    const t=i/sr;
    fast+=.39*(rand()-.5-fast);
    slow+=.094*(fast-slow);
    waver+=.0015*(fast-waver);
    const breath=(fast-slow)*(.41+2.9*exp(-44*t));
    const p=i*rate+.16*sin(31*t)+3*waver;
    const core=.89*sin(p)+.22*sin(2*p+.28)+.08*sin(3*p)+breath*(1+.39*sin(p));
    L[i]=core+.18*sin(p*.994+.5);
    R[i]=core+.18*sin(p*1.006-.5);
  }
}

// Align the end of a reversed harp strike with the release on every key.
export const reversePeak=.55;
function reverse(L,R,hz,rand,key,material){
  if(!material)return;
  const n=Math.round(reversePeak*sr);
  const harp=new Float32Array(n);
  strike(harp,material,key,3.2);
  for(let i=0;i<n;i++){
    const x=harp[n-1-i];
    L[i]+=x;R[i]+=x;
  }
}

export const textures={
  dust,backspin:reverse,felt:piano,mouth:vocal,mute:muted,flute,
  vowels(L,R,hz,rand){
    const phase=rand()*.78-.33;
    vowels(L,phase);vowels(R,phase+.31);
  }
};
