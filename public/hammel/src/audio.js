// Quiet outdoor sound: water on the shore, a little wind, night insects, a gull now and then, the hot tub, the fire, footsteps by surface. Recordings: see CREDITS in README.md.
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a);
/** plain gains at the default volume; may be changed while running */
export const TUNE = { sea: .17, wind: .075, crickets: .085, gull: .05, tub: .16, fire: .05, step: .085, deckStep: 1, stoneStep: .85, grassStep: .42 };
const NIGHT = { day: 0, sunrise: .25, sunset: .6, night: 1 }, RANGE = { sea1: [.3, .9, 6, 12], sea3: [.5, 1.05, 7, 14], wind: [.3, 1.2, 4, 10] };
/** metres from one step to the next at a speed in m/s */
const stride = v => v / (1.08 + .27 * v);
/**
 * attachAudio(house, { volume, muted }) → { volume, muted, started, start(), dispose() }
 * Nothing is fetched and nothing plays before the first click, key or touch.
 */
export function attachAudio(house, { base = './assets/audio/', volume = .5, muted = false, onShot = null } = {}) {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext, loud = v => v > 0 ? 3 ** Math.log2(Math.max(v, 1e-4) * 2) : 0, loops = {}, undo = []; let ctx = null, out, ext, info = null, shots = null, sync = 0, dead = false;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, low = (hz, to) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = hz; f.connect(to); return f; }, pan = to => { if (!ctx.createStereoPanner) return gain(1, to); const p = ctx.createStereoPanner(); p.connect(to); return p; };
  const ease = (p, v, tc) => { const w = p._to; if (w !== undefined && Math.abs(v - w) <= Math.abs(w) * .015 + 1e-5) return; p._to = v; p.setTargetAtTime(v, ctx.currentTime, tc); };
  const get = async (f, t) => { try { const r = await fetch(base + f); return r.ok ? await r[t]() : null; } catch { return null; } };
  async function sound(f) { const a = await get(f, 'arrayBuffer'); if (!a || dead) return null; try { return await new Promise((ok, no) => { const p = ctx.decodeAudioData(a, ok, no); p?.catch?.(no); }); } catch { console.warn('sound not readable, left out:', f); return null; } }
  /** a loop with its own level and side; the file repeats its ends, the last 20 ms are blended into the start */
  async function loop(name, hz = 9000) {
    if (loops[name]) return; const l = loops[name] = {}, b = await sound(name + '.m4a'); if (!b || dead) return; const L = info.loops[name], r = b.sampleRate, a = Math.round(.15 * r), e = a + Math.round(L * r), n = Math.round(.02 * r);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 1; i <= n; i++) d[e - n + i - 1] += (d[a - n + i - 1] - d[e - n + i - 1]) * i / n; for (let i = 0; i < 8 && e + i < d.length; i++) d[e + i] = d[a + i]; }
    l.p = pan(ext); l.f = low(hz, l.p); l.g = gain(0, l.f); const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + L; s.connect(l.g); s.start(0, .15 + Math.random() * L); l.s = s;
  }
  /** crackling fire, made from short bursts of noise */
  function fire() { const l = loops.fire = {}, r = ctx.sampleRate, b = ctx.createBuffer(1, r * 7, r), d = b.getChannelData(0); let y = 0; for (let i = 0; i < d.length; i++) { y += ((Math.random() * 2 - 1) - y) * .05; d[i] = y * .5; } for (let k = 0; k < 60; k++) { const at = Math.random() * (d.length - r * .03) | 0, a = rnd(.05, .6) ** 2, t = rnd(.0008, .005) * r; for (let i = 0; i < t * 6; i++) d[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / t); } for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i] * k + d[d.length - 2000 + i] * (1 - k); } l.p = pan(ext); l.g = gain(0, low(5200, l.p)); const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = 7 - 2000 / r; s.connect(l.g); s.start(); l.s = s; }
  async function load() { info = await get('sounds.json', 'json'); if (!info || dead) { if (!dead) console.warn('sound files missing: no sound'); info = null; return; } const b = await sound('shots.m4a'); if (b) { const d = b.getChannelData(0); let k = 0; while (k < b.sampleRate / 2 && Math.abs(d[k]) < .3) k++; sync = k < b.sampleRate / 2 ? k / b.sampleRate - info.sync : 0; shots = b; } fire(); await loop('sea3', 5200); await loop('wind', 5000); await loop('sea1', 4200); if (tub) await loop('tub'); }
  const last = {}; function shot(set, g, side = 0, rate = 1, hz = 9000) {
    if (!shots || muted || ctx.state !== 'running') return; const S = info.shots[set]; let i; do i = Math.random() * S.length | 0; while (S.length > 1 && i === last[set]); last[set] = i; const s = ctx.createBufferSource(), p = pan(out), f = low(hz, p), v = gain(g, f); if (p.pan) p.pan.value = clamp(side, -1, 1); s.buffer = shots; s.playbackRate.value = rate; s.connect(v); s.onended = () => { s.disconnect(); v.disconnect(); f.disconnect(); p.disconnect(); }; s.start(0, Math.max(0, S[i][0] + sync), S[i][1] + .02); onShot?.(set, g);
  }
  const mid = o => o && { x: (o.box.min.x + o.box.max.x) / 2, y: o.box.max.y, z: (o.box.min.z + o.box.max.z) / 2 }, tub = mid(house.find({ name: /tub/i }).sort((a, b) => b.box.min.distanceTo(b.box.max) - a.box.min.distanceTo(a.box.max))[0]);
  // footsteps: by distance walked, never by time
  let lx = 0, lz = 0, sp = 0, phase = .5, air = 0, top = -1e9, hush = 1, foot = 1;
  function step(g, rate = 1) { const p = house.player, k = house.surface(p.pos.x, p.pos.y, p.pos.z), c = p.crouching; foot = -foot; const [set, vol, hz] = { deck: ['deck', TUNE.deckStep, 5500], stone: ['stone', TUNE.stoneStep, 5500], gravel: ['sand', .8, 7000], grass: ['sand', TUNE.grassStep, 2300] }[k]; shot(set, TUNE.step * vol * g * (c ? .4 : 1) * rnd(.82, 1.12), foot * rnd(.05, .15), rate * rnd(.94, 1.06), c ? 1500 : hz); }
  function walk(dt) {
    const P = house.player, p = P.pos, d = Math.hypot(p.x - lx, p.z - lz); lx = p.x; lz = p.z; hush -= dt; if (house.mode !== 'walk' || house.onRails || d > 9 * dt + .2) { hush = .4; phase = .5; air = 0; top = -1e9; return; }
    sp += (d / dt - sp) * (1 - Math.exp(-dt / .07)); if (!P.grounded) { air += dt; top = Math.max(top, p.y); } else { const fall = top - p.y; if (air > .2 && fall > .1 && hush < 0) { step(clamp(.8 + fall * .45, .8, 1.6), .9); phase = .25; } air = 0; top = -1e9; } if (sp < .4) { phase = .55; return; } if (air > .14 || hush > 0) return; phase += sp * dt / stride(sp); if (phase >= 1) { phase = Math.min(phase - 1, .5); step(sp < 4.6 ? .6 + .4 * sp / 4.6 : 1 + .5 * clamp((sp - 4.6) / 2.6)); }
  }
  const swell = { sea1: .6, sea3: .8, wind: .8 }, turn = { sea1: 0, sea3: 0, wind: 0 }; let gull = rnd(20, 50), t = 0;
  function ambience(dt) {
    const c = house.camera.position, yaw = house.camera.rotation.y, cos = Math.cos(yaw), sin = Math.sin(yaw), orbit = house.mode === 'orbit', X = orbit ? 0 : c.x, d = Math.max(2, house.shoreAt(c.z) - X), night = NIGHT[house.time] ?? 0, q = orbit ? .6 : 1; for (const n in RANGE) if ((turn[n] -= dt) < 0) { const [a, b, s, l] = RANGE[n]; swell[n] = rnd(a, b); turn[n] = rnd(s, l); }
    const set = (n, v, side, tc = 1.5) => { const l = loops[n]; if (!l?.g) return; ease(l.g.gain, v * q, tc); if (l.p.pan) ease(l.p.pan, clamp(side, -1, 1), .12); }, near = 14 / (14 + d); set('sea3', TUNE.sea * swell.sea3 * (.35 + near), .5 * cos); set('sea1', TUNE.sea * swell.sea1 * 1.3 * near, .4 * cos); set('wind', TUNE.wind * swell.wind * (c.y > 4 ? 1.25 : 1), 0);
    if (night > 0) { loop('crickets'); set('crickets', TUNE.crickets * night, -.35 * cos); } else set('crickets', 0, 0); const spot = (n, s, g, far) => { const dx = s.x - c.x, dz = s.z - c.z, l = Math.hypot(dx, dz, s.y - c.y); set(n, l > far ? 0 : g * 1.5 / (1.5 + l) * (1 - (l / far) ** 2), l < .3 ? 0 : (dx * cos - dz * sin) / l * .7, .25); };
    if (tub) spot('tub', tub, TUNE.tub, 12); const f = house.flames.filter(f => f.on).map(f => ({ x: f.pos[0], y: f.pos[1], z: f.pos[2] })).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; if (f) spot('fire', f, TUNE.fire * 3, 10); else set('fire', 0, 0, .3);
    if ((gull -= dt) < 0) { gull = rnd(35, 110); if (night < .5) shot('gull', TUNE.gull * rnd(.3, .9) * q, rnd(-.8, .8), rnd(.95, 1.04), rnd(2200, 4000)); }
  }
  undo.push(house.onUpdate(dt => { if (!info || !(dt > 0) || ctx.state !== 'running') return; walk(dt); if ((t += dt) > .08) { ambience(t); t = 0; } }));
  const GO = ['pointerdown', 'keydown', 'touchend'], arm = v => { for (const n of GO) globalThis[v ? 'addEventListener' : 'removeEventListener'](n, start, { capture: true, passive: true }); };
  function wake() { if (!ctx || dead) return; if (muted || document.hidden) { ctx.suspend().catch(() => {}); return; } ctx.resume().then(() => { if (ctx.state === 'running') arm(false); }, () => {}); }
  function start() { if (dead || muted || !AC) return; if (!ctx) { ctx = new AC(); out = gain(0, ctx.destination); ext = gain(1, out); ease(out.gain, loud(volume), .4); load(); } wake(); }
  arm(true); document.addEventListener('visibilitychange', wake); undo.push(() => document.removeEventListener('visibilitychange', wake), () => arm(false));
  return { get volume() { return volume; }, set volume(v) { volume = clamp(v); if (ctx) ease(out.gain, muted ? 0 : loud(volume), .08); }, get muted() { return muted; }, set muted(v) { muted = !!v; if (!muted) start(); if (ctx) { ease(out.gain, muted ? 0 : loud(volume), .08); setTimeout(wake, muted ? 400 : 0); } }, get started() { return !!ctx && ctx.state === 'running'; }, start, dispose() { dead = true; undo.forEach(f => f()); ctx?.close(); } };
}
