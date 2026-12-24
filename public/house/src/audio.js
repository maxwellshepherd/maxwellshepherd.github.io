// Sound for the house: sea, wind, night insects, room tone, footsteps, doors, elevator. Needs nothing but the house object; see README.md for the mix and the sources of the recordings.
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);

/** Levels are plain gains at the default volume. The loops are all recorded at -26 LUFS. */
export const TUNE = {
  sea: .40, wind: .13, crickets: .11, gull: .10, car: .13, air: .062, fridge: .12, lift: .16, pool: .13, tub: .22, step: .115, door: .10, slide: .085, ding: .05,
  /** x of the breaking waves, x of the road (metres) */ shore: 113, road: -26,
  /** outdoor sounds as heard inside with everything shut: low-pass in Hz and gain, without and with windows in the room */ shutHz: 340, shutGain: .30, windowHz: 480, windowGain: .42,
  /** seconds to ease between inside and outside (time constant) */ ease: .38,
  /** loudness of each floor */ surface: { hard: 1, carpet: .75, tile: .7, deck: 1.05, stone: .9, sand: .8 },
};
const SURFACE = [null, 'hard', 'carpet', 'tile', 'deck', 'stone', 'sand'], NIGHT = { day: 0, sunrise: .7, sunset: .3, night: 1 }, GULLS = { day: 1, sunrise: 1, sunset: 1 };
/** metres from one step to the next at a speed in m/s: comes to 1.6 steps a second crouched, 2.3 walking, 3 running */
export const stride = v => v / (1.08 + .27 * v);

/**
 * attachAudio(house) → { volume, muted, started, start(), dispose() }
 * Sound starts by itself with the first click, key or touch. Files are fetched after that, in the background.
 * context and onShot are for tests: an OfflineAudioContext to play into, and a callback for every single sound played.
 */
export function attachAudio(house, { base = './assets/audio/', volume = .5, muted = false, context = null, onShot = null } = {}) {
  const T = TUNE, AC = globalThis.AudioContext || globalThis.webkitAudioContext, Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext, doc = globalThis.document, offline = !!context;
  let ctx = null, G = null, info = null, grid = null, shots = null, sync = 0, dead = false, loading = null, napT = 0;
  const loops = {}, off = [], loudness = v => 3 ** (Math.log2(Math.max(v, 1e-4) * 2)) * (v > 0);      // .5 → 1, 1 → 3, 0 → silence

  // ------------------------------------------------------------------ graph
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, low = (hz, to) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = hz; f.connect(to); return f; };
  const panner = to => { if (!ctx.createStereoPanner) return gain(1, to); const p = ctx.createStereoPanner(); p.connect(to); return p; };
  /** ease a parameter; calls that would change nothing audible are dropped */
  const ease = (p, v, tc) => { const w = p._to; if (w !== undefined && Math.abs(v - w) <= Math.abs(w) * .015 + 1e-5) return; p._to = v; p.setTargetAtTime(v, ctx.currentTime, tc); }, pan = (n, v, tc) => { if (n.pan) { const w = n._pan ?? 0; if (Math.abs(v - w) < .02) return; n._pan = v; n.pan.setTargetAtTime(v, ctx.currentTime, tc); } };
  function build() {
    const out = gain(0, ctx.destination), wide = gain(1, out), ext = low(18000, wide), seaPan = panner(ext), sea = gain(0, seaPan), seaLow = low(4000, sea);
    G = { out, wide, ext, seaPan, sea, seaLow, voices: [], next: 0 }; ease(out.gain, muted ? 0 : loudness(volume), .25);
    for (let i = 0; i < 12; i++) { const p = panner(out), po = panner(ext), g = gain(0, p), f = low(12000, g); g.connect(po); G.voices.push({ f, g, p, po, inside: true, end: 0 }); g.disconnect(po); }
  }
  /** a looped sound with its own gain; asked for by name when it is first needed */
  const LOOP = { sea1: () => G.seaLow, sea2: () => G.seaLow, sea3: () => G.seaLow, wind: () => G.ext, crickets: () => panner(G.ext), pool: () => panner(G.ext), tub: () => panner(G.ext), air: () => G.out, fridge: () => panner(G.out), lift: () => panner(G.out) };
  function loop(name) {
    let l = loops[name]; if (l) return l; l = loops[name] = { g: null, p: null, src: null }; if (!info?.loops[name]) return l;
    l.job = fetchSound(name + '.m4a', 24000).then(b => { if (dead || !b) return; const L = info.loops[name], s = ctx.createBufferSource(); knit(b, L); s.buffer = b; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + L; l.p = LOOP[name](); l.g = gain(0, l.p); s.connect(l.g); s.start(0, .15 + Math.random() * L); l.src = s; }); return l;
  }
  /** the file repeats the loop's ends; blending the last 20 ms into the lead-in makes the loop point exact, whatever the codec did */
  function knit(b, L) { const r = b.sampleRate, a = Math.round(.15 * r), e = a + Math.round(L * r), n = Math.round(.02 * r); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 1; i <= n; i++) d[e - n + i - 1] += (d[a - n + i - 1] - d[e - n + i - 1]) * i / n; for (let i = 0; i < 8; i++) d[e + i] = d[a + i]; } }      // Chrome also reads a sample past the loop end when it interpolates
  const level = (l, v, tc) => { if (l.g) ease(l.g.gain, v, tc); };

  // ------------------------------------------------------------------ files
  const get = async (f, t) => { try { const r = await fetch(base + f); return r.ok ? await r[t]() : null; } catch { return null; } };
  async function fetchSound(f, rate) { // decoded at a low sample rate: the recordings hold nothing above it, and it keeps the memory small
    const a = await get(f, 'arrayBuffer'); if (!a || dead) { if (!dead) console.warn('sound missing, left out:', f); return null; }
    const decode = c => new Promise((ok, no) => { const p = c.decodeAudioData(a.slice(0), ok, no); p?.catch?.(no); }); try { return await decode(new Off(1, 1, rate)); } catch { try { return await decode(ctx); } catch { console.warn('sound not readable, left out:', f); return null; } }
  }
  async function load() {
    const [i, s] = await Promise.all([get('sounds.json', 'json'), get('surfaces.json', 'json')]); if (dead) return; info = i; if (s) grid = unpack(s); if (!info) { console.warn('sound files missing: no sound'); return; }
    const b = await fetchSound('shots.m4a', 32000); if (b) { const d = b.getChannelData(0); let k = 0; while (k < 16000 && Math.abs(d[k]) < .3) k++; sync = k < 16000 ? k / b.sampleRate - info.sync : 0; shots = b; }      // codecs shift the sound by a few hundredths; the pulse at the start tells how much
    for (const n of ['sea3', 'air', 'sea1', 'wind', 'sea2']) { if (dead) return; await loop(n).job; }
  }
  function unpack(s) { const r = atob(s.rle), g = new Uint8Array(s.nx * s.nz * s.bands); let k = 0; for (let i = 0; i < r.length; i++) { const b = r.charCodeAt(i), n = b & 16 ? (b & 15) << 9 | r.charCodeAt(++i) << 1 | r.charCodeAt(++i) : b & 15; if (b >> 5) g.fill(b >> 5, k, k + n); k += n; } return { ...s, g }; }

  // ------------------------------------------------------------------ single sounds
  const last = {};
  function pick(set) { const n = info.shots[set].length, h = last[set] ||= [-1, -1, -1], keep = Math.min(3, n - 1); let i; do i = Math.random() * n | 0; while (h.indexOf(i) >= 3 - keep && h.indexOf(i) >= 0); h.shift(); h.push(i); return i; }
  /** play one of a set. inside: past the muffling of the walls; hz: low-pass */
  function shot(set, g, where = 0, rate = 1, hz = 12000, inside = true, delay = 0) {
    if (!shots || !info.shots[set] || ctx.state !== 'running' && !offline || muted) return null; const i = pick(set), [at, dur] = info.shots[set][i], now = ctx.currentTime + delay; let v = G.voices[0]; for (const w of G.voices) if (w.end < v.end) v = w; if (v.end > now) return null;
    if (v.inside !== inside) { v.g.disconnect(); v.g.connect(inside ? v.p : v.po); v.inside = inside; } v.f.frequency.setValueAtTime(hz, now); v.g.gain.setValueAtTime(g, now); const p = inside ? v.p : v.po; p.pan?.setValueAtTime(clamp(where, -1, 1), now); v.pan = p.pan;
    const s = ctx.createBufferSource(); s.buffer = shots; s.playbackRate.value = rate; s.connect(v.f); s.onended = () => s.disconnect(); s.start(now, Math.max(0, at + sync), dur + .02); v.end = now + (dur + .02) / rate + .01; onShot?.(set, i, g, now); return v;
  }

  // ------------------------------------------------------------------ footsteps: by distance walked, never by time
  let lx = 0, lz = 0, vx = 0, vz = 0, phase = .5, air = 0, top = -1e9, hush = 1, foot = 1;
  const settle = () => { hush = .5; vx = vz = 0; phase = .5; air = 0; top = -1e9; const p = house.player.pos; lx = p.x; lz = p.z; };
  /** name of the floor under a point: from the baked grid, or by rule where the grid knows nothing */
  function surface(x, y, z) {
    if (house.inElevator?.(house.player.pos)) return 'hard'; const s = grid; if (s) { const i = Math.floor((x - s.x0) / s.cell), j = Math.floor((z - s.z0) / s.cell); if (i >= 0 && j >= 0 && i < s.nx && j < s.nz) for (let k = 0; k < 3; k++) { const b = Math.floor(y + (k === 0 ? .04 : k === 1 ? -.3 : .3) - s.y0); if (b < 0 || b >= s.bands) continue; const c = s.g[(b * s.nz + j) * s.nx + i]; if (c) return SURFACE[c]; } }
    return house.room ? 'hard' : x > 57 ? (y > 2 && x < 75 ? 'deck' : 'sand') : y > -.45 && x > -5 ? 'deck' : 'stone';
  }
  function step(v, g, rate = 1, delay = 0) { const p = house.player, s = surface(p.pos.x, p.pos.y, p.pos.z), c = p.crouching; foot = -foot; shot(s, T.step * T.surface[s] * g * (c ? .38 : 1) * rnd(.82, 1.12), foot * rnd(.05, .16), rate * rnd(.94, 1.06), c ? 1500 : v > 5.6 ? 12000 : 5500, true, delay); }
  function walk(dt) {
    const P = house.player, p = P.pos, dx = p.x - lx, dz = p.z - lz; lx = p.x; lz = p.z; hush -= dt; if (house.mode !== 'walk' || house.seated) { if (hush < .4) settle(); return; }
    if (dx * dx + dz * dz > (9 * dt + .2) ** 2) { settle(); return; }      // moved by something else than legs
    const k = 1 - Math.exp(-dt / .07); vx += (dx / dt - vx) * k; vz += (dz / dt - vz) * k; const v = Math.hypot(vx, vz);      // averaged as a vector, so that trembling against a wall adds up to nothing
    if (!P.grounded) { air += dt; if (p.y > top) top = p.y; } else { const fall = top - p.y; if (air > .2 && fall > .1 && fall < 6 && hush < 0) { const g = clamp(.8 + fall * .45, .8, 1.7); step(3, g, .9); step(3, g * .75, .95, .045); phase = .25; } air = 0; top = -1e9; }
    if (v < .4) { phase = .55; return; } if (air > .14 || hush > 0) return;
    phase += v * dt / stride(v); if (phase >= 1) { phase = Math.min(phase - 1, .5); step(v, v < 4.6 ? .6 + .4 * v / 4.6 : 1 + .5 * clamp((v - 4.6) / 2.6)); }
  }

  // ------------------------------------------------------------------ how much of the outdoors reaches the listener
  const ids = Object.keys(house.rooms || {}), at = new Map(ids.map((k, i) => [k, i])), reach = new Float32Array(ids.length), doors = [...(house.doors?.values() || [])].map(d => ({ d, a: at.get(d.rooms[0]) ?? -1, b: at.get(d.rooms[1]) ?? -1, was: d.target, open: d.open })), ways = [...(house.manifest?.links || []).map(l => ({ d: null, a: at.get(l[0]) ?? -1, b: at.get(l[1]) ?? -1 })), ...doors].filter(w => w.a >= 0 && w.b >= 0), exits = doors.filter(w => w.a < 0 !== w.b < 0 && w.d.elevator === undefined && w.d.rooms.includes('EXT'));
  /** 1 outdoors; indoors the share that comes in through open outside doors, along open rooms and doors */
  function openness(p) {
    const r = at.get(house.room); if (r === undefined) return 1; reach.fill(0); reach[r] = 1; for (let n = 0; n < 4; n++) for (const w of ways) { const f = w.d ? .85 * w.d.open : .92, a = reach[w.a], b = reach[w.b]; if (a * f > b) reach[w.b] = a * f; else if (b * f > a) reach[w.a] = b * f; }
    let o = 0; for (const w of exits) if (w.d.open > .01) { const c = w.d.c, v = reach[w.a < 0 ? w.b : w.a]; if (v) o = Math.max(o, v * w.d.open * Math.exp(-Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) / 7)); } return o * .9;
  }

  // ------------------------------------------------------------------ places
  const place = (name, x, y, z) => { const o = house.objects?.get?.(name), b = o?.box; return b && b.max.x > b.min.x ? { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2, rx: (b.max.x - b.min.x) / 2, rz: (b.max.z - b.min.z) / 2 } : { x, y, z, rx: .5, rz: .5 }; };
  const spots = { fridge: [place('GT_refrigerators', 14.8, 7, -2.6), place('FR_fridge', 27.3, 3.9, -3.2)], tub: [place('hottub1_water', 43.6, .4, -8), place('hottub2', 52.3, 0, -6.4)], pool: [place('pool_water', 44.4, -.8, -2.2)] };
  let px = 0, py = 0, pz = 0, cos = 1, sin = 0, open = 1, dist = 0, side = 0;
  /** distance to the edge of a thing and the side it is on */
  function to(q, rx = 0, rz = 0) { const dx = q.x - px, dz = q.z - pz, ex = Math.max(0, Math.abs(dx) - rx), ez = Math.max(0, Math.abs(dz) - rz), l = Math.hypot(dx, dz); dist = Math.hypot(ex, ez, q.y - py); side = l < .3 ? 0 : (dx * cos - dz * sin) / l * clamp(dist / 2.5) * .7; }
  function spot(name, g, near, far, storey = 99) { let b = 1e9, s = 0; for (const q of spots[name]) { if (Math.abs(q.y - py) > storey) continue; to(q, q.rx, q.rz); if (dist < b) { b = dist; s = side; } } if (!g || b > far) { if (loops[name]) level(loops[name], 0, .4); return; } const l = loop(name); level(l, g * near / (near + b) * (1 - (b / far) ** 2), .25); if (l.p) pan(l.p, s, .12); }

  // ------------------------------------------------------------------ slow life: swell, gusts, gulls, cars, air conditioning
  const swell = { sea1: 1, sea2: .6, sea3: .8, wind: .8 }, turn = { sea1: 0, sea2: 0, sea3: 0, wind: 0 }, RANGE = { sea1: [.5, 1.15, 5, 11], sea2: [.15, 1.1, 6, 15], sea3: [.6, 1.05, 7, 13], wind: [.35, 1.2, 4, 10] }, LIFE = ['sea1', 'sea2', 'sea3', 'wind']; let gullT = rnd(12, 40), carT = rnd(20, 70), airT = rnd(150, 400), airOn = 1;
  function ambience(dt) {
    const c = house.camera.position, orbit = house.mode === 'orbit', yaw = house.camera.rotation.y; px = c.x; py = c.y; pz = c.z; cos = Math.cos(yaw); sin = Math.sin(yaw); if (orbit) { px = 40; py = 12; pz = -4; }
    const aim = orbit ? 1 : openness(c), room = orbit ? null : house.rooms[house.room], glass = !!room?.windows, out = !room; open += (aim - open) * (1 - Math.exp(-dt / T.ease)); if (Math.abs(aim - open) < .002) open = aim;
    const hz = glass ? T.windowHz : T.shutHz; ease(G.ext.frequency, hz * (17000 / hz) ** open, .08); ease(G.wide.gain, mix(glass ? T.windowGain : T.shutGain, 1, open ** .8) * (orbit ? .5 : 1), .1);
    // the sea: a long line of breakers in the east, in the lee of the house on the street side and of the dune at pool level
    const d = Math.max(4, T.shore - px), lee = clamp((32 - px) / 34), dune = px > 34 && px < 62 ? clamp((2.6 - py) / 2.2) : 0, far = clamp((d - 15) / 90); ease(G.sea.gain, T.sea * Math.min(1.45, (1.825 / (1 + Math.hypot(d, py * .5) / 40)) ** 1.2) * mix(1, .42, lee) * mix(1, .75, dune), .2);
    ease(G.seaLow.frequency, (1300 + 9000 * Math.exp(-d / 55)) * mix(1, .6, lee) * mix(1, .7, dune), .2); pan(G.seaPan, cos * .55 * clamp(d / 40), .1);
    for (const n of LIFE) if ((turn[n] -= dt) < 0) { const [a, b, s, l] = RANGE[n]; swell[n] = rnd(a, b); turn[n] = rnd(s, l); }
    level(loop('sea1'), swell.sea1 * mix(.62, .4, far), 2.6); level(loop('sea2'), swell.sea2 * mix(.62, .3, far), 2.2); level(loop('sea3'), swell.sea3 * mix(.4, .62, far), 3);
    level(loop('wind'), T.wind * swell.wind * (px > 60 ? 1.25 : px > 33 ? 1 : .7) * (py > 5 ? 1.25 : 1), 1.8);
    const night = NIGHT[house.time] ?? 0, land = clamp((62 - px) / 80, 0, 1); if (night) { const l = loop('crickets'); level(l, T.crickets * night * (.08 + .92 * land ** 1.6), 1.2); if (l.p) pan(l.p, -cos * .4, .1); } else if (loops.crickets) level(loops.crickets, 0, 1.5);
    if ((gullT -= dt) < 0) { gullT = rnd(28, 95); if (GULLS[house.time] ?? night < .5) shot('gull', T.gull * rnd(.25, .8) * (orbit ? .5 : 1), rnd(-.8, .8), rnd(.95, 1.04), rnd(2200, 4200), false); }
    if ((carT -= dt) < 0) { carT = rnd(50, 170); if (!orbit && px < 34) { const s = Math.random() < .5 ? -1 : 1, v = shot('car', T.car * 14 / (14 + Math.abs(px - T.road)) * rnd(.6, 1), s * .7, rnd(.92, 1.1), 1100, false); v?.pan?.setTargetAtTime(-s * .7, ctx.currentTime + 4, 2.2); } }
    // indoors
    if ((airT -= dt) < 0) { airOn = airOn === 1 ? .35 : 1; airT = airOn === 1 ? rnd(200, 420) : rnd(70, 160); } const shut = out ? 0 : 1 - .5 * open; level(loop('air'), T.air * airOn * shut * (room?.kind === 'closet' ? .5 : 1), out ? .4 : airOn === 1 ? .7 : 1.4);
    spot('fridge', out || orbit ? 0 : T.fridge * (house.room === 'GT' || house.room === 'FR' ? 1 : .3), 1.1, 9, 2); spot('tub', orbit ? 0 : T.tub, 1.6, 16); spot('pool', orbit ? 0 : T.pool, 2.5, 18);
  }

  // ------------------------------------------------------------------ doors and elevator
  const cab = { x: 0, y: 0, z: 0 }; let moving = !!house.elevator?.moving, quiet = 0;
  function openings(dt) {
    quiet -= dt; const orbit = house.mode === 'orbit', r = at.get(house.room) ?? -1;
    for (const w of doors) { const d = w.d, o = d.open, was = w.open, slide = d.type === 'slide', on = d.target > .5 && w.was <= .5, shut = d.target <= .5 && w.was > .5; w.was = d.target; w.open = o; const set = on ? (slide ? 'slideopen' : 'open') : slide ? shut && was > .3 && 'slideclose' : d.target <= .5 && o < .12 && was >= .12 && 'close'; if (!set || orbit || quiet > 0) continue;
      to(d.c); if (dist > 13 || Math.abs(d.c.y - py) > 2.4) continue; const near = w.a === r || w.b === r, g = (slide ? T.slide : T.door * (d.pinned || w.a < 0 || w.b < 0 ? 1 : .5)) * (set === 'open' ? .65 : 1) * 2.4 / (1.4 + dist) * (near ? 1 : .45) * rnd(.85, 1.1); shot(set, Math.min(g, T.door * 1.4), side, rnd(.93, 1.05), near ? 6000 : 1000); quiet = .06; }
    const e = house.elevator; if (!e) return; if (!e.moving && !moving && !loops.lift) return; cab.x = e.x; cab.y = (e.y || 0) + 1.2; cab.z = e.z; to(cab); const inside = !!house.inElevator?.(house.player.pos), run = e.moving && !(e.wait > 0) && !orbit, l = loops.lift || loop('lift'), g = inside ? 1 : .55 / (1 + dist * .55);
    level(l, run ? T.lift * g : 0, run ? .35 : .22); if (l.src) ease(l.src.playbackRate, run ? 1 : .8, .3); if (l.p) pan(l.p, inside ? 0 : side, .1); if (moving && !e.moving && !orbit && dist < 16) shot('ding', T.ding * (inside ? 1 : 1.6 / (1 + dist * .5)), inside ? 0 : side, 1, inside ? 6000 : 3000); moving = e.moving;
  }

  // ------------------------------------------------------------------ frame
  let ta = 0, td = 0;
  function update(dt) { if (!info || !(dt > 0)) { return; } if (ctx.state !== 'running' && !offline) { settle(); return; } walk(dt); if ((td += dt) > .045) { openings(td); td = 0; } if ((ta += dt) > .08) { ambience(ta); ta = 0; } }

  // ------------------------------------------------------------------ starting, sleeping, stopping
  const GO = ['pointerdown', 'keydown', 'touchend']; let armed = false;
  const arm = v => { if (v === armed || offline) return; armed = v; for (const n of GO) globalThis[v ? 'addEventListener' : 'removeEventListener']?.(n, start, { capture: true, passive: true }); };
  const wake = () => { if (!ctx || offline || dead) return; if (muted || doc?.hidden) { ctx.suspend?.().catch?.(() => {}); return; } const done = () => { if (!dead) arm(ctx.state !== 'running'); }; ctx.resume?.()?.then?.(done, done); };
  /** also runs by itself on the first input; the promise settles when the first set of sounds is loaded */
  function start(e) {
    if (dead || muted || !(AC || context) || e?.key === 'Escape') return Promise.resolve(); try {
      if (!ctx) { ctx = context || new AC({ latencyHint: 'interactive' }); build(); off.push(house.onUpdate(update)); for (const e of ['teleport', 'modechange', 'sit', 'stand']) { house.addEventListener(e, settle); off.push(() => house.removeEventListener(e, settle)); } settle(); if (!offline) { ctx.onstatechange = () => { if (!dead) arm(!muted && !doc?.hidden && ctx.state !== 'running'); }; doc?.addEventListener('visibilitychange', wake); off.push(() => doc?.removeEventListener('visibilitychange', wake)); } loading = load().catch(e => console.warn('sound:', e.message)); }
      if (!offline) wake();
    } catch (e) { console.warn('no sound:', e.message); arm(false); dead = true; return Promise.resolve(); } return loading;
  }
  arm(true);
  return {
    get volume() { return volume; }, set volume(v) { volume = clamp(+v || 0); if (G && !muted) ease(G.out.gain, loudness(volume), .08); },
    get muted() { return muted; }, set muted(v) { v = !!v; if (v === muted) return; muted = v; clearTimeout(napT); if (v) { if (G) { ease(G.out.gain, 0, .08); napT = setTimeout(wake, 600); } } else if (ctx) { ease(G.out.gain, loudness(volume), .15); wake(); } else if (globalThis.navigator?.userActivation?.hasBeenActive !== false) start(); },
    get started() { return !!ctx && !dead && (offline || ctx.state === 'running'); }, start,
    dispose() { if (dead) return; dead = true; arm(false); clearTimeout(napT); for (const f of off) f(); off.length = 0; if (ctx && !offline) { ctx.onstatechange = null; ctx.close?.().catch?.(() => {}); } for (const k in loops) delete loops[k]; shots = grid = null; },
  };
}
