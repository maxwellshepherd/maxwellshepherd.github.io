import { randomSource } from './synth-score.js';

const sr=44100, tau=Math.PI*2;
const {sin,cos,exp,min,max,tanh}=Math;
const ease=x=>min(1,max(0,x));
const ring=(t,f,drop,d)=>sin(tau*(f*t+drop*d*(1-exp(-t/d))));
// A small bank of tuned noise sources. State belongs to a single hit.
function pole(hz) {
  const a=1-exp(-tau*hz/sr);
  let z=0;
  return x=>z+=a*(x-z);
}
function resonator(hz,q){
  const w=tau*hz/sr, a=sin(w)/(2*q), b=2*cos(w)/(1+a), c=(1-a)/(1+a), g=a/(1+a);
  let x1=0,x2=0,y1=0,y2=0;
  return x=>{
    const y=g*(x-x2)+b*y1-c*y2;
    x2=x1;x1=x;y2=y1;y1=y;
    return y;
  };
}
function hit(ctx,seconds,make,stereo=true){
  const buffer=ctx.createBuffer(stereo?2:1,Math.ceil(seconds*sr),sr);
  for(let c=0;c<buffer.numberOfChannels;c++){
    const out=buffer.getChannelData(c);
    const random=randomSource(587015+c*6783);
    const sound=make(()=>random()*2-1,c);
    for(let i=0;i<out.length;i++){
      const t=i/sr;
      out[i]=sound(t)*ease(t/.00035)*ease((seconds-t)/.012);
    }
  }
  return buffer;
}
function kick(ctx,kind) {
  return hit(ctx,.44,noise=>{
    const knock=resonator(3240,1.3), warm=pole(6000);
    const tail=[48,50,47,52][kind];
    return t=>{
      const cycle=tau*(tail*t+1.94*(1-exp(-t/.023))+1.16*(1-exp(-t/.0021)));
      const x=sin(cycle), n=noise();
      const body=(x+.18*sin(cycle*2-.32)*exp(-t/.068))*exp(-t/(kind===3?.072:.088));
      const tap=exp(-t/.009)*(.71*warm(n)+.97*knock(n)+.52*ring(t,790,2900,.0017));
      const mid=.49*ring(t,156,235,.006)*exp(-t/.042);
      return (tanh(1.9*body+.34*x*exp(-t/.027)+mid+tap)+.17*tap)*ease((.42-t)/.11);
    };
  },false);
}
function clap(ctx,kind){
  return hit(ctx,.55,(noise,c)=>{
    const band=resonator(1140+110*c,.85),bite=resonator(2290-c*114,1.12);
    const rim=resonator(4200,1.3),hp=pole(3700);
    const snare=kind===1,snap=kind===2,base=snare?181:snap?460:216;
    return t=>{
      const n=noise();
      const a=band(n),b=bite(n),h=n-hp(n),s=rim(n);
      const bursts=(at,decay)=>t<at?0:exp(-(t-at)/decay);
      const palmtone=(a*1.28+b*.9+s*.59)*(
        bursts(.002,.0041)+bursts(.009+c*.003,.0043)+bursts(.018-c*.003,.005)+bursts(.024+c*.004,.041));
      const skin=ring(t,base,snap?520:185,.007)*exp(-t/(snap?.017:.052))+
        .42*ring(t,base*1.69,270,.005)*exp(-t/.023);
      const spread=(a+b*.8+h*.51)*exp(-t/(snare?.165:.102))*(snare?ease((.35-t)/.16):1);
      return tanh(
        (snap?.6:snare?.81:.48)*skin+(snap?.42:snare?.57:1.12)*palmtone+
        (snare?.95:.65)*h*exp(-t/.049)+spread*(snap?.23:.6)
      );
    };
  });
}
function metal(ctx,type,kind){
  const open=type==='open', long=type==='crash', sand=type==='shaker';
  return hit(ctx,long?2.45:open?.42:.15,(noise,c)=>{
    const air=pole(8400),mid=pole(3900),b1=resonator(7160+280*kind,2.2),b2=resonator(10320-375*c,2.1);
    const shimmer=resonator(5040+190*c,4),fizz=pole(15600);
    const freqs=[4210,5301,5892,6965,7410,8071,11127,12566].map((f,i)=>tau*(f*(kind===1?.92:1)+17*c+19*i));
    const decay=long?.54:open?.117:sand?.03:.022;
    return t=>{
      const n=fizz(noise()),a=n-air(n),f=n-mid(n);
      let partial=0;
      if(!sand)for(const w of freqs)partial+=sin(w*t+.69*sin(w*.063*t));
      const wire=partial*(long?.037:.037)+b1(n)*.37+b2(n)*.43+shimmer(n)*(long?.66:.26);
      const env=exp(-t/decay)*(sand?ease(t/.011):.84+.54*exp(-t/.009));
      return (wire+f*(long?.57:.38)+a*(sand?1.5:1.13))*env;
    };
  },long||open);
}
function sweep(ctx,rising) {
  return hit(ctx,3.3,noise=>{
    const hi=pole(780);
    let l=0, b=0;
    return t=>{
      const x=rising?t/3.3:1-t/3.3;
      const n=noise();
      const freq=510*2**(3.38*x);
      const f=2*sin(Math.PI*freq/sr);
      l+=f*b;b+=f*(n-l-.56*b);
      const signal=n-hi(n);
      return (.54*b+.42*signal)*x**2*(rising?ease((3.3-t)/.09):ease(t/.024));
    };
  });
}
function electronic(ctx,track,kind){
  if(track==='air')return hit(ctx,2.3,noise=>{
    const high=pole(5100);
    const whistle=resonator(3250,1.6);
    return t=>{const n=noise();return .64*(n-high(n))+.68*whistle(n);};
  });
  if(track==='impact')return hit(ctx,1.45,noise=>{
    const thunder=pole(256);
    return t=>.95*(ring(t,34,66,.104)+thunder(noise())*1.32)*ease(t/.062)*exp(-t/.31);
  },false);
  if(track==='kick')return kick(ctx,kind);
  if(track==='snap'||track==='clap')return clap(ctx,track==='snap'?2:kind);
  if(track==='tom')return hit(ctx,.5,n=>t=>tanh(1.3*ring(t,107,132,.023)+.54*n()*exp(-t/.009))*exp(-t/.09),false);
  if(track==='rise'||track==='wash')return sweep(ctx,track==='rise');
  return metal(ctx,track,kind);
}

// The hand and stick change on alternate hits. Match the energy of
// the body before blending so a different take never changes the groove.
export function makeDrum(ctx,track,kit,material){
  const second=kit>=4, kind=kit%4;
  const buffer=electronic(ctx,track,kind);
  if(!material)return buffer;
  const hand=second?2:1,other=3-hand;
  const source={
    hat:['hat',.79,1.09],open:['open',.79,1.21],
    shaker:['sand',.91,1.06],clap:['clap',.72,1],snap:['slap',.71,1.2]
  }[track];
  if(!source)return buffer;
  const [name,blend,rate]=source;
  const at=(x,pos)=>{
    const i=pos|0;
    return pos>=0 && i+1<x.length ? x[i]+(x[i+1]-x[i])*(pos-i):0;
  };
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const out=buffer.getChannelData(ch), grain=new Float32Array(out.length);
    const x=material[name+hand],y=material[name+other];
    const speed=rate*(1+kind*.041-.014*second);
    const skin=material[second?'skin3':'skin5'];
    let synthPower=0,grainPower=0;
    for(let i=0;i<out.length;i++){
      let v=at(x,i*speed);
      if(track==='clap'){
        v+=.65*at(y,(i-(ch?420:260))*speed*(ch?.94:1.17));
        v+=(kind?.91:.5)*at(skin,i*(second?1.09:1.13));
      }else if(ch)v=.86*v+.34*at(y,i*speed*.996);
      if(track==='open')v*=exp(-i/(sr*.173));
      grain[i]=v*ease((out.length-i)/420);
      synthPower+=out[i]**2;
      grainPower+=grain[i]**2;
    }
    const level=blend*Math.sqrt(synthPower/Math.max(.001,grainPower));
    const dry=Math.sqrt(1-blend**2);
    for(let i=0;i<out.length;i++)out[i]=1.1*tanh(dry*out[i]+level*grain[i]);
  }
  return buffer;
}

// Predelay, a few early reflections, then a decorrelated, damped stereo tail.
export function space(ctx){
  const rate=ctx.sampleRate, ir=ctx.createBuffer(2,Math.round(2.95*rate),rate);
  for(let c=0;c<2;c++){
    const out=ir.getChannelData(c),rng=randomSource(3095+c);
    let lo=0,hi=0,energy=0;
    for(let j=0;j<out.length;j++){
      const t=j/rate-.032;
      if(t<0)continue;
      const x=rng()*2-1;
      hi+=(x-hi)*min(.94,39000/rate*exp(-t*.82));lo+=(hi-lo)*1450/rate;
      out[j]=(hi-lo)*exp(-t*2.29)*ease(t/.045);
      energy+=out[j]**2;
    }
    for(let j=0;j<out.length;j++)out[j]/=Math.sqrt(energy);
    for(let j=0;j<9;j++)out[Math.round(rate*(.021+j*.009+rng()*.008))]+=(.21-j*.012)*(j%2?1:-1);
  }
  return ir;
}
