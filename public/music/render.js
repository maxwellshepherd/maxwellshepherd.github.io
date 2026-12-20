import { composerFor, engineFor } from './modes.js';
import { dispatchAt } from './player.js';

const base=new URL('.',import.meta.url).href;
const sr=44100;
let wav;
window.wavChunk=(i,size)=>{
  const s=wav.subarray(i*size,(i+1)*size);
  let bin='';
  for(let j=0;j<s.length;j+=32768)bin+=String.fromCharCode(...s.subarray(j,j+32768));
  return btoa(bin);
};
function pcm(buf,first){
  const left=buf.getChannelData(0),right=buf.getChannelData(1);
  const n=left.length-first;
  const data=new DataView(new ArrayBuffer(44+n*4));
  const write=(pos,s)=>{for (let i=0;i<s.length;i++)data.setUint8(pos+i,s.charCodeAt(i));};
  const u16=(i,v)=>data.setUint16(i,v,true),u32=(i,v)=>data.setUint32(i,v,true);
  write(0,'RIFF');u32(4,36+n*4);write(8,'WAVEfmt ');u32(16,16);
  u16(20,1);u16(22,2);u32(24,sr);u32(28,sr*4);u16(32,4);u16(34,16);
  write(36,'data');u32(40,n*4);
  const digit=x=>Math.max(-1,Math.min(1,x))*32767;
  let peak=0;
  for(let i=0;i<n;i++){
    const l=left[first+i],r=right[first+i];
    peak=Math.max(peak,Math.abs(l),Math.abs(r));
    data.setInt16(44+i*4,digit(l),true);data.setInt16(46+i*4,digit(r),true);
  }
  wav=new Uint8Array(data.buffer);
  return {bytes:wav.length,peak};
}

export async function renderAudio(events,seconds,seed=1,from=0,mode='orchestra'){
  // Render from time zero to preserve the exact dynamics, round-robin
  // samples, reverb and instrument tails at an arbitrary starting point.
  const start=Math.round(from*sr);
  const ctx=new OfflineAudioContext(2,start+Math.ceil(sr*seconds),sr);
  const engine=engineFor(mode,ctx,seed);
  const sorted=events.slice().sort((a,b)=>dispatchAt(a)-dispatchAt(b));
  await engine.open?.(base);
  await engine.library.prepare(sorted);
  if(engine.library.unavailable?.size)throw Error('Missing samples while rendering');
  engine.build();
  const blocks=[];
  let i=0;
  const feed=until=>{
    while(i<sorted.length && dispatchAt(sorted[i])<until)engine.play(sorted[i++]);
  };
  const step=2;
  feed(step+1);
  for(let t=step;t<from+seconds-.01;t+=step){
    ctx.suspend(t).then(()=>{
      blocks.push([t,performance.now()]);
      feed(t+step+1);
      ctx.resume();
    });
  }
  const startTime=performance.now();
  const buf=await ctx.startRendering();
  const elapsed=(performance.now()-startTime)/1000;
  return {buf,start,elapsed,blocks};
}

export async function renderEvents(...args){
  const {buf,start,elapsed,blocks}=await renderAudio(...args);
  return {...pcm(buf,start),elapsed,blocks};
}

export async function renderOffline(seconds,seed,opts={}){
  const from=opts.from||0;
  const c=composerFor(opts.mode,seed);
  const evs=[],infos=[],noteTimes=[];
  const solo=opts.solo?new Set(opts.solo):null;
  let ndec=0;
  while(!infos.length || infos.at(-1).t1<from+seconds+2) {
    const {events,info,decisions}=c.next();
    ndec+=decisions.length;
    infos.push(info);
    for(const e of events){
      if(solo && !solo.has(e.type==='note'?e.track:'~'+e.type))continue;
      if(solo && e.type==='note')noteTimes.push(e.t-from);
      evs.push(e);
    }
  }
  const data=await renderEvents(evs,seconds,seed,from,opts.mode);
  return {...data,decisions:ndec,events:evs.length,noteTimes,
    infos:infos.map(i=>({name:i.section,piece:i.piece,key:i.key,mode:i.mode,meter:i.meter,
      bpm:i.bpm,t0:i.t0,t1:i.t1,energy:i.energy,chords:i.chords}))};
}
