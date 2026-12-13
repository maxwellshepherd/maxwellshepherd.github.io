// The oscillators are rendered into short stereo banks on demand. Four
// adjacent keys share a bank entry. Playback still has a fresh pitch curve,
// envelope, filter sweep and start phase for every note.
import { randomSource } from './synth-score.js';

import { sing, strike } from './synth-material.js';

const tau=2*Math.PI;
const hz=p=>440*2**((p-69)/12);
const size=2048;
const sr=44100;
const tableCache=new Map();
function table(kind,partials){
  const key=kind+partials;
  if(tableCache.has(key))return tableCache.get(key);
  const data=new Float32Array(size+1);
  for(let n=1;n<=partials;n++){
    const gain=(kind==='pulse'?Math.sin(n*Math.PI*.36):kind==='reed' && n%2===0?.42:1)/n;
    const weight=gain*(1-.55*(n/partials)**2);
    for(let i=0;i<size;i++)data[i]+=weight*Math.sin(tau*n*i/size);
  }
  data[size]=data[0];
  tableCache.set(key,data);
  return data;
}
// Cents, level and position. The outer voices detune most. The centre
// stays steady so a wide patch still has a body on a single speaker.
const saw=[
  [0,1.12,0],[-4,.65,.48],[5.1,.66,-.48],[-10.8,.74,-.87],[9.2,.74,.87],
  [-17,.54,.97],[18.5,.54,-.97],[-1197,.34,.2],[1202,.25,-.2]
];
const strings=[
  [0,.94,0],[-3,.72,-.92],[3.2,.72,.93],[-7.6,.78,.87],[8.1,.78,-.87],
  [1193,.38,-.66],[1206,.38,.66],[.7,.36,.32,'pulse']
];
// The lower stack is voiced at the root, octave and twelfth. The
// fundamental goes through a different, mono path in the mixer.
const reese=[
  [-11,.7,-.92],[12,.7,.92],[0,.81,0,'pulse'],[-3,.74,.8],[4,.71,-.8],
  [1184,.61,.85],[1216,.61,-.85],[1198,.61,0,'reed'],
  [1895,.37,-.56],[1907,.37,.56],[2394,.27,.98],[2408,.27,-.98]
];
const bloom=[
  [0,.85,0],[-3,.76,-.95],[3.6,.76,.95],[-7.6,.74,.92],[8.4,.74,-.92],
  [-13.1,.65,-.93],[12.2,.65,.93],[-19.1,.49,.83],[18.4,.49,-.83],
  [1196.1,.56,-.97],[1203.6,.56,.97],[-1193,.35,-.65],[-1209,.35,.65]
];
const banks={
  reese,bloom,
  strings, saw,
  choir:[[0,.76,0,'sine'],[-5,.7,-.92,'reed'],[6,.7,.92,'reed'],[-11,.57,.8],[13,.57,-.8],
    [-16,.48,-1,'sine'],[17,.48,1,'sine'],[1188,.12,.56],[1213,.12,-.56]],
  unison:[[0,1,0],[-7,.67,-.89],[8,.67,.89],[1204,.45,.23],[-1200,.13,0]],
  pulse:[[0,1.12,0,'sine'],[2,.69,-.33],[-7,.53,.9,'reed'],[7,.51,-.9,'reed'],[-1201,.49,.24,'pulse']],
  voice:[[0,1.42,0,'sine'],[-8,.27,-1,'sine'],[8,.29,1,'sine'],[-15,.14,.87],[15,.14,-.87,'reed'],[-1199,.64,0,'sine']],
  mallet:[],glass:[],bell:[],
  round:[[0,1,0,'sine'],[0,.39,0],[1200,.52,0,'sine'],[1902,.43,0,'sine'],[1203,.22,0,'pulse']],
  drive:[[0,.89,0,'sine'],[0,.94,0],[1200,.44,0,'pulse'],[1207,.26,0],[1195,.26,0]]
};
// Two tines bend by different amounts as the strike dies away. The
// exciter loses its higher modes faster than the fundamental. Cross the
// two pickups into the centre for the body of the sound.
function tine(L,R,center,kind,key,material,rand){
  const lead=kind==='mallet', soft=kind==='glass';
  if(material){
    strike(L,material,key,lead?.97:soft?.62:.93);
    R.set(L);
  }
  const rate=tau*center/sr;
  const index=lead?.79:soft?.19:.81;
  const stiff=1+(.0019+.002*rand())*center/520;
  for(let i=0;i<L.length;i++){
    const t=i/sr,p=i*rate, impact=Math.exp(-t*29),body=Math.exp(-t*6.4);
    const bend=p+.46*(1-Math.exp(-t*70));
    const hammer=.17*impact*Math.sin(p*6.83)+.1*body*Math.sin(4.077*p);
    const a=index*(.52*impact+.31*body+.086);
    const fm=a*Math.sin(2.001*p+.49*body*Math.sin(3.03*p));
    const pickup=Math.sin(bend+fm)+.26*body*Math.sin(bend*2*stiff+.64*fm);
    const thump=lead?.48*Math.sin(bend*.5):0;
    const shimmer=lead?.27*Math.sin(bend*2.008+1.59*fm)*Math.exp(-t*2.8):0;
    const mid=.76*pickup+hammer*.72+thump;
    const spread=.24+.25*(1-body);
    const l=spread*Math.sin(.996*bend+fm+.72*body+.25*Math.sin(9*t));
    const r=spread*Math.sin(1.0046*bend+fm-.72*body-.23*Math.sin(8*t));
    L[i]=Math.tanh(.94*(L[i]+mid+l))+.24*l+shimmer;
    R[i]=Math.tanh(.94*(R[i]+mid+r))+.24*r+.43*shimmer;
  }
}

export function voiceBuffer(ctx,kind,key,material) {
  const bass=kind==='round'||kind==='drive';
  const stack=kind==='reese'||kind==='bloom';
  const struck=['glass','bell','mallet'].includes(kind);
  const len=kind==='glass'||kind==='bell'?1.6:
    bass||kind==='choir'||kind==='unison'?3.05:kind==='strings'||stack?3.85:2.65;
  const buf=ctx.createBuffer(bass?1:2,Math.ceil(len*sr),sr);
  const rand=randomSource(key*537+121);
  const center=hz(key);
  const L=buf.getChannelData(0),R=bass?null:buf.getChannelData(1);
  for(const [cents,level,pan,type='saw'] of banks[kind]){
    const f=center*2**(cents/1200);
    const wave=table(type,type==='sine'?1:Math.min(125,Math.floor(15800/f)));
    let phase=bass?0:rand()*size;
    const rate=f*size/sr;
    // A little independent drift per oscillator, integrated as phase. A
    // piecewise update keeps bank construction fast on the playback thread.
    let increment=rate;
    const speed=(.21+rand()*.41)*tau/sr, origin=rand()*tau;
    const a=level*Math.sqrt(1-pan),b=level*Math.sqrt(1+pan);

    const modulate=type==='saw'&&kind!=='voice';
    let distance=.25*size,step=0;
    const mix=bass?.45:kind==='pulse'?.93:kind==='saw'?.57:.68;
    for(let j=0;j<L.length;j++){
      if(modulate && (j&127)===0){
        const target=(.33+.21*Math.sin(origin+speed*j*1.77)+.085*Math.sin(origin*1.7+speed*j*3.2))*size;
        step=(target-distance)/128;
      }
      const k=phase|0;
      let x=wave[k]+(wave[k+1]-wave[k])*(phase-k);
      if(modulate){
        // Subtract a moving copy of the saw to sweep through hollow,
        // then bright, pulse shapes. Preserve the centre in mono.
        let shifted=phase+distance;
        if(shifted>=size)shifted-=size;
        const h=shifted|0;
        x-=mix*(wave[h]+(wave[h+1]-wave[h])*(shifted-h));
        distance+=step;
      }
      L[j]+=a*x;
      if(R)R[j]+=b*x;
      if(!bass && (j&127)===0){
        const drift=(stack?.0027:.0021)*Math.sin(origin+speed*j)+.00086*Math.sin(origin*3+speed*j*4);
        increment=rate*(1+drift);
      }
      phase+=increment;
      if(phase>=size)phase-=size;
    }
  }
  if(struck)tine(L,R,center,kind,key,material,rand);
  if(material && (kind==='voice'||kind==='choir'||kind==='mallet')){
    const lead=kind==='voice',choir=kind==='choir';
    const a=new Float32Array(L.length);
    const warp=Math.min(1.24,.85*(center/355)**.15);
    const index=Math.round(key/4)%7;
    const take=n=>material['v'+((index+n)%7)];
    sing(a,take(0),center,warp,1,.012,1.15);
    const l=new Float32Array(L.length),r=new Float32Array(L.length);
    sing(l,take(2),center*.993,warp*.85,1,.015,.77);
    sing(r,take(4),center*1.007,warp*1.22,1,.037,.87);
    for(let j=0;j<L.length;j++){
      const t=j/sr;
      const morph=lead?1:choir?.76:.76*(1-Math.exp(-t*11));
      const core=a[j]*(lead?2.12:choir?.68:1.04);
      const wide=lead?1.40:choir?3.05:1.22;
      const level=lead?.91:choir?.42:.88;
      L[j]=L[j]*level+morph*(core+wide*l[j]);
      R[j]=R[j]*level+morph*(core+wide*r[j]);
    }
  }
  // Short overlapping grains read back at twice the local speed.
  // The softer edge wanders independently in each ear, then fades
  // into the centre of the note without retriggering the envelope.
  if(['voice','pulse','saw','mallet','glass','bell'].includes(kind)){
    const radiansPerSample=tau*center/sr;
    for(const channel of [L,R]){
      const source=channel.slice();
      const grain=new Float32Array(channel.length);
      let at=0;
      while(at<channel.length){
        const n=Math.round(sr*(.034+.061*rand()));
        const start=Math.floor(Math.min(source.length-n*2.15,at+rand()*sr*.045));
        const speed=1.965+.067*rand();
        for(let i=0;i<n&&i+at<channel.length;i++){
          const pos=start+i*speed,k=pos|0;
          const w=4*(i/n)*(1-i/n);
          grain[at+i]+=w*w*(source[k]+(source[k+1]-source[k])*(pos-k));
        }
        at+=Math.floor(n*.51);
      }
      let low=0;
      for(let j=0;j<channel.length;j++){
        const t=j/sr, wave=grain[j];
        low+=.126*(wave-low);
        const mix=kind==='voice'?.4:kind==='mallet'?.52:kind==='pulse'?.47:.38;
        const sheen=(wave-.72*low)*mix*(.69+.3*Math.cos(t*14)+.25*Math.sin(t*27+.3));
        const warmth=kind==='voice'?.53*Math.sin(radiansPerSample*j):0;
        channel[j]=Math.tanh(.73*(channel[j]+sheen+warmth))+.15*sheen;
      }
    }
  }
  let rms=0;
  for(let j=0;j<L.length;j++){
    if(bass){
      // Drive the attack harder than the tail while keeping the bottom
      // octave phase locked to the clean oscillator.
      const p=tau*j*center/sr;
      const drive=.74+.68*Math.exp(-j/3150)+.15*Math.sin(j*11/sr);
      L[j]=Math.tanh(L[j]*drive+.28*Math.sin(2*p+.6*Math.sin(p)))+.43*Math.sin(p);
    }else if(!struck && kind!=='reese'&&kind!=='choir'&&kind!=='voice'){
      const drive=kind==='bloom'?.29:kind==='strings'?.23:.42;
      L[j]=Math.tanh(drive*L[j])+.033*L[j];
      R[j]=Math.tanh(drive*R[j])+.033*R[j];
    }
    if(kind==='reese'){
      // A shared nonlinear stage adds related upper partials while
      // preserving a clean centre channel for the very bottom octave.
      const mid=.5*(L[j]+R[j]);
      L[j]=Math.tanh(L[j]*.73+mid*.14);
      R[j]=Math.tanh(R[j]*.73+mid*.14);
    }
    rms+=R?(L[j]**2+R[j]**2)*.5:L[j]**2;
  }
  const gain=.35/Math.sqrt(rms/L.length);
  for(let j=0;j<L.length;j++){
    L[j]*=gain;
    if(R)R[j]*=gain;
  }
  return buf;
}

export function voiceName(e) {
  switch(e.track){
    case 'pad':return 'strings';
    case 'reese':return 'reese';
    case 'reverse':return 'bloom';
    case 'bloom':return 'bloom';
    case 'pulse':return 'unison';
    case 'chords':return e.style===1?'saw':'unison';
    case 'pluck':return e.style===0?'glass':'bell';
    case 'bass':return e.style===0?'round':'drive';
    case 'lead':return ['voice','saw','pulse','voice','mallet'][e.timbre];
    case 'spark':return 'bell';
    case 'harmony':return 'voice';
    case 'descant':return 'choir';
    case 'double':return 'unison';
    case 'chop':return 'voice';
    case 'halo':return 'choir';
  }
}
