import { reversePeak } from './synth-textures.js';
import { profiles } from './synth-palette.js';
import { readMaterial } from './synth-material.js';
import { randomSource } from './synth-score.js';
import { voiceBuffer, voiceName } from './synth-voices.js';
import { makeDrum, space } from './synth-kit.js';

const gain=(ctx,value)=>{
  const node=ctx.createGain();node.gain.value=value;return node;
};
function filter(ctx,type,hz,q=0,level=0){
  const f=ctx.createBiquadFilter();
  f.type=type;f.frequency.value=hz;f.Q.value=q;f.gain.value=level;
  return f;
}
const path=(...nodes)=>nodes.reduce((a,b)=>{a.connect(b);return b;});
const db=x=>10**(x/20);
const banks=new WeakMap();

const alternates=new Set(['hat','open','clap','snap','shaker']);
function bankKey(e){
  const v=voiceName(e);
  if(v)return [v,Math.round(e.pitch/4)*4];
  return [e.track,e.track==='kick'?e.style:(e.kit||0)+(e.alternate?4:0)];
}
class SynthBank {
  constructor(ctx){
    this.ctx=ctx;this.sounds=new Map();
    this.room=space(ctx);
  }
  sound(e){
    const [kind,key]=bankKey(e);
    const id=kind+':'+key;
    if(!this.sounds.has(id)){
      const buffer=(voiceName(e)?voiceBuffer:makeDrum)(this.ctx,kind,key,this.material);
      this.sounds.set(id,buffer);
    }
    return this.sounds.get(id);
  }
  pending(events){
    const pending=new Map();
    const queue=e=>{
      const id=bankKey(e).join(':');
      if(!this.sounds.has(id))pending.set(id,e);
    };
    for(const e of events){
      queue(e);
      if(alternates.has(e.track))queue({...e,alternate:true});
      if(e.track==='lead'||['voice','choir'].includes(voiceName(e)))queue({track:'air'});
    }
    return pending;
  }
  // Keep the next bank off the animation thread. Even one idle callback
  // can run through several frames when making a long stereo patch.
  warm(events){
    // Retain the current and upcoming sounds only. Already scheduled
    // sources hold their own references until the tails finish.
    const needed=new Set();
    for(const e of events)if(e.patch)needed.add(e.patch);
    for(const key of this.sounds.keys()){
      const kind=key.split(':')[0];
      if(profiles[kind]&&!needed.has(kind))this.sounds.delete(key);
    }
    this.upcoming=this.pending(events);
    if(this.warming||!this.upcoming.size)return;
    this.warming=true;
    if(this.noWorker)return this.warmOnIdle();
    let worker;
    const fallback=event=>{
      event?.preventDefault();
      worker?.terminate();
      this.noWorker=true;
      this.warmOnIdle();
    };
    try{
      worker=new Worker(new URL('./synth-worker.js',import.meta.url),{type:'module'});
      worker.onerror=worker.onmessageerror=fallback;
      worker.postMessage({material:this.material});
    }catch{return fallback();}
    // One request at a time keeps queued work bounded through shuffles.
    const next=()=>{
      for(const [id,e] of this.upcoming){
        if(this.sounds.has(id)){this.upcoming.delete(id);continue;}
        const [kind,key]=bankKey(e);
        worker.postMessage({id,kind,key,voice:!!voiceName(e)});
        return;
      }
      worker.terminate();
      this.warming=false;
    };
    worker.onmessage=({data:{id,channels,rate}})=>{
      // A shuffle may have replaced the queue. A late result can also
      // have been filled synchronously by the audio scheduler.
      if(this.upcoming.delete(id)&&!this.sounds.has(id)){
        const buffer=this.ctx.createBuffer(channels.length,channels[0].length,rate);
        channels.forEach((samples,i)=>buffer.getChannelData(i).set(samples));
        this.sounds.set(id,buffer);
      }
      next();
    };
    next();
  }
  // Some embedded browsers block module workers. The scheduler can
  // always build a missing tone immediately, even in a sleeping tab.
  warmOnIdle(){
    const queue=()=>{
      if(window.requestIdleCallback)requestIdleCallback(work,{timeout:120});
      else setTimeout(work,23);
    };
    const work=()=>{
      for(const [id,e] of this.upcoming){
        this.upcoming.delete(id);
        if(!this.sounds.has(id)){this.sound(e);break;}
      }
      if(this.upcoming.size)queue();
      else this.warming=false;
    };
    queue();
  }
  async prepare(events,progress){
    const unique=this.pending(events);
    let n=0;
    for(const e of unique.values()){
      this.sound(e);
      progress?.(++n,unique.size);
    }
  }
}

// Dry level in dB relative to the mix bus, space send, stereo echo send.
const mix={
  impact:[-9,.15,0],reverse:[-9.6,.73,.18],
  kick:[-6.9,0,0], clap:[-7.8,.34,0],snap:[-10.65,.39,.12],tom:[-13,.23,.15],
  hat:[-14,.08,0],open:[-13.6,.13,0],shaker:[-15.7,.1,0],crash:[-16,.24,0],
  rise:[-16,.32,0],wash:[-17,.32,0],
  pulse:[-13.8,.23,.18],reese:[-8.3,.099,0],bloom:[-14.6,.39,.13],
  bass:[-5.7,0,0],pad:[-14.2,.3,0],chords:[-13.6,.24,.12],
  pluck:[-10.5,.53,.57],lead:[-6.95,.59,.295],chop:[-7.1,.49,.44],
  descant:[-13.6,.61,.22],halo:[-15.3,.66,.21],double:[-14.9,.24,.08],harmony:[-13.4,.38,.24],spark:[-13,.47,.46]
};
export class SynthEngine {
  constructor(ctx,{seed}){
    this.ctx=ctx;this.seed=seed;this.parts=new Map();
    if(!banks.has(ctx))banks.set(ctx,new SynthBank(ctx));
    this.library=banks.get(ctx);
  }
  async open(){
    const lib=this.library;
    lib.ready??=readMaterial(this.ctx).catch(()=>{
      // Playback is still available if this browser lacks FLAC decoding.
      console.warn('Using synthesized sources for all instruments.');
      return null;
    });
    lib.material=await lib.ready;
  }
  // Independent sequences keep every articulation intact in an isolated
  // stem, through pause/resume and when rendering ahead of the clock.
  part(track){
    if(!this.parts.has(track)){
      const id=[...track].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0),this.seed);
      this.parts.set(track,{random:randomSource(id),off:-1});
    }
    return this.parts.get(track);
  }
  spectrum(track){
    const part=this.parts.get(track);
    if(!part?.meter)return null;
    if(part.readAt!==this.ctx.currentTime){
      part.meter.getByteFrequencyData(part.bins);
      part.readAt=this.ctx.currentTime;
    }
    return part.bins;
  }
  waveform(track){
    const part=this.parts.get(track);
    if(!part?.meter)return null;
    part.trace??=new Float32Array(part.meter.fftSize);
    if(part.traceAt!==this.ctx.currentTime){
      part.meter.getFloatTimeDomainData(part.trace);
      part.traceAt=this.ctx.currentTime;
    }
    return part.trace;
  }
  build(){
    const c=this.ctx;
    const input=gain(c,1);this.volume=gain(c,1);
    this.analyser=c.createAnalyser();
    this.volume.connect(this.analyser);
    this.volume.connect(c.destination);
    const glue=c.createDynamicsCompressor();
    glue.threshold.value=-10;glue.knee.value=8;glue.ratio.value=2.1;
    glue.attack.value=.027;glue.release.value=.097;
    const ceiling=c.createWaveShaper();
    ceiling.curve=Float32Array.from({length:8193},(_,i)=>{
      const x=i/2048-2;
      return Math.sign(x)*(.6<Math.abs(x)?.6+.28*Math.tanh((Math.abs(x)-.6)/.28):Math.abs(x));
    });
    ceiling.oversample='2x';
    path(input,filter(c,'highpass',26,.4),filter(c,'peaking',385,.92,-2.8),
      filter(c,'peaking',158,.84,1.46),filter(c,'peaking',1270,.87,.85),
      filter(c,'peaking',2900,1.34,-1.65),filter(c,'highshelf',6250,.7,2.65),
      glue,gain(c,.405),ceiling,gain(c,db(-2.15)),this.volume);
    this.drum=input;
    this.low=gain(c,1);this.keys=gain(c,1);this.top=gain(c,1);
    this.low.connect(input);
    this.width=gain(c,1);
    path(this.width,filter(c,'highpass',98,.4),filter(c,'peaking',205,.91,1.2),input);
    path(this.keys,filter(c,'highpass',137,.45),input);
    path(this.top,filter(c,'highpass',175,.35),input);
    this.space=gain(c,1);
    const room=c.createConvolver();
    room.normalize=false;room.buffer=this.library.room;
    path(this.space,filter(c,'highpass',330,.3),room,filter(c,'lowpass',7800),gain(c,.82),this.keys);
    // The return is deliberately darker. Short, slowly moving delays
    // widen just the high frequencies. Modulation is scheduled ahead
    // below so switching modes cannot leave free-running LFOs behind.
    this.chorus=gain(c,1);
    const shine=path(this.chorus,filter(c,'highpass',510,.5),filter(c,'lowpass',7400));
    this.sides=[-1,1].map(sign=>{
      const delay=c.createDelay(.1),pan=c.createStereoPanner();
      pan.pan.value=sign*.96;
      path(shine,delay,pan,gain(c,.48),this.top);
      path(delay,gain(c,.28),this.space);
      return delay.delayTime;
    });
    this.modFrame=0;
    this.echo=gain(c,1);
    const send=path(this.echo,filter(c,'highpass',395,.2),filter(c,'lowpass',3600));
    this.taps=[];
    for(const [beats,pan,wet] of [[.75,-.85,.71],[1.5,.81,.46],[2.25,-.74,.23],[3,.76,.14]]){
      const delay=c.createDelay(2),p=c.createStereoPanner();p.pan.value=pan;
      const tap=path(send,delay,p,gain(c,wet));
      tap.connect(this.keys);
      path(tap,gain(c,.83),this.space);
      this.taps.push({beats,delay});
    }
  }
  pulse(e){
    const t=e.t, beat=60/e.bpm;
    // Restore the attack of each kick, then open the sustained parts into
    // the offbeat. The minimum spacing between two kicks is an eighth.
    const duration=beat*(e.style===1?.72:.55);
    for(const [bus,amt] of [[this.low,.98],[this.width,.93],[this.keys,e.style===1?.86:.67],[this.top,.22]]){
      const g=bus.gain;
      // A syncopated second hit can arrive before the first recovery.
      g.cancelScheduledValues(t-.009);
      g.setValueAtTime(1,t-.009);
      g.linearRampToValueAtTime(1-amt*e.pump,t+.003);
      g.setValueAtTime(1-amt*e.pump,t+.039);
      g.linearRampToValueAtTime(1-amt*.44*e.pump,t+duration*.58);
      g.linearRampToValueAtTime(1,t+duration);
    }
  }
  modulate(t){
    // Count frames from the first note to keep the motion reproducible
    // whether the clock starts at zero or after a mode change.
    this.modOrigin??=t;
    if(t>=this.modOrigin+.04*this.modFrame-.24){
      for(;this.modOrigin+.04*this.modFrame<t+1.16;this.modFrame++){
        const pos=this.modFrame*.04;
        for(let i=0;i<2;i++){
          const f=this.sides[i];
          const seconds=.013+i*.009+.0028*Math.sin(pos*(i?1.54:1.18)+3*i)+.00042*Math.sin(pos*6.4+i);
          if(!this.modFrame)f.setValueAtTime(seconds,t);
          else f.linearRampToValueAtTime(seconds,this.modOrigin+pos);
        }
      }
    }
  }
  play(e){
    const c=this.ctx, t=e.t;
    this.modulate(t);
    if(this.bpm!==e.bpm){
      this.bpm=e.bpm;
      for(const {delay,beats} of this.taps)delay.delayTime.setValueAtTime(beats*60/e.bpm,t-.01);
    }
    const src=c.createBufferSource(), track=e.track;
    const part=this.part(track),random=part.random;
    const connected=t-part.off<.089, repeated=e.pitch===part.pitch;
    part.pitch=e.pitch;part.off=t+e.dur;
    const [level,verb,echo]=mix[track];
    const profile=profiles[e.patch];
    const amp=gain(c,0),s=amp.gain;
    let hit=e;
    if(alternates.has(track)){
      part.alternate=!part.alternate;
      if(!part.alternate)hit={...e,alternate:true};
    }
    const buffer=src.buffer=this.library.sound(hit);
    let target=this.drum;
    let offset=0,end,trim=1,envelope;
    if(!voiceName(e)){
      if(track==='kick')this.pulse(e);
      if(track==='rise'||track==='wash'){
        offset=buffer.duration-Math.min(buffer.duration,e.dur);
        if(track==='wash')offset=0;
        src.playbackRate.value=(buffer.duration-offset)/e.dur;
        // A shortened rise starts partway into the noise. Ease it in.
        s.setValueAtTime(0,t);s.linearRampToValueAtTime(1,t+.11);
      }else{
        const bend=alternates.has(track)?(random()-.5)*.9:0;
        src.playbackRate.value=2**(((e.tune||0)+bend)/12);
        s.setValueAtTime(1,t);
      }
      end=t+(buffer.duration-offset)/src.playbackRate.value;
      src.connect(amp);
    }else{
      const kind=voiceName(e), anchor=bankKey(e)[1];
      src.playbackRate.value=2**((e.pitch-anchor)/12);
      const bass=track==='bass',pad=track==='pad',pluck=track==='pluck'||track==='spark',keys=track==='chords';
      const chop=track==='chop';
      target=bass?this.low:pad||keys||pluck?this.keys:this.top;
      const d=e.dur,off=t+d;
      const solo=track==='lead', mallet=kind==='mallet';
      const stress=e.stress??.5;
      const touch=.78+.25*random()+.16*(e.dyn-.45);
      const vowel=kind==='voice'||kind==='choir';
      offset=bass?0:pluck||mallet?.0005+random()*(repeated?.009:.004):
        vowel?(chop?.075:connected?.086:0)+random()*.045:.005+random()*.31;
      const bright=e.bright??1;
      let attack=.012, release=.22, hold=.77, cutoff=5600,body=3300,decay=.16, q=.6;
      if(track==='pulse'){
        target=this.keys;
        attack=.007;release=.12;hold=.88;
        cutoff=5920*bright;body=1610*bright;decay=.45;q=1.33;
      }else if(kind==='reese'){
        target=this.width;
        attack=.036;release=.15;hold=.92;
        cutoff=1470*bright;body=468*bright;decay=.23;q=e.arch===2?3.9:1.35;
      }else if(kind==='bloom'){
        target=this.keys;
        attack=.087;release=.35;hold=.93;
        cutoff=5700*bright;body=2170*bright;decay=.25;q=.93;
      }else if(bass){
        attack=.004;release=.056;hold=.83;
        cutoff=(e.style===2?2450:e.style===0?900:1870)*bright;body=189+140*bright;decay=.121;q=1.54;
        src.detune.setValueAtTime(42,t);src.detune.exponentialRampToValueAtTime(1,t+.02);
      }else if(pad){
        const tone=profile??profiles.strings;
        ({attack,release,hold,decay,q,trim}=tone);
        cutoff=tone.peak*bright;body=tone.body*bright;
        if(kind==='felt')offset*=.025;
        if(kind==='vowels')offset*=1.88;
        if(kind==='brass'){
          src.detune.setValueAtTime(-43*touch,t);
          src.detune.setTargetAtTime(0,t+.006,.033);
        }
      }else if(keys){
        attack=.006;release=.19;hold=.48;
        cutoff=6100*bright;body=970*bright;decay=.192;q=2.5;
      }else if(pluck){
        const tone=profile??profiles.glass;
        ({release,hold,decay,q,trim}=tone);
        attack=tone.attack*(.67+.66*random());
        cutoff=(kind==='bell'?8650:tone.peak)*(.42+.63*bright);
        body=tone.body*(.575+.425*bright);
        const bend=tone.bend*(.53+.94*random());
        if(bend){
          src.detune.setValueAtTime(bend,t);
          src.detune.setTargetAtTime(0,t+.001,kind==='flute'?.026:kind==='mouth'?.018:.012);
        }
        if(kind==='chip'){
          // A brief upper octave gives the square pulse a stepped attack.
          src.detune.setValueAtTime(1200,t);
          src.detune.setValueAtTime(0,t+Math.min(.024,d*.151));
        }else if(kind==='backspin'){
          offset=Math.max(0,reversePeak-d*src.playbackRate.value);
        }else if(kind==='acid'){
          const hz=440*2**((e.pitch-69)/12);
          cutoff=Math.min(7200,hz*(3.7+4.2*bright)*touch);
          body=hz*.58;
        }
      }else{
        const bend=src.detune;
        // Tie nearby notes through a shallow scoop. A repeated pitch
        // gets a fresh start, while a longer note relaxes after the beat.
        const fallIn=connected&&!repeated?(e.glide||0)*(mallet?14:chop?27:kind==='pulse'?49:43):0;
        const pitchIn=fallIn||(mallet?-12:-(e.accent?45:19)*(.62+random()*.66));
        const join=(mallet?.035:chop?.047:connected?.065:.084)*(.77+random()*.4);
        const settle=(random()-.5)*8;
        bend.setValueAtTime(pitchIn,t);
        bend.linearRampToValueAtTime(.64*pitchIn,t+join*.33);
        bend.linearRampToValueAtTime(-.069*pitchIn+settle,t+join*.86);
        bend.linearRampToValueAtTime(settle,t+join*1.26);
        const rate=29+random()*6.2,phase=random()*6.283;
        // Keep quick syllables clear. Open the vibrato on a held peak
        // after the pitch settles, easing it back for the resolution.
        const delay=solo?.12+d*.12+random()*.05:.068+random()*.16;
        const depth=(mallet?8:vowel?24:13)*(solo?.53+.54*stress+random()*.18:.56+random()*.67);
        for(let k=join*1.26+.016;k<d+.115;k+=.016){
          const amt=Math.max(0,Math.min(1,(k-delay)*3.3));
          const fall=e.ending?Math.max(0,(k-d+.096)*202):0;
          const drift=4.6*Math.sin(phase+k*12)+settle*Math.exp(-4*k);
          bend.linearRampToValueAtTime(drift+amt*depth*Math.sin(k*rate+phase+.43*Math.sin(k*8))-fall,t+k);
        }
        cutoff=(kind==='saw'?8410:6300)*bright;
        body=(kind==='pulse'?1310:2420)*bright;q=.86;
        if(solo && !mallet && !vowel){
          attack=connected?.007:.011;hold=e.accent?.68:.49;release=.31;decay=.19;trim=1.12;
        }

        if(mallet){
          attack=.004+.009*random();hold=e.accent?.47:.29;release=.43;decay=.235;
          cutoff=7280*touch;body=1450;trim=1.05;
        }
        if(vowel){
          const choir=kind==='choir';
          const shape=e.form??1;
          const f=[2190,4240,6580][shape]*touch*(solo||chop?bright:1);
          const tone=filter(c,'lowpass',f,.38);
          const a=filter(c,'peaking',1170,1.32,-6.17);
          const b=filter(c,'peaking',[620,1820,2590][shape],2.5,2.9);
          const air=filter(c,'highshelf',4800,.8,3.18);
          const onset=choir?.136:chop?.017:connected?.036:.061;
          tone.frequency.setValueAtTime(choir?1020:connected?1420:840,t);
          tone.frequency.exponentialRampToValueAtTime(f,t+Math.min(d*.49,onset));
          tone.frequency.setTargetAtTime((choir?1920:e.ending?950:1740)*touch,t+d*.52,.11);
          const mid=b.frequency.value;
          b.frequency.setValueAtTime(mid*(connected?1.22:.71),t);
          b.frequency.setTargetAtTime(mid,t+.008,Math.min(.084,d*.2));
          path(src,tone,a,b,air,amp);
          attack=choir?.101:chop?.006:connected?.018:.033;
          hold=choir?.89:chop?.49:e.accent?.77:.56;
          release=choir?.47:chop?.097:e.ending?.32:.21;
          trim=choir?.82:1.19;
        }
      }
      if(vowel||solo){
        const air=c.createBufferSource();
        air.buffer=this.library.sound({track:'air'});
        const breath=gain(c,0);
        const flow=breath.gain;
        flow.setValueAtTime(0,t);
        const amt=(vowel?.41:mallet?.22:.096)*(connected?.49:1);
        flow.linearRampToValueAtTime(amt*touch,t+Math.min(.016,d*.5));
        flow.setTargetAtTime(vowel?.099:.024,t+Math.min(.021,d*.61),.032);
        if(d>.27&&solo)flow.setTargetAtTime(vowel?.18:.117,off-.076,.059);
        flow.setTargetAtTime(0,off,.035);
        const hiss=filter(c,'bandpass',3600,1.25);
        hiss.frequency.setValueAtTime((repeated?5300:2710)*touch,t);
        hiss.frequency.exponentialRampToValueAtTime((e.accent?7860:4930)*touch,t+Math.min(d,.093));
        path(air,hiss,breath,amp);
        air.start(t,.02+random()*.23);air.stop(off+.16);
      }
      if(!vowel){
        cutoff*=touch;
        body*=.63+.37*touch;
        const lp=filter(c,'lowpass',Math.max(250,cutoff),q);
        lp.frequency.setValueAtTime(Math.max(250,cutoff),t+.005);
        lp.frequency.setTargetAtTime(Math.max(170,body),t+.005,decay*.38);
        let source=src;
        if(kind==='backspin'){
          const f=lp.frequency;
          f.cancelScheduledValues(t);
          f.setValueAtTime(Math.max(240,body*.54),t);
          f.exponentialRampToValueAtTime(Math.max(580,cutoff),off);
        }else if(kind==='brass'){
          const f=lp.frequency;
          f.cancelScheduledValues(t);
          f.setValueAtTime(330,t);
          f.exponentialRampToValueAtTime(Math.max(650,cutoff),t+Math.min(.135,d*.35));
          f.setTargetAtTime(Math.max(350,body),t+Math.min(.135,d*.35),.16);
        }else if(solo || (pad && kind!=='tide' && kind!=='felt')){
          const f=lp.frequency;
          f.cancelScheduledValues(t);
          const rise=pad?d*(.26+random()*.37):Math.min(d*.33,(mallet?.007:.015)+random()*.015);
          const open=Math.max(body,cutoff);
          f.setValueAtTime(Math.max(380,body*(pad?.29:mallet?.55:.65)),t);
          f.exponentialRampToValueAtTime(Math.max(420,open),t+rise);
          f.exponentialRampToValueAtTime(Math.max(260,body),t+Math.min(d*.78,rise+decay));
          f.setTargetAtTime(Math.max(280,body*(e.ending?.42:1.47)),t+d*.8,.089);
          if(solo && !mallet){
            const notch=filter(c,'peaking',1260,1.64,-5.6);
            const edge=filter(c,'peaking',3150,2.4,3.4);
            notch.frequency.setValueAtTime(670,t);
            notch.frequency.exponentialRampToValueAtTime(1540,t+Math.min(d*.61,.21));
            edge.frequency.setValueAtTime(4860,t);
            edge.frequency.exponentialRampToValueAtTime(2110,t+Math.min(d,.26));
            source=path(src,notch,edge);
          }
        }
        if(kind==='reese'||kind==='bloom'||kind==='tide'){
          const dark=kind==='reese';
          const beat=(dark&&e.arch===0?2:1)*60/e.bpm;
          // Open into the upbeat and close on the downbeat. Each bar
          // has its own accent pattern underneath the faster amplitude duck.
          const f=lp.frequency;
          f.cancelScheduledValues(t);
          f.setValueAtTime(Math.max(120,body*.59),t);
          for(let beatNo=0;beatNo*beat<d;beatNo++){
            const at=t+beatNo*beat;
            const width=Math.min(beat,off-at);
            const accent=(dark?[1,.59,.83,1.25]:kind==='tide'?[1,.53,1.18,.71]:[1,.78,1.24,.96])[beatNo%4];
            f.exponentialRampToValueAtTime(Math.max(230,cutoff*accent),at+width*(dark?.33:.57));
            f.exponentialRampToValueAtTime(Math.max(155,body*.64),at+width);
          }
          if(e.slide){
            src.detune.setValueAtTime(-100*e.slide,t);
            src.detune.linearRampToValueAtTime(0,t+.09);
          }
        }
        path(source,lp,amp);
      }
      if(track==='reverse'){
        attack=d*.94;hold=.9;release=.083;
        src.detune.setValueAtTime(-151,t);src.detune.exponentialRampToValueAtTime(-2,off);
      }else if(kind==='backspin')attack=d*.94;
      else attack=Math.min(attack*(.76+.42*random()),d*.43);
      if(solo || chop || pluck)release*=.83+random()*.37;
      const swell=(vowel||solo)&&d>.29?(solo?1.08+.26*stress+.055*random():1.13+.23*random()):1;
      // Pass the realized parameters to the mechanical stage, including
      // the per-strike variation and the actual end of the swell.
      envelope={attack,hold,decay:decay*.47,release:release*1.6,swell};
      s.setValueAtTime(0,t);
      s.linearRampToValueAtTime(1,t+attack);
      s.setTargetAtTime(hold,t+attack,decay*.47);
      if(chop){
        s.setValueAtTime(.73,t+d*.33);
        s.linearRampToValueAtTime(.85,t+d*.65);
        s.linearRampToValueAtTime(.47,off);
      }else if(swell>1){
        const x=d*.38;
        s.setValueAtTime(hold+(1-hold)*Math.exp(-(x-attack)/(decay*.47)),t+x);
        envelope.peak=d*(solo?(e.ending?.49:.58)+stress*.09+random()*.04:.61+random()*.19);
        s.linearRampToValueAtTime(hold*swell,t+envelope.peak);
        s.linearRampToValueAtTime(hold*(e.ending?.52:.85),off);
      }else s.setValueAtTime(hold+(1-hold)*Math.exp(-(d-attack)/(decay*.47)),off);
      s.exponentialRampToValueAtTime(.0003,off+release*1.6);
      end=off+release*1.6;
    }
    const output=gain(c,db(level)*trim*e.dyn);
    if(track==='pulse'||profile?.rhythm){
      // Rhythmic gates use one oscillator bank per pitch for the full
      // bar. The filter and the phase keep moving across the rests.
      const step=15/e.bpm, rhythm=e.gate??profile.rhythm;
      const g=output.gain,base=g.value;
      g.setValueAtTime(0,t);
      for(let j=0;j*step<e.dur-.012;j++){
        const x=t+j*step,accent=rhythm[j%rhythm.length];
        g.linearRampToValueAtTime(accent*base,x+.009);
        g.setTargetAtTime(accent*base*.4,x+step*.23,step*.25);
        g.setValueAtTime(accent*base*.43,x+step*.92);
      }
    }
    if(e.pan){
      const p=c.createStereoPanner();p.pan.value=e.pan;
      path(amp,p,output);
    }else amp.connect(output);
    output.connect(target);
    // Listen in parallel to the dry signal. This branch has no connection
    // to the speakers or effects, and is absent during offline rendering.
    if(this.onNote&&(track==='lead'||track==='kick'||track==='bass')){
      if(!part.meter){
        const meter=part.meter=c.createAnalyser();
        meter.fftSize=1024;meter.smoothingTimeConstant=.72;
        meter.minDecibels=-78;meter.maxDecibels=-21;
        part.bins=new Uint8Array(meter.frequencyBinCount);
      }
      output.connect(part.meter);
    }
    if(track==='lead'||track==='chop')path(output,gain(c,.58),this.chorus);
    else if(track==='pluck'||track==='pad')path(output,gain(c,profile?.width??.38),this.chorus);
    // Let the effects lift out of the gaps between phrases. The
    // front of each syllable stays close and dry.
    const phrase=track==='lead'||track==='chop';
    const trail=phrase?(e.ending?1.55:connected?.67:1.03):1;
    if(verb)path(output,gain(c,(profile?.space??verb)*Math.sqrt(trail)),this.space);
    if(echo)path(output,gain(c,(profile?.echo??echo)*trail),this.echo);
    src.start(t,offset);src.stop(end+.001);
    this.onNote?.(track,e.pitch,t,e.dur,e.dyn,{
      patch:e.patch, rhythm:e.gate??profile?.rhythm, step:15/e.bpm, tune:e.tune,
      form:e.form, glide:e.glide, timbre:e.timbre, primary:e.primary,
      sound:voiceName(e)??track, envelope, ending:e.ending, bright:e.bright, arch:e.arch, slide:e.slide
    });
  }
}
