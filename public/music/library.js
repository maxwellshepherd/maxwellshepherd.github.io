// The live player asks for a few phrases at a time. Cache recordings by
// filename, including requests that are still in flight. An AudioBuffer
// already given to a playing source remains alive until that voice ends.
const sleep = ms => new Promise(done => setTimeout(done, ms));
const nearest = (regions, pitch) => {
  let best = Infinity;
  for (const r of regions) best = Math.min(best, Math.abs(r.root - pitch));
  return regions.filter(r => Math.abs(r.root - pitch) <= best + .51);
};

// Fine tuning for the sustained rolls. Each drum stroke was tuned when encoded.
const drumCents={
  timp_roll:{30:73,34:91,37:0,40:38,42:72}
};

// A few solo wind loops have a pronounced swell or dip on every repeat.
// Smooth only the largest deviations. The player still shapes the whole
// phrase with its own expression curve. Match the gain at the loop seam.
function steadyLoop(buffer,r){
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  const a=Math.round((r.off+r.loopStart)*buffer.sampleRate);
  const b=Math.min(buffer.length,Math.round((r.off+r.loopEnd)*buffer.sampleRate));
  if(b-a<buffer.sampleRate*.45)return;
  const n=Math.max(12,Math.round((b-a)/buffer.sampleRate*18));
  const hop=(b-a)/n;
  const powers=Array(n).fill(0);
  for(let i=a;i<b;i+=4){
    const j=Math.floor((i-a)/hop);
    for(const ch of channels)powers[j]+=ch[i]*ch[i];
  }
  const average=powers.reduce((s,v)=>s+v,0)/n;
  if(!average)return;
  const smooth=values=>values.map((v,i)=>(2*v+values[(i+1)%n]+values[(i+n-1)%n])*.25);
  const energy=smooth(smooth(powers));
  const contour=smooth(energy.map(v=>{
    const diff=10*Math.log10(average/(v+1e-9));
    const db=Math.min(4.8,Math.max(0,Math.abs(diff)-1.35)*.68);
    return Math.pow(10,Math.sign(diff)*db/20);
  }));
  if(contour.every(x=>Math.abs(x-1)<.09))return;
  const norm=Math.sqrt(average*n/powers.reduce((sum,p,i)=>sum+p*contour[i]**2,0));
  const g=contour.map((v,i)=>(v+contour[(i+n-1)%n])*.5*norm);
  const start=Math.max(0,a-Math.round(.27*buffer.sampleRate));
  for(let i=start;i<b;i++){
    let gain;
    if(i<a)gain=1+(g[0]-1)*(i-start)/(a-start);
    else{
      const x=(i-a)/hop,j=Math.floor(x),f=x-j;
      gain=g[j]*(1-f)+g[(j+1)%n]*f;
    }
    for(const ch of channels)ch[i]*=gain;
  }
}

async function read(url, type) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const response = await fetch(url, { signal: ctrl.signal });
    if (!response.ok) throw Error('HTTP ' + response.status);
    return await response[type]();
  } finally { clearTimeout(timer); }
}

// The sampler and its look-ahead must select the same recordings.
export const velocityPosition=(inst,d)=>Math.pow(Math.min(1,Math.max(0,d)),inst.kind==='sustain'?1.55:1)*(inst.layers.length-1);

// The piano's 16 recorded touches already resolve the variation in the
// score. Fetch just that touch. The coarser banks retain small variations.
export function strikeLayer(inst,d,variation){
  const touch=inst.layers.length>8?d:d+variation*.04;
  return Math.round(velocityPosition(inst,touch));
}

export function sustainLayers(inst,curve,duration){
  const d=typeof curve==='number'?curve:curve[0][1];
  let min=d,max=d;
  if(typeof curve!=='number')for(const [,level] of curve){
    min=Math.min(min,level);max=Math.max(max,level);
  }
  // Two overlapping solo takes would play two different vibratos.
  // Choose one performance for the whole note, including its swell.
  if(inst.soloThresholds){
    const pressure=.4*d+.6*max;
    let layer=0;
    for(const boundary of inst.soloThresholds)if(pressure>=boundary)layer++;
    // On long oboe notes use the extended vibrato take.
    if(inst.accentLimit && duration>inst.accentLimit && layer===inst.layers.length-1)layer--;
    return [layer,layer];
  }
  const top=inst.layers.length-1;
  const lo=velocityPosition(inst,min),hi=velocityPosition(inst,max);
  if(hi<.08)return [0,0];
  if(lo>top-.08)return [top,top];
  return [Math.floor(lo),Math.ceil(hi)];
}

function layersFor(inst,event) {
  if(inst.layers.length===1)return 1;
  const curve=event.dyn;
  if(inst.kind!=='sustain'){
    const d=typeof curve==='number'?curve:curve[0][1];
    return (1<<strikeLayer(inst,d,-1))|(1<<strikeLayer(inst,d,1));
  }
  const [lo,hi]=sustainLayers(inst,curve,event.dur);
  return (1<<(hi+1))-(1<<lo);
}

export class SampleLibrary {
  constructor(context, base, tracks) {
    this.ctx = context;
    this.base = base + 'samples/';
    this.tracks = tracks;
    this.buffers = Object.create(null);
    this.pending = new Map();
    this.encoded = new Map();
    this.recent = new Map();
    this.unavailable = new Map();
    this.byPitch = new Map();
    this.jobs = [];
    this.working = 0;
    this.eventRegions=new WeakMap();
    this.bytes = 0;
  }

  async init() {
    if (!this.opening) this.opening = Promise.all([
      read(this.base + 'instruments.json', 'json'),
      read(this.base + 'trims.json', 'json').catch(() => ({})),
    ]).then(([meta, trims]) => {
      this.meta = meta;
      for (const [key,instrument] of Object.entries(meta.instruments)) {
        for (const r of instrument.regions){
          r.gain=(r.gain||1)*Math.pow(10,(trims[r.f]||0)/20);
          if (drumCents[key])r.root+=(drumCents[key][Math.round(r.root)]||0)/100;
          if(['cl_sus','hn_sus','tpt_sus','tbn_sus'].includes(key))r.steady=true;
        }
      }
    }).catch(error => { this.opening = null; throw error; });
    return this.opening;
  }

  regions(ev) {
    if (ev.type === 'perc') return [this.meta.perc[ev.kind], this.meta.perc[ev.kind + '_2']].filter(Boolean);
    if (ev.type !== 'note') return [];
    if(this.eventRegions.has(ev))return this.eventRegions.get(ev);
    const instrument=this.tracks[ev.track].inst;
    const inst=this.meta.instruments[instrument];
    const layers=layersFor(inst,ev);
    const key=instrument+'/'+ev.pitch+'/'+layers;
    if(!this.byPitch.has(key)){
      const options=inst.layers.map(layer=>nearest(inst.regions.filter(r=>r.layer===layer),ev.pitch));
      let list=options.flatMap((regs,i)=>(layers&(1<<i))?regs:[]);
      // At the edge of the recorded range, the sampler may select a
      // closer pitch from another dynamic to avoid extreme transposition.
      if(!list.length || list.some(r=>Math.abs(r.root-ev.pitch)>4))list=options.flat();
      this.byPitch.set(key,list);
    }
    const selected=this.byPitch.get(key);
    this.eventRegions.set(ev,selected);
    return selected;
  }

  // Pick the same set of samples regardless of how far the player has
  // scrolled through its queue. This keeps a shared seed reproducible.
  candidates(instrument, pitch, layer) {
    const regs = this.meta.instruments[instrument].regions.filter(r => r.layer === layer);
    const near = nearest(regs, pitch).filter(r => this.buffers[r.f]);
    if (near.length) return near;
    // An individual missing file should not silence a whole instrument.
    return nearest(regs.filter(r => this.buffers[r.f] && Math.abs(r.root-pitch) < 6), pitch);
  }

  ready(event) {
    return this.regions(event).every(r => this.buffers[r.f] || this.unavailable.has(r.f));
  }

  request(r,decode=true) {
    if(!decode && this.encoded.has(r.f))return Promise.resolve(true);
    if (this.buffers[r.f]) {
      const size = this.recent.get(r.f);
      this.recent.delete(r.f);
      this.recent.set(r.f, size);
      return Promise.resolve(true);
    }
    const pending=this.pending.get(r.f);
    if(pending){
      // A distant note may become imminent during a slow download.
      if(decode)pending.decode=true;
      return pending.promise;
    }
    if (this.unavailable.get(r.f) > Date.now()) return Promise.resolve(false);
    this.unavailable.delete(r.f);
    const job={r,decode};
    job.promise=new Promise(resolve=>{job.resolve=resolve});
    this.jobs.push(job);
    this.pending.set(r.f,job);
    this.pump();
    return job.promise;
  }

  pump() {
    while (this.working < 7 && this.jobs.length) {
      const first=this.jobs.findIndex(job=>job.decode);
      const [job]=this.jobs.splice(Math.max(0,first),1);
      this.working++;
      this.get(job).then(ok=>{
        this.pending.delete(job.r.f);
        job.resolve(ok);
        this.working--;
        this.pump();
      });
    }
  }

  // Keep enough of the score ready for a background tab. Use a
  // smaller PCM buffer only when the measured energy above 14.4 kHz
  // is at least 48 dB below the recording. Loop times stay in seconds.
  decoder(r) {
    if (!r.compact || this.ctx.sampleRate<=32000) return this.ctx;
    if (!this.lowRate) {
      try { this.lowRate = new OfflineAudioContext(1, 1, 32000); }
      catch { this.lowRate = this.ctx; }
    }
    return this.lowRate;
  }

  async get(job) {
    const {r}=job;
    for (let retry = 0; retry < 4; retry++) {
      try {
        let data=this.encoded.get(r.f) || await read(this.base+r.f,'arrayBuffer');
        // Keep distant notes compressed until they approach playback.
        // decodeAudioData detaches its input, so give it a copy if this
        // take may be needed again after its large PCM buffer is pruned.
        if(!job.decode || !this.ctx.startRendering){
          this.encoded.set(r.f,data);
          if(!job.decode)return true;
          data=data.slice(0);
        }
        const buf = await new Promise((resolve,reject) => this.decoder(r).decodeAudioData(data, resolve, reject));
        r.off = buf.duration - r.dur > .012 ? this.meta.encoderDelay : 0;
        if (r.steady)steadyLoop(buf,r);
        this.buffers[r.f] = buf;
        const bytes = buf.numberOfChannels * buf.length * 4;
        this.recent.set(r.f, bytes);
        this.bytes += bytes;
        return true;
      } catch {
        this.encoded.delete(r.f);
        if (this.ctx.state === 'closed') break;
        if (retry < 3) await sleep(180 * 3 ** retry);
      }
    }
    this.unavailable.set(r.f, Date.now() + 15000);
    return false;
  }

  async prepare(events, progress, decodeUntil=Infinity) {
    const wanted=new Set(),later=new Set();
    for(const event of events){
      const set=event.t>=decodeUntil?later:wanted;
      for(const r of this.regions(event))set.add(r);
    }
    const ready=this.load(wanted,progress);
    for(const r of later)if(!wanted.has(r))this.request(r,false);
    return ready;
  }

  async load(wanted, progress) {
    let done = 0;
    await Promise.all(Array.from(wanted, async r => {
      await this.request(r);
      done++;
      if (progress) progress(done, wanted.size);
    }));
  }

  // Keep encoded files for the whole look-ahead and PCM for the next
  // few bars. Active voices retain their own pointers to playing buffers.
  prune(queue, limit = 112 * 1024 * 1024, decodeUntil=Infinity) {
    const keep=new Set(),ahead=new Set();
    for(const ev of queue)for(const r of this.regions(ev)){
      ahead.add(r.f);
      if(ev.t<decodeUntil || !this.encoded.has(r.f))keep.add(r.f);
    }
    for(const key of this.encoded.keys())if(!ahead.has(key))this.encoded.delete(key);
    if (this.bytes <= limit) return;
    for (const [key, size] of this.recent) {
      if (this.bytes <= limit) break;
      if (keep.has(key)) continue;
      this.recent.delete(key);
      delete this.buffers[key];
      this.bytes -= size;
    }
  }
}
