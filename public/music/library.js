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

// The sampler and its look-ahead must agree on the velocity layers.
// For a one-shot the small random change in articulation can land on
// either side of the nearest velocity boundary.
export const velocityPosition=(inst,d)=>Math.pow(Math.min(1,Math.max(0,d)),inst.kind==='sustain'?1.55:1)*(inst.layers.length-1);
function layersFor(inst,event) {
  const top=inst.layers.length-1;
  if(!top)return 1;
  const curve=event.dyn;
  const d=typeof curve==='number'?curve:curve[0][1];
  if(inst.kind!=='sustain'){
    const a=Math.round(velocityPosition(inst,d-.04)),b=Math.round(velocityPosition(inst,d+.04));
    return (1<<a)|(1<<b);
  }
  let min=d,max=d;
  if(typeof curve!=='number')for(const [,level] of curve){
    min=Math.min(min,level);max=Math.max(max,level);
  }
  if(velocityPosition(inst,max)<.08)return 1;
  if(velocityPosition(inst,min)>top-.08)return 1<<top;
  return (1<<inst.layers.length)-1;
}

export class SampleLibrary {
  constructor(context, base, tracks) {
    this.ctx = context;
    this.base = base + 'samples/';
    this.tracks = tracks;
    this.buffers = Object.create(null);
    this.pending = new Map();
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

  request(r) {
    if (this.buffers[r.f]) {
      const size = this.recent.get(r.f);
      this.recent.delete(r.f);
      this.recent.set(r.f, size);
      return Promise.resolve(true);
    }
    if (this.pending.has(r.f)) return this.pending.get(r.f);
    if (this.unavailable.get(r.f) > Date.now()) return Promise.resolve(false);
    this.unavailable.delete(r.f);
    const promise = new Promise(resolve => this.jobs.push({r,resolve}));
    this.pending.set(r.f, promise);
    this.pump();
    return promise;
  }

  pump() {
    while (this.working < 7 && this.jobs.length) {
      const {r,resolve} = this.jobs.shift();
      this.working++;
      this.get(r).then(resolve).finally(() => {
        this.pending.delete(r.f);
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

  async get(r) {
    for (let retry = 0; retry < 4; retry++) {
      try {
        const data = await read(this.base + r.f, 'arrayBuffer');
        const buf = await new Promise((resolve,reject) => this.decoder(r).decodeAudioData(data, resolve, reject));
        r.off = buf.duration - r.dur > .012 ? this.meta.encoderDelay : 0;
        if (r.steady)steadyLoop(buf,r);
        this.buffers[r.f] = buf;
        const bytes = buf.numberOfChannels * buf.length * 4;
        this.recent.set(r.f, bytes);
        this.bytes += bytes;
        return true;
      } catch {
        if (this.ctx.state === 'closed') break;
        if (retry < 3) await sleep(180 * 3 ** retry);
      }
    }
    this.unavailable.set(r.f, Date.now() + 15000);
    return false;
  }

  async prepare(events, progress) {
    const wanted = new Set(events.flatMap(e => this.regions(e)));
    return this.load(wanted,progress);
  }

  async load(wanted, progress) {
    let done = 0;
    await Promise.all(Array.from(wanted, async r => {
      await this.request(r);
      done++;
      if (progress) progress(done, wanted.size);
    }));
  }

  // Protect the entire unscheduled window, even if that temporarily takes
  // us over budget when the tab is going into the background.
  prune(queue, limit = 112 * 1024 * 1024) {
    if (this.bytes <= limit) return;
    const keep = new Set();
    for (const ev of queue) for (const r of this.regions(ev)) keep.add(r.f);
    for (const [key, size] of this.recent) {
      if (this.bytes <= limit) break;
      if (keep.has(key)) continue;
      this.recent.delete(key);
      delete this.buffers[key];
      this.bytes -= size;
    }
  }
}
