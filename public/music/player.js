import { composerFor, engineFor } from './modes.js';

const baseURL = new URL('.', import.meta.url).href;
export const dispatchAt = e => (e.t ?? e.t0) - (e.lead || 0);
const byTime = (a,b) => dispatchAt(a)-dispatchAt(b);
const wait = ms => new Promise(resolve=>setTimeout(resolve, ms));

function move(event, dt) {
  if (event.t !== undefined) event.t += dt;
  else {event.t0 += dt;event.t1 += dt;}
}
function offset(info,dt) {
  move(info,dt);
  for(const ch of info.chords) move(ch,dt);
  for(const layer of info.layers) {layer.enter+=dt;layer.exit+=dt;}
  info.barTimes = info.barTimes.map(t=>t+dt);
  info.beatTimes = info.beatTimes.map(t=>t+dt);
}

// Short horizons for scheduling, longer ones for decoding. One integer seed
// drives both the music and the sampler. Wall-clock time never enters the score.
export class Player {
  constructor(callbacks) {
    this.hooks=callbacks;
    this.infos=[];
    this.notes=[];
    this.effects=[];
    this.decisions=[];
    this.queue=[];
    this.volume=.82;
    this.running=false;
    this.busy=false;
    this.lastTick=0;
    this.lastPrune=0;
    this.shifts=0;
    document.addEventListener('visibilitychange',()=>{ if(this.running)this.tick(); });
  }

  get now() {
    const c=this.ctx;
    if (!c) return 0;
    const fallback=c.currentTime-Math.min(.25,c.outputLatency||0);
    if(this.mode!=='orchestra')return Math.max(0,fallback);

    // Track the sample reaching the speakers, not the block being
    // scheduled. The orchestra's mastering delay precedes the device.
    if(c.state==='suspended' && this.audibleTime!=null)return this.audibleTime;
    let output=fallback-(c.baseLatency||0);
    const stamp=c.getOutputTimestamp?.();
    if(stamp && stamp.performanceTime>0){
      const elapsed=(performance.now()-stamp.performanceTime)/1000;
      if(elapsed>=0 && elapsed<.25)output=Math.min(c.currentTime,stamp.contextTime+elapsed);
    }
    const t=output-(this.engine?.outputDelay||0);
    return this.audibleTime=Math.max(this.audibleTime??0,t);
  }

  get current() {
    const t=this.now;
    return this.infos.find(i=>i.t0<=t && t<i.t1)
      || this.infos.findLast(i=>i.t0<=t) || this.infos[0];
  }

  async start(seed,paused=false,mode=this.mode||'orchestra') {
    if (this.busy) return false;
    this.busy=true;
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)({latencyHint:'playback'});
        // Resume in the click handler, before any network requests on iOS.
        await this.ctx.resume();
      } else if (!paused && this.ctx.state!=='running') await this.ctx.resume();
      const engine=engineFor(mode,this.ctx,seed);
      const comp=composerFor(mode,seed);
      const pre=[comp.next()];
      const initial=pre[0].events.filter(ev=>dispatchAt(ev)<5.8);
      await engine.open?.(baseURL,mode===this.mode?this.engine.library:undefined);
      await engine.library.prepare(initial,(d,n)=>this.hooks.progress(d/n));
      if (mode==='orchestra' && !initial.some(ev=>ev.type==='note' && engine.library.regions(ev).some(r=>engine.buffers[r.f]))) {
        engine.library.unavailable.clear();
        throw Error('The opening samples could not load. Check your connection and try again.');
      }
      engine.build();
      const old=this.engine;
      if(old && this.running){
        const t=this.ctx.currentTime;
        const v=old.volume.gain;
        v.cancelScheduledValues(t);
        v.setValueAtTime(v.value,t);
        v.linearRampToValueAtTime(0,t+.52);
        await wait(570);
      }
      this.stopClock();
      if (old) {old.volume.disconnect();old.onNote=old.onEffect=null;}
      // A new stage can take longer to compile than the opening lead-in.
      // Establish the audio origin after that work so bar one stays in sync.
      if(old&&mode!==this.mode){
        this.running=false;
        await this.hooks.beforeModeChange?.(mode);
      }
      Object.assign(this,{mode,seed,engine,composer:comp,pre,infos:[],notes:[],effects:[],decisions:[],queue:[],
        base:this.ctx.currentTime+.19,audibleTime:null,lastPrune:0,shifts:0,waiting:false});
      this.origin=this.base+.3;
      engine.onNote=(track,pitch,t,dur,dyn,detail)=>this.notes.push({track,pitch,t,dur,dyn,...detail});
      engine.onEffect=(track,pitch,t,dur,dyn)=>this.effects.push({track,pitch,t,dur,dyn});
      engine.volume.gain.setValueAtTime(this.volume,this.ctx.currentTime);
      this.running=!paused;
      this.hooks.begin(seed,mode);
      this.tick();
      if (!paused) this.startClock();
      return true;
    } finally {this.busy=false;}
  }

  async toggle(){
    if (this.busy || !this.engine) return;
    this.busy=true;
    try {
      if(this.running && this.ctx.state==='running'){
        this.running=false;this.stopClock();
        await this.ctx.suspend();
      }else{
        await this.ctx.resume();
        this.running=true; this.tick();this.startClock();
      }
    } finally {this.busy=false;}
  }

  setVolume(v){
    this.volume=v;
    if(this.engine) this.engine.volume.gain.setTargetAtTime(v,this.ctx.currentTime,.03);
  }

  startClock() {
    this.stopClock();
    // The worker remains available when page timers are rate limited. The
    // interval is a watchdog as some embedded views disallow blob workers.
    try {
      const url=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),85)'],{type:'text/javascript'}));
      this.worker=new Worker(url);
      URL.revokeObjectURL(url);
      this.worker.onmessage=()=>{if(this.running)this.tick();};
    } catch {this.worker=null;}
    this.timer=setInterval(()=>{if(!this.worker || performance.now()-this.lastTick>380)this.tick();},100);
  }

  stopClock(){
    this.worker?.terminate();
    this.worker=null;
    clearInterval(this.timer);
  }

  // After a freeze, move the rest of the performance forward as a unit.
  // Slides also apply to barlines and the decisions attached to the notes.
  shift(dt) {
    this.shifts++;
    this.base+=dt; this.origin+=dt;
    for(const ev of this.queue)move(ev,dt);
    for(const i of this.infos)offset(i,dt);
    for(const d of this.decisions)move(d,dt);
  }

  tick() {
    const ctx=this.ctx;
    const now=ctx.currentTime;
    const hidden=document.hidden;
    // Future voices cost audio-thread time as soon as they are connected.
    // Keep the live graph bounded even when the tab is hidden.
    const ahead=5;
    // Synth notes can always be made synchronously. Only the orchestra
    // depends on files arriving over the network.
    const bank=this.mode==='synth'?null:this.engine.library;
    // Plan and prepare instruments well ahead without connecting their nodes.
    const fetchAhead=hidden ? 68 : 52;
    const decodeUntil=now+(hidden?20:14);
    let fresh=false;
    while (!this.infos.length || this.infos.at(-1).t1<now+fetchAhead) {
      const {events,info,decisions}=this.pre.shift() || this.composer.next();
      offset(info,this.base);
      this.infos.push(info);
      for(const e of events) {move(e,this.base);this.queue.push(e);}
      for(const d of decisions){move(d,this.base);this.decisions.push(d);}
      fresh=true;
    }
    if (fresh){
      this.queue.sort(byTime);
      this.decisions.sort((a,b)=>a.t-b.t);
      if(!bank)this.engine.library.warm(this.queue);
    }
    const refresh=now-this.lastPrune>2 && !this.busy;
    if(bank && (fresh || refresh)){
      const engine=this.engine;
      bank.prepare(this.queue,undefined,decodeUntil).then(()=>{
        if(engine===this.engine && !this.busy)bank.prune(this.queue,undefined,decodeUntil);
      });
    }
    if (this.queue.length && dispatchAt(this.queue[0])<now-.02) this.shift(now+.45-dispatchAt(this.queue[0]));
    // A late file must never turn into a burst of simultaneous notes.
    let n=0;
    const horizon=now+ahead;
    while(n<this.queue.length && dispatchAt(this.queue[n])<horizon){
      const e=this.queue[n];
      if (bank && !bank.ready(e))break;
      this.engine.play(e);
      if(e.type==='gate'){
        // Match the sampler's cutoff of already-connected voices.
        for(const list of [this.notes,this.effects])for(const note of list){
          if(note.track!=='shimmer' && note.t+note.dur>e.t0)
            note.dur=Math.max(0,e.t0-note.t);
        }
      }
      n++;
    }
    this.queue.splice(0,n);
    const held=bank && this.queue.length && dispatchAt(this.queue[0])<now+.34 && !bank.ready(this.queue[0]);
    if(held)this.shift(now+.52-dispatchAt(this.queue[0]));
    if(!!held!==this.waiting){
      this.waiting=!!held;
      this.hooks.waiting(!!held);
    }
    if (refresh) {
      this.lastPrune=now;
      this.notes=this.notes.filter(note=>note.t+note.dur>now-26);
      this.effects=this.effects.filter(note=>note.t+note.dur>now-2);
    }
    while(this.infos.length>1 && this.infos[1].t0<=now-2)this.infos.shift();
    // When a stream is changed while paused, its first decisions should
    // already be visible even though the audio clock is stopped.
    const audible=this.running?this.now:Math.max(this.origin,this.now);
    while(this.decisions.length && this.decisions[0].t<=audible){
      const t=this.decisions[0].t, group=[];
      while(this.decisions.length && this.decisions[0].t-t<.075)group.push(this.decisions.shift());
      this.hooks.decide(group);
    }
    this.hooks.tick(this.current);
    this.lastTick=performance.now();
  }
}
