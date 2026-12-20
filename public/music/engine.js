import { SampleLibrary, velocityPosition } from './library.js';
// Threshold engine: expressive sampler + hybrid synth layers + generated halls + mastering, all Web Audio.
// Port of the offline Python renderer used to make "Threshold".

const db = (x) => Math.pow(10, x / 20);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------------------------------------------------------------------------
// mix layout: one entry per performer track (gain dB, pan, sends, sampler behaviour)
// ---------------------------------------------------------------------------
export const TRACKS = {
  piano:        { inst: 'piano', gain: -4, pan: -0.05, send: 0.32, depth: 9000, release: 0.45, dyn: 12 },
  piano_low:    { inst: 'piano', gain: -7, pan: -0.1, send: 0.38, release: 0.9, dyn: 12 },
  vln_solo:     { inst: 'vln_solo', gain: 1.6, pan: -0.19, send: 0.57, depth: 8050, release: 0.46, dyn: 23, legato: true },
  vc_solo:      { inst: 'vc_solo', gain: -.15, pan: 0.17, send: 0.5, depth: 7700, release: 0.46, dyn: 23, legato: true },
  vln_theme:    { inst: 'vln_sus', gain: 1.2, pan: -0.32, send: 0.34, depth: 8500, release: 0.7, dyn: 24, legato: true },
  vln_pad:      { inst: 'vln_sus', gain: -4.6, pan: -0.3, send: 0.42, release: 0.9, dyn: 26 },
  vln_high:     { inst: 'vln_sus', gain: -5, pan: -0.15, send: 0.55, long: 0.6, release: 1.4, dyn: 26 },
  vln_trem:     { inst: 'vln_trem', gain: -7, pan: -0.35, send: 0.5, release: 0.8, dyn: 22 },
  vln_spic:     { inst: 'vln_spic', gain: 2.9, pan: -0.5, send: 0.33, depth: 7000, release: 0.12, dyn: 18 },
  vla_pad:      { inst: 'vla_sus', gain: -4.2, pan: 0.15, send: 0.42, release: 0.9, dyn: 26 },
  vla_spic:     { inst: 'vla_spic', gain: 2.9, pan: 0.2, send: 0.33, depth: 7000, release: 0.12, dyn: 18 },
  vc_pad:       { inst: 'vc_sus', gain: -1.2, pan: 0.35, send: 0.4, release: 1.0, dyn: 26 },
  vc_theme:     { inst: 'vc_sus', gain: .1, pan: 0.24, send: 0.38, release: 0.7, dyn: 24, legato: true },
  vc_spic:      { inst: 'vc_spic', gain: 1.8, pan: 0.45, send: 0.3, release: 0.15, dyn: 18 },
  basses:       { inst: 'cb_sus', gain: -1.6, pan: 0.21, send: 0.3, release: 1.0, dyn: 24 },
  basses_spic:  { inst: 'cb_spic', gain: 1.4, pan: 0.3, send: 0.28, release: 0.2, dyn: 18 },
  horns:        { inst: 'hn_sus', gain: -0.5, pan: -0.25, send: 0.47, depth: 6000, release: 0.8, dyn: 26, legato: true },
  horns_chords: { inst: 'hn_sus', gain: -3.8, pan: -0.2, send: 0.6, depth: 6000, release: 0.9, dyn: 26 },
  trumpets:     { inst: 'tpt_sus', gain: -0.5, pan: -0.19, send: 0.55, depth: 8000, release: 0.7, dyn: 26, legato: true },
  trombones:    { inst: 'tbn_sus', gain: -3.5, pan: 0.35, send: 0.55, depth: 6000, release: 0.8, dyn: 26 },
  tuba:         { inst: 'tba_sus', gain: -1.5, pan: 0.09, send: 0.45, depth: 6000, release: 0.8, dyn: 26 },
  organ:        { inst: 'org_loud_man', gain: -8.5, pan: 0, send: 0.45, release: 1.2, dyn: 20 },
  organ_soft:   { inst: 'org_q_man', gain: -6, pan: 0, send: 0.5, release: 1.2, dyn: 18 },
  organ_arp:    { inst: 'org_loud_man', gain: -8, pan: 0.05, send: 0.45, depth: 6000, release: 0.25, dyn: 16 },
  organ_pedal:  { inst: 'org_loud_ped', gain: -2.4, pan: 0, send: 0.4, release: 1.5, dyn: 18, lp: 1800 },   // the pedal samples carry a 4 kHz whistle
  clarinets:    { inst: 'cl_sus', gain: 0.4, pan: -0.1, send: 0.42, depth: 7000, release: 0.18, dyn: 20, legato: true },
  flutes:       { inst: 'fl_sus', gain: -3.25, pan: -0.2, send: 0.45, depth: 7000, release: 0.18, dyn: 20, legato: true },
  bassoons:     { inst: 'bsn_sus', gain: 0.65, pan: 0.15, send: 0.42, release: 0.6, dyn: 22, legato: true },
  horns_stac:   { inst: 'hn_stac', gain: -4.2, pan: -0.3, send: 0.6, depth: 6000, release: 0.35, dyn: 20 },
  tbn_stac:     { inst: 'tbn_stac', gain: -6.2, pan: 0.35, send: 0.55, depth: 6000, release: 0.35, dyn: 20 },
  tpt_stac:     { inst: 'tpt_stac', gain: -4, pan: 0.15, send: 0.55, depth: 8000, release: 0.3, dyn: 20 },
  harp:         { inst: 'harp', gain: 6.6, pan: -0.44, send: 0.45, depth: 7000, release: 1.0, dyn: 10 },
  timpani:      { inst: 'timp_hit', gain: 8.2, pan: 0.1, send: 0.5, release: 2.0, dyn: 18 },
  timp_roll:    { inst: 'timp_roll', gain: -6.5, pan: 0.1, send: 0.5, release: 0.6, dyn: 24 },
  piano_mel:    { inst: 'piano', gain: 3.2, pan: 0.05, send: 0.36, depth: 9000, release: 0.6, dyn: 12 },
  oboe:         { inst: 'ob_vib', gain: -3.35, pan: 0.12, send: 0.4, depth: 6750, release: 0.5, dyn: 22, legato: true },
  marimba:      { inst: 'marimba', gain: 6.7, pan: 0.25, send: 0.4, release: 0.6, dyn: 14 },
  glock:        { inst: 'glock', gain: 3.3, pan: -0.25, send: 0.5, depth: 9000, release: 1.2, dyn: 12 },
  vln_pizz:     { inst: 'vln_pizz', gain: 3.4, pan: -0.4, send: 0.4, release: 0.3, dyn: 16 },
  vc_pizz:      { inst: 'vc_pizz', gain: 2.5, pan: 0.35, send: 0.29, release: 0.4, dyn: 16 },
};
// synth / sound-design buses
const SYN = {
  sub:     { gain: -8, send: 0, long: 0, hp: 25, lp: 160 },
  boom:    { gain: -12, send: 0.25, long: 0.4, lp: 1200 },
  riser:   { gain: -12, send: 0.2, long: 0.6, hp: 200 },
  pad:     { gain: -11, send: 0.3, long: 0.5, hp: 90, lp: 4500 },
  shimmer: { gain: -4, send: 0.2, long: 0.9, hp: 300, nogate: true },
  perc:    { gain: -6, send: 0.5, long: 0.3 },
};

// per-sample trims for the percussion one-shots (the tenor drums are recorded far quieter than the bass drum)
const PERC_GAIN = { drum_f: 2.2, drum_p: 2, drum_hi: 2 };

// ---------------------------------------------------------------------------
// algorithmic hall impulse response (band-wise exponential decay + early reflections)
// ---------------------------------------------------------------------------
function makeIR(ctx, rt60, predelay, seed, densityLP) {
  const sr = ctx.sampleRate;
  const n = Math.floor(rt60 * 1.15 * sr);       // beyond ~-45 dB the tail is inaudible under music
  const pd = Math.floor(predelay * sr);
  const buf = ctx.createBuffer(2, n + pd, sr);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  // crossover frequencies and decay multipliers (low decays longest, highs fastest)
  const xo = [200, 800, 2500, 6000];
  const mult = [1.35, 1.1, 0.9, 0.65, 0.42];
  const a = xo.map((f) => Math.exp(-2 * Math.PI * f / sr));
  const lpa = Math.exp(-2 * Math.PI * densityLP / sr);
  let energy = 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const st = xo.map(() => [0, 0]);
    let lp1 = 0, lp2 = 0;
    for (let i = 0; i < n; i++) {
      const x = rnd();
      // cascaded 2-pole lowpasses -> band splits
      const lows = [];
      for (let k = 0; k < xo.length; k++) {
        st[k][0] = (1 - a[k]) * x + a[k] * st[k][0];
        st[k][1] = (1 - a[k]) * st[k][0] + a[k] * st[k][1];
        lows.push(st[k][1]);
      }
      const t = i / sr;
      let y = lows[0] * Math.exp(-6.91 * t / (rt60 * mult[0]));
      for (let k = 1; k < xo.length; k++) y += (lows[k] - lows[k - 1]) * Math.exp(-6.91 * t / (rt60 * mult[k]));
      y += (x - lows[xo.length - 1]) * Math.exp(-6.91 * t / (rt60 * mult[4]));
      y *= 1 - Math.exp(-t / 0.035);
      lp1 = (1 - lpa) * y + lpa * lp1; lp2 = (1 - lpa) * lp1 + lpa * lp2;
      d[pd + i] = lp2;
    }
    for (let k = 0; k < 18; k++) {           // early reflections
      const dd = 0.004 + (rnd() * 0.5 + 0.5) * 0.086;
      const i = pd + Math.floor(dd * sr);
      d[i] += (0.3 + 0.7 * (rnd() * 0.5 + 0.5)) * (1 - dd * 6) * (rnd() > 0 ? 1 : -1) * 0.25;
    }
    for (let i = 0; i < d.length; i++) energy += d[i] * d[i];
  }
  const g = 1 / Math.sqrt(energy / 2);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] *= g;
  }
  return buf;
}

// ---------------------------------------------------------------------------
// Compressor lookahead and oversampling add latency between the
// sampler and the device. Measure the browser's own path once per rate.
const clockDelays=new Map();
async function measureDelay(rate){
  const ctx=new OfflineAudioContext(2,Math.ceil(.08*rate),rate);
  const engine=new Engine(ctx);
  engine._master();
  const click=ctx.createBufferSource();
  click.buffer=ctx.createBuffer(1,1,rate);
  click.buffer.getChannelData(0)[0]=.5;
  click.connect(engine.masterIn);
  click.start(0);
  const wave=(await ctx.startRendering()).getChannelData(0);
  let peak=0;
  for(let i=1;i<wave.length;i++)if(Math.abs(wave[i])>Math.abs(wave[peak]))peak=i;
  return peak/rate;
}

export class Engine {
  constructor(ctx, { seed = 1 } = {}) {
    this.ctx = ctx;
    let s = seed >>> 0 || 1;
    this.rng = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    this.buffers = {};
    this.inst = {};
    this.perc = {};
    this.rr = {};
    this.voices = 0;
    this.gates = [];
    this._pushes = 0;
    this.onNote = null;     // visualiser hook
  }

  // ---------------- loading ----------------
  async open(base, shared) {
    this.library = shared || this.library || new SampleLibrary(this.ctx,base,TRACKS);
    const rate=this.ctx.sampleRate;
    if(!this.ctx.startRendering && !clockDelays.has(rate)){
      clockDelays.set(rate,measureDelay(rate).catch(()=>.012));
    }
    await this.library.init();
    if(!this.ctx.startRendering)this.outputDelay=await clockDelays.get(rate);
    this.meta=this.library.meta;
    this.inst=this.meta.instruments;
    this.perc=this.meta.perc;
    this.buffers=this.library.buffers;
  }
  // Full-bank loading for isolated tests and explicit offline renders.
  async load(base, onProgress, only=null) {
    await this.open(base);
    const wanted=new Set();
    for (const [k,i] of Object.entries(this.inst)) if (!only || only.includes(k)) {
      for(const r of i.regions) wanted.add(r);
    }
    if(!only || only.includes('perc')) for(const r of Object.values(this.perc)) wanted.add(r);
    await this.library.load(wanted,onProgress);
  }

  // ---------------- graph ----------------
  _master() {
    const c = this.ctx;
    // A low shelf for the soundboard, a shallow low-mid cut and a little air.
    const eq = [
      ['highpass', 24, 0.7, 0], ['lowshelf', 105, 0, 1.25], ['peaking', 80, .9, 1], ['peaking', 172, .7, .5],
      ['peaking', 330, .8, -1], ['peaking', 1750, .9, .9], ['highshelf', 5000, 0, 1.75],
    ].map(([type, f, q, g]) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; b.gain.value = g; return b; });
    this.masterIn = c.createGain();
    this.masterIn.channelCount = 2; this.masterIn.channelCountMode = 'explicit';
    let node = this.masterIn;
    for (const b of eq) { node.connect(b); node = b; }
    // The samples already contain a stereo room. Keep the low desks
    // in the centre and allow the high strings to spread naturally.
    // glue + parallel compression + limiter.
    // Web Audio compressors add automatic makeup gain ((1/fullRangeGain)^0.6 per spec); cancel it so they only compress.
    const comp = (thr, ratio, knee, att, rel) => {
      const k = c.createDynamicsCompressor();
      k.threshold.value = thr; k.ratio.value = ratio; k.knee.value = knee; k.attack.value = att; k.release.value = rel;
      const fullRangeDb = thr + (0 - thr) / ratio;        // curve output for a 0 dBFS input
      const undo = c.createGain(); undo.gain.value = db(0.6 * fullRangeDb);
      k.connect(undo);
      return [k, undo];
    };
    this.trim = c.createGain(); this.trim.gain.value = db(-6);
    node.connect(this.trim);
    const [glue, glueOut] = comp(-20, 1.8, 6, 0.04, 0.3);
    this.trim.connect(glue);
    const [par, parOut] = comp(-32, 5, 3, 0.008, 0.18);
    const parG = c.createGain(); parG.gain.value = db(-7);
    const sum = c.createGain();
    // Both paths traverse one compressor so their lookahead delays match.
    glueOut.connect(sum); this.trim.connect(par); parOut.connect(parG); parG.connect(sum);
    const [lim, limOut] = comp(-3, 20, 0, 0.002, 0.12);
    this.makeup = c.createGain(); this.makeup.gain.value = db(6.2);
    sum.connect(lim); limOut.connect(this.makeup);
    // final safety: transparent below -3 dBFS, soft-saturates anything above (never clips). Handles +-2 input.
    const clip = c.createWaveShaper(); const N = 8192, cv = new Float32Array(N);
    const th = db(-3.6), ceil = .889;
    for (let i = 0; i < N; i++) {
      const s = ((i / (N - 1)) * 2 - 1) * 2, as = Math.abs(s);
      cv[i] = 0.5 * (as <= th ? s : Math.sign(s) * (th + (ceil - th) * Math.tanh((as - th) / (ceil - th))));
    }
    clip.curve = cv; clip.oversample = '2x';
    const pre = c.createGain(); pre.gain.value = 0.5;
    const post = c.createGain(); post.gain.value = 2;
    this.volume = c.createGain();
    this.makeup.connect(pre); pre.connect(clip); clip.connect(post); post.connect(this.volume);
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 4096; this.analyser.smoothingTimeConstant = 0.8;
    this.volume.connect(this.analyser);
    this.volume.connect(c.destination);
  }

  build() {
    const c=this.ctx;
    this._master();
    // reverbs
    const rev = (rt, pd, seed, dlp, hp, ret, hs) => {
      const inp = c.createGain();
      const conv = c.createConvolver(); conv.normalize = false; conv.buffer = makeIR(c, rt, pd, seed, dlp);
      const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
      const g = c.createGain(); g.gain.value = ret;
      inp.connect(conv); conv.connect(h);
      let last = h;
      if (hs) { const s = c.createBiquadFilter(); s.type = 'highshelf'; s.frequency.value = 5000; s.gain.value = -3; h.connect(s); last = s; }
      last.connect(g); g.connect(this.masterIn);
      return inp;
    };
    this.hall = rev(2.9, .025, 1, 8900, 145, .65, true);
    this.longv = rev(5.1, .048, 2, 7200, 190, .43, true);
    this.room = rev(.78, .009, 3, 10000, 125, .36, false);
    // tracks
    this.tracks = {};
    for (const [name, cfg] of Object.entries(TRACKS)) this.tracks[name] = this._track(name, cfg);
    for (const [name, cfg] of Object.entries(SYN)) this.tracks['~' + name] = this._track('~' + name, { ...cfg, pan: 0, syn: true });
    let noiseSeed=53817;
    this.noise = c.createBuffer(2, c.sampleRate * 4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = this.noise.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = ((noiseSeed = Math.imul(16807,noiseSeed)>>>0) / 2147483648) - 1; }
    // sub waveform: fundamental + harmonics that carry it on small speakers
    this.subWave = c.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, 0.35, 0.14]));
    this.shaper = (k) => { const ws = c.createWaveShaper(); const n = 1024; const cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; cv[i] = Math.tanh(k * x) / Math.tanh(k); } ws.curve = cv; return ws; };
  }

  _track(name, cfg) {
    const c = this.ctx;
    const input = c.createGain(); input.gain.value = db(cfg.gain || 0);
    // fixed stereo: if the channel count changed when a stereo source ends, Chrome would reset filter state (a click)
    input.channelCount = 2; input.channelCountMode = 'explicit'; input.channelInterpretation = 'speakers';
    let node = input;
    const chain = [];
    if (cfg.depth) chain.push(['lowpass', cfg.depth]);
    if (cfg.lp) chain.push(['lowpass', cfg.lp]);
    chain.push(['highpass', cfg.hp || 35]);
    for (const [t, f] of chain) { const b = c.createBiquadFilter(); b.type = t; b.frequency.value = f; node.connect(b); node = b; }
    const pan = c.createStereoPanner(); pan.pan.value = cfg.pan || 0;
    node.connect(pan);
    pan.connect(this.masterIn);
    const sends = [[this.hall, cfg.send ?? 0.35], [this.longv, cfg.long ?? 0.1], [this.room, cfg.syn ? 0 : (cfg.room ?? 0.35)]];
    for (const [bus, amt] of sends) if (amt > 0) { const g = c.createGain(); g.gain.value = amt; pan.connect(g); g.connect(bus); }
    return { input, cfg, name };
  }

  // Dampen the last plucked notes and percussion into the rest.
  // Hall tails continue, and new attacks use a fresh voice bus.
  gateOff(t0, t1) {
    this.gates.push([t0, t1]);
    for (const tr of Object.values(this.tracks)) {
      if (tr.cfg.nogate || !tr.kill) continue;
      const release=Math.min(.14,(t1-t0)*.42);
      tr.kill.gain.setValueAtTime(1, Math.max(0,t0-.035));
      tr.kill.gain.linearRampToValueAtTime(.28,t0+release*.4);
      tr.kill.gain.linearRampToValueAtTime(0,t0+release);
      tr.kill = null;                       // later voices get a fresh node
    }
  }
  _gated(t) { return this.gates.some(([a, b]) => t >= a && t < b); }
  // Voices enter their track through a shared 'kill' node that is swapped at every gate. The node is always busy
  // while its voices sound, so its automation is honoured (automating an idle bus is unreliable in Chrome).
  _voice(track) {
    if (++this._pushes % 256 === 0) { const now = this.ctx.currentTime; this.gates = this.gates.filter(([, b]) => b > now - 1); }
    const tr = this.tracks[track];
    if (!tr.kill) { tr.kill = this.ctx.createGain(); tr.kill.connect(tr.input); }
    return tr.kill;
  }

  // ---------------- sampler ----------------
  _pick(instKey, pitch, layerIdx) {
    const close=this.library.candidates(instKey,pitch,layerIdx);
    if (!close.length)return null;
    const key = instKey + ':' + Math.round(pitch) + ':' + layerIdx;
    const i = (this.rr[key] = (this.rr[key] || 0) + 1);
    return close[i % close.length];
  }

  // n: {track, t, dur, pitch, dyn (number | [[relSec, level]...]), legIn, legOut, fadeIn, startOffset}
  note(n) {
    const tr = this.tracks[n.track];
    if (!tr || this._gated(n.t)) return;
    const cfg = tr.cfg;
    const I = this.inst[cfg.inst];
    if (!I) return;
    const c = this.ctx;
    const curve = typeof n.dyn === 'number' ? [[0, n.dyn]] : n.dyn;
    const d0 = curve[0][1];
    const nl = I.layers.length;
    const sustain = I.kind === 'sustain';
    // The composer has already shaped the timing of the ensemble.
    // Move the sample start, never the performed beat or the stage cue.
    const earliest=c.currentTime+.005;
    const at=Math.max(n.t,earliest);
    let so = n.startOffset || 0, fi = n.fadeIn || 0;
    const rel = n.legOut && cfg.legato ? .132 : (n.release ?? cfg.release);
    const leg = cfg.legato && n.legIn;
    if (leg) { so = Math.max(so, .13); fi = Math.max(fi, .083); }
    // layer weights (two adjacent dynamic layers, equal-power)
    // A little of the louder bowed or blown sample goes a long way at
    // piano. Bring that colour in gradually as the pressure increases.
    const posOf = d=>velocityPosition(I,d);
    let lo, hi;
    if (sustain) {
      let mn = Infinity, mx = -Infinity;
      for (const [, v] of curve) { mn = Math.min(mn, posOf(v)); mx = Math.max(mx, posOf(v)); }
      lo = Math.floor(mn); hi = Math.min(Math.ceil(mx), lo + 1);
      // Sustained desks blend adjacent dynamic layers continuously.
      // Skip the faint layer near an endpoint, never at mezzo forte.
      if (mx<.08 || mn>nl-1-.08) lo=hi=Math.round((mn+mx)*.5);
    } else {
      lo = hi = Math.round(posOf(d0 + (this.rng() - 0.5) * 0.08));
    }
    const dur = n.dur + (n.legOut && cfg.legato ? .037 : 0);
    let regLo = this._pick(cfg.inst, n.pitch, I.layers[lo]);
    if(!regLo) {
      const available=I.layers.findIndex(l=>this.library.candidates(cfg.inst,n.pitch,l).length);
      if(available<0)return;
      lo=hi=available;
      regLo=this._pick(cfg.inst,n.pitch,I.layers[lo]);
    }
    // a dynamic layer that does not reach this pitch would stretch its nearest sample: borrow the layer that does
    if (Math.abs(regLo.root - n.pitch) > 4) {
      let bl = lo, bd = Math.abs(regLo.root - n.pitch);
      for (let li = 0; li < nl; li++) { const r = this._pick(cfg.inst, n.pitch, I.layers[li]); if (r && Math.abs(r.root - n.pitch) < bd - 0.5) { bd = Math.abs(r.root - n.pitch); bl = li; } }
      if (bl !== lo) { lo = hi = bl; regLo = this._pick(cfg.inst, n.pitch, I.layers[bl]); }
    }
    // A high horn line may have only one recorded dynamic in range.
    if(hi>lo && !I.regions.some(r=>r.layer===I.layers[hi] && Math.abs(r.root-n.pitch)<=4))hi=lo;
    const regs = [];
    for (let li = lo; li <= hi; li++) regs.push(li === lo ? regLo : this._pick(cfg.inst, n.pitch, I.layers[li]));
    if (hi>lo && !regs[1])hi=lo;
    if (!fi && sustain && d0<.3 && n.dur>=.8)fi=.2;

    // Pianissimo string samples often need a full second to reach their
    // speaking volume. A shared start offset buried them under the loud
    // layer, sometimes for the entire note. Line up each bow separately.
    const bowed=/^(vln|vla|vc|cb)_(sus|solo)$/.test(cfg.inst);
    const offsets=regs.map(reg=>{
      if(!reg || !sustain || !reg.attack)return so;
      const attack=reg.attack;
      const preRoll=n.melody?.115:n.dur<.6?.08:.19;
      if (leg) return Math.max(so,Math.min(1.21,attack+.046));
      return Math.max(so,attack-preRoll);
    });
    if (sustain && offsets.some(x=>x>0))fi=Math.max(fi,bowed?.075:.04);
    if (sustain && !fi && n.melody && !leg && !n.legOut)fi=.03;
    const weight=(d,li)=>lo===hi?1:Math.sqrt(clamp(1-Math.abs(posOf(d)-li),0,1));
    const parts=regs.map((r,k)=>[r,weight(d0,lo+k),r?Math.pow(2,(n.pitch-r.root)/12):1,offsets[k]])
      .filter(([r,w])=>r&&w>0);
    const lead=this._attack(parts,fi||.004,leg?8:sustain?10:12,dur);
    // Some takes have a quiet false start well before the tone speaks.
    // Fade into the body of those notes, keeping the previous pitch clear.
    const preparation=leg ? .042 : bowed ? .067 : .055;
    const t=Math.max(at-(sustain?Math.min(preparation,lead):lead),earliest);
    // Also trim the pre-roll if decoding finished inside it.
    const skipped=Math.max(0,t-(at-lead));
    const dynRange=cfg.dyn||24;
    const solo=n.primary && ['flutes','bassoons'].includes(n.track)?1.7:0;
    // One-shot recordings already have a velocity difference. Interpolate
    // the residual level across that step without layering two transients.
    const step=sustain || nl===1 ? 0 : cfg.inst==='piano'?9.2/(nl-1):cfg.inst==='timp_hit'?8:cfg.inst==='harp'?4:6;
    const velocity=clamp((posOf(d0)-lo)*step,-3.5,3.5);
    // Let the plucked ground carry the opening. Its bowed octave
    // takes over as the full bass section enters.
    const ground=n.ground && n.track==='vc_pizz' ? 6.5-3*clamp((d0-.4)/.32,0,1) : 0;
    const gainOf=d=>db(velocity+solo+ground-dynRange*Math.pow(1-clamp(d,0,1),1.2));
    // Anchor the note end to the performed beat, not the pre-roll.
    const end = at + dur;
    // Let the ramp finish just before the attack window. Otherwise a
    // low note's first cycle can be lost to the fade.
    const fade=skipped>.001 ? Math.max(.004,at-t-.010) : 0;
    fi=Math.min(Math.max(fi-skipped,fade),at-t+dur*.65);
    const kill = this._voice(n.track);
    for (let li = lo; li <= hi; li++) {
      const reg = regs[li - lo];
      if (!reg) continue;
      const buf = this.buffers[reg.f];
      const src = c.createBufferSource();
      src.buffer = buf;
      const rate = Math.pow(2, (n.pitch - reg.root) / 12);
      src.playbackRate.value = rate;
      const off = reg.off || 0;
      if (sustain && reg.loopEnd) {
        src.loop = true; src.loopStart = reg.loopStart + off; src.loopEnd = reg.loopEnd + off;
      }
      const g = c.createGain();
      const gp = g.gain;
      // A source can begin on the sample just before the automation
      // point. A nonzero initial gain would leak one unscaled sample.
      gp.value=0;
      const amp = (d) => gainOf(d) * weight(d,li) * (reg.gain || 1);
      const a0 = amp(d0);
      if (fi > 0) { gp.setValueAtTime(0, t); gp.linearRampToValueAtTime(a0, t + fi); }
      else { gp.setValueAtTime(0, t); gp.linearRampToValueAtTime(a0, t + 0.004); }
      for (const [rt, v] of curve) {
        const tt = at + rt;
        if (rt<=0 || tt <= t+fi || tt >= end-.0001)continue;
        gp.linearRampToValueAtTime(amp(v), tt);
      }
      const last = curve[curve.length - 1][1];
      gp.linearRampToValueAtTime(amp(last),end);
      // A decaying release makes the end of a slur softer than its middle.
      const tail = Math.max(.03,rel);
      gp.linearRampToValueAtTime(amp(last)*.28,end+tail*.45);
      gp.linearRampToValueAtTime(0,end+tail);
      src.connect(g); g.connect(kill);
      src.start(t, off + offsets[li-lo] + skipped*rate);
      src.stop(end + Math.max(0.03, rel) + 0.05);
      this.voices++;
      src.onended = () => { this.voices--; g.disconnect(); };
    }
    this.onNote?.(n.track, n.pitch, at, dur, d0, {curve,primary:n.primary});
  }

  // Measure the actual attack before scheduling. Velocity layers can
  // reinforce or cancel each other, particularly in the low brass.
  // Mix them at their played pitches before measuring stereo energy.
  _attack(parts,fade,thresholdDb,duration=.35) {
    const framesPerMs=24;
    const ms=Math.ceil(Math.min(.35,duration)*1000);
    const length=(ms+1)*framesPerMs;
    const scratch=this.attackBuffer??=new Float32Array(2*351*framesPerMs);
    scratch.fill(0,0,2*length);
    for(const [reg,weight,speed=1,offset=0] of parts){
      const buf=this.buffers[reg.f], left=buf.getChannelData(0);
      const right=buf.numberOfChannels>1?buf.getChannelData(1):left;
      const step=buf.sampleRate*speed/(framesPerMs*1000);
      const level=weight*(reg.gain||1);
      let pos=((reg.off||0)+offset)*buf.sampleRate;
      for(let i=0;i<2*length && pos<left.length-1;i+=2,pos+=step){
        const j=Math.floor(pos), f=pos-j;
        scratch[i]+=level*(left[j]+f*(left[j+1]-left[j]));
        scratch[i+1]+=level*(right[j]+f*(right[j+1]-right[j]));
      }
    }
    // Overlapping 2 ms windows. Ignore a swell after the key releases
    // and interpolate the threshold crossing between adjacent windows.
    const power=new Float32Array(ms+1);
    let peak=0, prev=0;
    for(let k=0;k<=ms;k++){
      let sum=0;
      for(let i=k*2*framesPerMs;i<(k+1)*2*framesPerMs;i++)sum+=scratch[i]*scratch[i];
      power[k]=(prev+sum)*(k<fade*1000?(k/(fade*1000))**2:1);
      peak=Math.max(peak,power[k]);
      prev=sum;
    }
    const target=peak*10**(-thresholdDb/10);
    if(power[0]>=target)return 0;
    for(let i=1;i<=ms;i++)if(power[i]>=target){
      const fraction=(target-power[i-1])/(power[i]-power[i-1]);
      return (i-1+fraction)/1000;
    }
    return 0;
  }

  // ---------------- synth layers ----------------
  sub(t, dur, midi, lev, att, rel) {
    const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12);
    const o = c.createOscillator(); o.setPeriodicWave(this.subWave);
    o.frequency.setValueAtTime(f,t);
    const sh = this.shaper(1.5); const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lev * 0.75, t + Math.max(0.01, att));
    g.gain.setValueAtTime(lev * 0.75, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + rel);
    o.connect(sh); sh.connect(g); g.connect(this._voice('~sub'));
    o.start(t); o.stop(t + dur + rel + 0.05);
  }

  boom(t, level, rootMidi) {
    const c = this.ctx, flo = 440 * Math.pow(2, (rootMidi - 69) / 12), fhi = flo * 2.5;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(fhi, t); o.frequency.setTargetAtTime(flo, t, 0.12);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.005); g.gain.setTargetAtTime(0, t + 0.005, 1.6);
    const nz = c.createBufferSource(); nz.buffer = this.noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 130; bp.Q.value = 0.5;
    const ng = c.createGain(); ng.gain.setValueAtTime(level * 0.8, t); ng.gain.setTargetAtTime(0, t, 0.08); ng.gain.setValueAtTime(0, t + 0.9);
    const sh = this.shaper(2);
    o.connect(g); g.connect(sh); nz.connect(bp); bp.connect(ng); ng.connect(sh);
    sh.connect(this._voice('~boom'));
    o.start(t); o.stop(t + 7); nz.start(t); nz.stop(t + 1.5);
  }

  riser(t, dur, level) {
    const c = this.ctx;
    const nz = c.createBufferSource(); nz.buffer = this.noise; nz.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
    lp.frequency.setValueAtTime(200, t); lp.frequency.exponentialRampToValueAtTime(8000, t + dur);
    const g = c.createGain();
    const N = 64, cv = new Float32Array(N);
    for (let i = 0; i < N; i++) cv[i] = Math.pow(i / (N - 1), 2.5) * level;
    g.gain.setValueAtTime(0, t); g.gain.setValueCurveAtTime(cv, t, dur);
    g.gain.setValueAtTime(level, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
    nz.connect(lp); lp.connect(g); g.connect(this._voice('~riser'));
    nz.start(t); nz.stop(t + dur + 0.05);
  }

  pad(t, dur, midis, lev, att = 0.8, rel = 1.2) {
    const c = this.ctx;
    const voices = 3;
    const L = lev / voices * 1.25;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(L, t + att);
    g.gain.setValueAtTime(L, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + rel);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.707;
    lp.connect(g); g.connect(this._voice('~pad'));
    const pans = [-0.7, 0, 0.7].map((x) => { const p = c.createStereoPanner(); p.pan.value = x; p.connect(lp); return p; });
    for (const m of midis) {
      const f = 440 * Math.pow(2, (m - 69) / 12);
      for (let v = 0; v < voices; v++) {
        const o = c.createOscillator(); o.type = 'sawtooth';
        o.frequency.value = f; o.detune.value = (v - 1) * 13;
        o.connect(pans[v]);
        o.start(t); o.stop(t + dur + rel + 0.05);
      }
    }
  }

  shimmer(t, dur, midi, lev, att, rel) {
    const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12);
    for (const side of [-0.7, 0.7]) {
      const o = c.createOscillator(); o.frequency.value = f * (1 + (this.rng() - 0.5) * 0.002);
      const vib = c.createOscillator(); vib.frequency.value = 3.5 + this.rng() * 1.5;
      const vg = c.createGain(); vg.gain.value = f * 0.0015; vib.connect(vg); vg.connect(o.frequency);
      const lfo = c.createOscillator(); lfo.frequency.value = 0.05 + this.rng() * 0.2;
      const lg = c.createGain(); lg.gain.value = 0.4 * lev;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lev * 0.6, t + att);
      g.gain.setValueAtTime(lev * 0.6, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + rel);
      lfo.connect(lg); lg.connect(g.gain);
      const p = c.createStereoPanner(); p.pan.value = side;
      o.connect(g); g.connect(p); p.connect(this.tracks['~shimmer'].input);
      for (const x of [o, vib, lfo]) { x.start(t); x.stop(t + dur + rel + 0.05); }
    }
  }

  percHit(kind, t, level) {
    if (this.perc[kind + '_2']) { this.rr[kind] = (this.rr[kind] || 0) + 1; if (this.rr[kind] % 2) kind = kind + '_2'; }   // round-robin hits
    const r = this.perc[kind];
    if (!r || !this.buffers[r.f]) return;
    level *= PERC_GAIN[kind.replace(/_2$/, '')] || 1;
    const c = this.ctx;
    let ts = t;
    if (kind === 'cym_roll') ts = t - (r.peak || 0);          // roll lands on its target
    else ts = t - this._attack([[r, 1]], 0, 12);
    const src = c.createBufferSource(); src.buffer = this.buffers[r.f];
    const g = c.createGain(); g.gain.value = level;
    src.connect(g); g.connect(this._voice('~perc'));
    const off = (r.off || 0) + Math.max(0, c.currentTime + 0.01 - ts);
    ts = Math.max(ts, c.currentTime + 0.01);
    src.start(ts, off);
    // A roll starts well before the written downbeat. Publish only the
    // part that was actually scheduled, including any late sample offset.
    const roll=kind==='cym_roll';
    this.onEffect?.(kind.replace(/_2$/, ''),0,roll?ts:Math.max(ts,t),
      roll?Math.max(.01,t-ts):.24,level);
    if (kind === 'cym_roll') { g.gain.setValueAtTime(level, t); g.gain.linearRampToValueAtTime(0, t + 0.15); src.stop(t + 0.2); }
  }

  // dispatch a composer event
  play(ev) {
    if (ev.type !== 'note' && ev.type !== 'gate' && ev.type !== 'shimmer' && this._gated(ev.t)) return;
    if(this.onEffect && ev.type!=='note' && ev.type!=='perc' && ev.type!=='gate'){
      for(const pitch of ev.midis || [ev.midi ?? ev.root ?? 0])
        this.onEffect(ev.type,pitch,ev.t,ev.dur??1.6,ev.lev);
    }
    switch (ev.type) {
      case 'note': return this.note(ev);
      case 'sub': return this.sub(ev.t, ev.dur, ev.midi, ev.lev, ev.att, ev.rel);
      case 'boom': return this.boom(ev.t, ev.lev, ev.root);
      case 'riser': return this.riser(ev.t, ev.dur, ev.lev);
      case 'pad': return this.pad(ev.t, ev.dur, ev.midis, ev.lev);
      case 'shimmer': return this.shimmer(ev.t, ev.dur, ev.midi, ev.lev, ev.att, ev.rel);
      case 'perc': return this.percHit(ev.kind, ev.t, ev.lev);
      case 'gate': return this.gateOff(ev.t0, ev.t1);
    }
  }
}
