/**
 * Carolina Surf: explorable house engine.
 *   import { CarolinaSurf } from './src/house.js';
 *   const house = await CarolinaSurf.create({ canvas, assets: 'assets/' });
 * Units are metres, +Y up, +X east (ocean), -Z north. See README.md for the full API.
 */
import * as THREE from 'three';
import { MeshoptDecoder } from '../vendor/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { FrameSteps } from './steps.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { MeshBVH } from 'three-mesh-bvh';
import { AOPass } from './ao.js';
import { Pace } from './pace.js';
import { EdgePass } from './fxaa.js';
import * as SH from './shaders.js';
import { SeenTable } from './seen.js';

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*}/, SH.TONEMAP);

// looks: how the same light is presented. classic must stay exactly as it was
const WHITE = /white|trim|^doorw|^st_door|^louv/;      // painted woodwork: trim, doors, louvres
export const LOOKS = {
  classic: { film: 0, mood: 0 },
  natural: { film: .85, mood: 1, contrast: 1.26, view: 1.4, room: r => ({ T: r.T * .74, lamp: r.lamp * .58, wb: r.wb * .86, wbN: r.wb * .45 }) },
};
export const QUALITY = {
  low: { shadow: 2048, ratio: 1.5, msaa: 4, bloom: false, mirror: 512, planar: 0, probe: 256, aniso: 4, fullLight: 'm', fullTex: false },
  medium: { shadow: 4096, ratio: 1.25, msaa: 4, bloom: true, mirror: 768, planar: .4, ao: .5, probe: 256, aniso: 8, fullLight: true, fullTex: false },
  high: { shadow: 8192, ratio: 2, min: 1.35, msaa: 4, bloom: true, mirror: 1024, planar: .5, ao: .5, pool: 1024, probe: 512, aniso: 16, fullLight: true, fullTex: true },
};
// room: how each room is balanced (T light level, lamp share of lamp light, wb white balance 0..1, sunIn sun patches, seen interior level as seen from outdoors, blind glow); dOut/nOut scale baked light outdoors; exp = [indoors, outdoors, outdoors on the shaded street side]
export // rooms whose walls fall off more strongly away from the windows than the smoothed light maps show (measured against the photos with tools/tone.py); day only
const WALLK = { TH: ' { vec3 wn=inverseTransformDirection(normalize(vNormal),viewMatrix); float far=max(smoothstep(.5,.9,wn.x),.75*smoothstep(24.9,24.3,vWP.x)), E=0.; for(int i=0;i<6;i++){ vec4 P=uLP[i]; if(P.w<.5) break; vec3 l=P.xyz-vWP; float d2=dot(l,l)+.03; l/=sqrt(d2); E+=l.y*l.y*max(l.y,0.)*max(dot(wn,l),0.)/d2; } lmE=mix(lmE*mix(vec3(.93),vec3(.64,.605,.58),far)*mix(.90,1.04,smoothstep(23.8,28.5,vWP.x))+vec3(1.,.90,.77)*min(E,.8)*.62,lmE,uGlow); }', GT: ' { float Lo=dot(lmE,vec3(.2126,.7152,.0722)); float up=smoothstep(-.12,-.3,inverseTransformDirection(normalize(vNormal),viewMatrix).y)*(1.-uGlow); float g=mix(1.,pow(clamp(1.12/max(Lo,.03),1.,9.),mix(.74,.42,uMood)),up); lmE*=g; Lo*=g; lmE*=mix(.90*pow(clamp(Lo/1.17,.80,1.05),1.1)*vec3(1.,.995,1.),vec3(1.),uGlow); }', GS: ' { float Lo=dot(lmE,vec3(.2126,.7152,.0722)); lmE*=mix(.88*pow(clamp(Lo/1.05,.62,1.1),.8)*vec3(1.,1.,1.02),vec3(1.),uGlow); }' };
const WFILL = { S3: .20, G8: .22, GS: .30 };
const TIMES = {
  day: { label: 'Day', sky: [1, 0, 0], pane: [3.6, 4.0, 4.5], sunAt: { in: [118, 29], out: [142, 43], GS: [226, 22] }, sun: [1, .93, .82], sunIndoors: [.80, .95, 1.18], sunI: 7.0, room: { T: .62, lamp: .62, wb: .95, sunIn: 5.6, seen: .3, blind: .13, maxD: 80 }, view: 1.18, cover: .8, street: .75, overcast: { FR: 1 }, sunRoom: { G8: 0, FR: .02, GT: 1.7, GS: .85 }, level: { S3: .74, G8: .94, GS: .61, FR: .65, TH: .50, SR: .74, S3b: .70, T3: 1.0, GT: .64, '*': .66 }, contrast: { '*': [.3, .82, .3], S3b: [.65, .64, .4], T3: [.05, .95, .3], TH: [.62, .44, 1], SR: [.35, .66, .5], FR: [.25, .62], S3: [.12, 1.02], GS: [.40, .71, .85], GT: [1.15, .68, .5], G8: [.55, .66, .75] }, dOut: [.98, .98, 1.0], shade: [.86, .93, 1.02], veg: 1.05, nOut: .25, exp: [1, 1.05, 1.22], haze: [.66, .79, .93], fog: .0005, amb: [.36, .42, .52] },
  sunrise: { label: 'Sunrise', sky: [0, 1, 0], pane: [.7, .5, .6], sun: [1, .55, .3], sunI: 0, glow: .5, room: { T: .56, lamp: .80, wb: .62, sunIn: 1, seen: 1, blind: .03 }, dOut: [.34, .27, .37], veg: .3, nOut: 1.5, exp: [1, 1.1], card: [.34, .25, .16], haze: [.50, .30, .34], fog: .0016, amb: [.13, .10, .15] },
  sunset: { label: 'Sunset', sky: [0, 1, 0], rise: 1, pane: [2.6, 1.9, 1.5], sunAt: { in: [97, 7.5], out: [97, 7.5] }, sun: [1, .60, .30], sunIndoors: [1, .62, .34], sunI: 4.6, glow: .12, room: { T: .54, lamp: .42, wb: .66, sunIn: 3.2, seen: .55, blind: .10, maxD: 60 }, view: 1.05, street: .25, dOut: [.50, .42, .44], shade: [.36, .36, .46], veg: .7, nOut: .8, exp: [1, 1.12, 1.25], card: [.20, .15, .10], haze: [.78, .56, .46], fog: .0009, amb: [.24, .21, .25] },
  night: { label: 'Night', sky: [0, 0, 1], sun: [.55, .68, 1], sunI: .05, glow: .7, room: { T: .38, lamp: .97, wb: .55, sunIn: 1, seen: 1, blind: .002 }, dOut: [.016, .023, .040], veg: .2, nOut: 1.6, exp: [1, 1.6], card: [.26, .19, .12], haze: [.010, .014, .024], fog: .0018, amb: [.006, .009, .016] },
};
const CT = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), D2R = Math.PI / 180;
const EXTERIOR = new Set(['EXT', 'SITE']), SUN_FADE = 2.2;      // seconds

function parseGLB(buf) {
  const dv = new DataView(buf); const jl = dv.getUint32(12, true); const g = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))); const base = 20 + jl + 8;
  const un = g.bufferViews.map(v => { const e = v.extensions?.EXT_meshopt_compression; if (!e) return null; const d = new Uint8Array(e.count * e.byteStride + 3 & ~3); MeshoptDecoder.decodeGltfBuffer(d.subarray(0, e.count * e.byteStride), e.count, e.byteStride, new Uint8Array(buf, base + (e.byteOffset || 0), e.byteLength), e.mode, e.filter); return d.buffer; });
  const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = CT[a.componentType]; const n = NC[a.type], st = v.byteStride || n * T.BYTES_PER_ELEMENT; const o = un[a.bufferView]; return { array: new T(o || buf, o ? 0 : base + (v.byteOffset || 0), a.count * st / T.BYTES_PER_ELEMENT), count: a.count, stride: st / T.BYTES_PER_ELEMENT, min: a.min, max: a.max }; };
  return { g, acc };
}

// matte woven or painted surfaces: no lamp highlights
const CLOTH = /quilt|curt|drape|fab|chen|linen|felt|rug|wall|ceil|pil|acc_|cl_|ruffle|shade|couch|paisley|turf|sand|blind|^ba_c_|^bd_(q|cush|streak)|^cg_sh_|^fx_t(rellis|oile)|^co_(navy|tweed|twine)|^gt_(seat|yel)/;
export class CarolinaSurf extends THREE.EventDispatcher {
  static async create(o) { const h = new CarolinaSurf(o); await h._load(); return h; }

  constructor({ canvas, assets = 'assets/', quality = 'high', time = 'day', onProgress = () => {}, autoDoors = true, adaptive = true, climb = false, climbMax = Infinity, renderer } = {}) {
    super();
    this.assets = assets; this.q = { ...QUALITY[quality] || QUALITY.high }; this.quality = quality; /** climb: go above the chosen quality while the frame rate holds */ this.climb = climb && adaptive; this.climbMax = climbMax; this.onProgress = onProgress; this.autoDoors = autoDoors;
    const r = this.renderer = renderer || new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.CustomToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    r.domElement.addEventListener('webglcontextlost', () => this.dispatchEvent({ type: 'contextlost' }));
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(68, 1, .06, 6000); this.camera.rotation.order = 'YXZ'; this.scene.add(this.camera);
    this.root = new THREE.Group(); this.root.name = 'house'; this.scene.add(this.root);
    this.timer = new THREE.Timer(); this.updates = new Set();
    this.player = { pos: V3(0, 0, 0), vel: V3(0, 0, 0), yaw: 0, pitch: 0, radius: .2, height: 1.76, eye: 1.50, grounded: false, eyeY: null, /** set by input.crouch; stays on while there is no room to stand up */ crouching: false, crouchBy: .55 };
    this.input = { x: 0, z: 0, y: 0, run: false }; this.mode = 'walk'; this.time = time; this.lookName = 'classic'; this.room = null; this.exposure = 1; this.exposureBias = 2 ** -.5;
    /** metres per second */ this.speed = { walk: 4.6, run: 7.2, crouch: 1.9, fly: 6, flyFast: 16 };
    this.objects = new Map(); this.doors = new Map(); this.rooms = {}; this.groups = {}; this.mirrors = []; this.fans = []; this.neighbours = []; this.screens = new Map(); this.visibleRooms = new Set(); this.lampLevels = {};
    this.u = { uTime: { value: 0 }, uDOut: { value: V3(1, 1, 1) }, uNOut: { value: V3(1, 1, 1) }, uOver: { value: .15 }, uSunIn: { value: 1 }, uOutK: { value: 1 }, uSeen: { value: 1 }, uBlind: { value: 0 }, uGrade: { value: V3(1, 1, 1) }, uSat: { value: 1.05 }, uFilm: { value: 0 }, uMood: { value: 0 }, tPl: { value: null }, uPlM: { value: new THREE.Matrix4() }, uPl: { value: new THREE.Vector2(0, -99) }, tCube: { value: null }, uCubeOn: { value: 0 }, uCubePos: { value: V3(44.4, -.6, -2.2) }, uWall: { value: 37.1 }, tSky: { value: null }, tWaves: { value: null }, uSunDir: { value: V3(0, 1, 0) }, uDay: { value: 1 }, uDusk: { value: 0 }, uRise: { value: 0 }, uNight: { value: 0 }, uHaze: { value: V3(.6, .7, .8) }, uSunCol: { value: V3(4, 4, 4) }, uAmb: { value: V3(.4, .4, .4) }, uFlat: { value: 0 }, uGlow: { value: 0 }, uHalo: { value: .22 }, uWC: { value: V3(0, 0, 0) } }; this.winU = {};
    this.adaptive = adaptive; this.fov = 68; this.level = 0; this._shadowDirty = 2; this._probes = new Map();
  }

  // ------------------------------------------------------------------ loading
  async _load() {
    const A = this.assets, retry = this._retry = async f => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 3) throw e; await new Promise(r => setTimeout(r, 300 * 2 ** i)); } };
    const gz = u => retry(async () => { // geometry ships gzipped; some hosts already unpack it, so look at the magic bytes
      const r = await fetch(A + u + '.gz'); if (!r.ok) throw new Error(`${r.status} ${A + u}.gz`); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
    });
    const get = (u, t) => retry(async () => { const r = await fetch(A + u); if (!r.ok) throw new Error(`${r.status} ${A + u}`); return r[t](); });
    const M = this.manifest = await get('house.json', 'json'); this.rooms = M.rooms; this.u.uSunDir.value.fromArray(M.sun.direction);
    const [ranges, light] = await Promise.all([get('lm/ranges.json', 'json'), get('lm/rooms.json', 'json')]); this._ranges = ranges; this._balance(light); const files = Object.entries(M.files); let done = 0; const mats = M.materials, total = files.length + 2 + M.atlases * 2 + new Set(['imperfection_r', ...Object.values(mats).flatMap(m => [m.map, m.normalMap, m.roughnessMap]).filter(Boolean)]).size; const mark = n => (globalThis.__marks ||= []).push([n, Math.round(performance.now())]); this._mark = mark; mark('manifest'); const tick = l => this.onProgress(.93 * Math.min(1, ++done / total), l);
    this.ktx = new KTX2Loader().setTranscoderPath(new URL('../vendor/addons/libs/basis/', import.meta.url).href).detectSupport(this.renderer).setWorkerLimit(Math.min(8, navigator.hardwareConcurrency || 4));
    this._packIdx = await get('small.json', 'json').catch(() => null); this._packs = {};      // the light textures come bundled; without the bundle they load one by one
    const tl = new THREE.TextureLoader();
    const [sky, waves] = await Promise.all(['sky/day.jpg', 'sky/waves.jpg'].map(f => retry(() => tl.loadAsync(A + f))));
    sky.colorSpace = THREE.SRGBColorSpace; sky.wrapS = THREE.RepeatWrapping; sky.generateMipmaps = false; sky.minFilter = THREE.LinearFilter; waves.wrapS = waves.wrapT = THREE.RepeatWrapping; waves.anisotropy = 8; this.u.tSky.value = sky; this.u.tWaves.value = waves; tick('Sky');
    // textures
    const names = new Set(); for (const m of Object.values(M.materials)) for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) names.add(m[k]);
    names.add('imperfection_r'); this.tex = {}; const late = this._late = [], blank = (n, lm) => { const t = new THREE.DataTexture(new Uint8Array(/_n$/.test(n) && !lm ? [128, 128, 255, 255] : [128, 128, 128, 255]), 1, 1); if (lm) t.channel = 1; else t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }; for (const n of names) this.tex[n] = blank(n);
    const load = async (n, path) => { const x = await this._matTex(n, path).catch(e => { console.warn('texture missing, plain stand-in used:', n); const t = new THREE.DataTexture(new Uint8Array(/_n$/.test(n) ? [128, 128, 255, 255] : [200, 200, 200, 255]), 1, 1); t.needsUpdate = true; return t; }); late.push(['tex:' + n, x]); tick('Materials'); };
    await MeshoptDecoder.ready; const glbs = files.map(async ([k, f]) => [k, parseGLB(await gz(f).then(b => { tick('Geometry'); return b; }))]), coll = gz('collider.bin');
    const seen = gz('seen.bin').catch(e => { console.warn('no visibility table, everything is drawn', e.message); return null; });
    const jobs = [], start = Promise.all([...glbs, coll]).then(() => { for (const n of names) jobs.push(load(n, `tex/s/${n}.ktx2`)); for (const j of lmJobs) jobs.push(j()); this._lateAll = jobs.length; return Promise.all(jobs); }), lmJobs = []; this._texReady = start; start.catch(() => {}); /* the error is reported where it is awaited */
    this.lm = []; for (let i = 0; i < M.atlases; i++) for (const L of ['D', 'N']) { (this.lm[i] ||= {})[L] = blank(L, true); lmJobs.push(() => this._lmTex(`lm/s/${i}_${L}.ktx2`).then(t => { late.push([`lm:${i}_${L}`, t]); tick('Baked lighting'); })); this.lm[i]['r' + L] = r => ranges[`${i}_${L}`] * (ranges[`${i}_${L}|${r}`] ?? 1); }
    const parsed = await Promise.all(glbs);
    mark('assets in'); this._collider(new Float32Array(await coll)); tick('Collision');
    this._matCache = new Map(); for (const [, p] of parsed) { this._ingest(p); await new Promise(r => setTimeout(r)); } this._halos(); this._windows(); { const b = await seen; this.seen = null; try { if (b) this.seen = new SeenTable(this, b); } catch (e) { console.warn('visibility table unreadable, everything is drawn', e.message); } }
    mark('ingested'); this._environment(); this._doors(); this._post(); mark('post'); this.setTime(this.time, true); this.resize(); this.teleport('street');
    mark('placed');
    await this._warm(); mark('warm');
    this.onProgress(1, 'Ready');
  }
  /**
   * Build every shader and upload every mesh behind the loading bar, so that nothing has to be compiled while walking.
   * All materials already have their final set-up here (reflections, sun, shadows): changing any of that later would make the browser rebuild them, which freezes the page for seconds.
   */
  async _warm() {
    const r = this.renderer, rt = this.composer.renderTarget1, gl = r.getContext(), vis = this._saveVis(), nap = ms => new Promise(f => setTimeout(f, ms));
    const grey = new THREE.Scene(); grey.background = new THREE.Color(.35, .36, .38); this._envNone = this.pmrem.fromScene(grey, 0, .1, 10, { size: this.q.probe }); const all = [...this._matCache.values(), ...this._farMats]; for (const m of all) if (!m.envMap) { m.envMap = this._envNone.texture; m.userData.hadEnv = true; m.needsUpdate = true; }
    this._showOnly(new Set(Object.keys(this.groups))); this.outdoor.visible = true; const flame = this.flame?.visible; if (this.flame) this.flame.visible = true;
    if (this.screens.size) { const s = this.screens.values().next().value, tv = new THREE.Mesh(s.mesh.geometry, this._tvMaterial()); tv.visible = false; tv.name = 'tv shader'; this.scene.add(tv); }
    this._updateMirror(); this.reflector.visible = false;
    this._mergeCasters(); this.scene.matrixWorldAutoUpdate = false; this.scene.updateMatrixWorld(true);
    r.setRenderTarget(rt); const mats = r.compile(this.scene, this.camera); if (this.climb) { const S = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2).deleteAttribute('normal') /* like the full-screen triangle they are drawn with, or they would be built again */, B = this.bloom; for (const m of [this.ao.gen, this.ao.blur, this.ao.mix, B.materialHighPassFilter, ...B.separableBlurMaterials, B.compositeMaterial, B.blendMaterial]) S.add(new THREE.Mesh(g, m)); r.compile(S, this.camera); } r.setRenderTarget(null); this._mark('shaders sent');
    const P = r.info.programs, n = P.length; gl.flush(); for (let left = n; left > 0;) { left = P.filter(p => !p.isReady()).length; if (!this._late || this._late.length >= this._lateAll) this.onProgress(.93 + .05 * (1 - left / n), 'Preparing materials'); if (left) await nap(30); } this._mark('shaders built');
    for (let i = 0, t = performance.now(); i < P.length; i++) { P[i].getUniforms(); P[i].getAttributes(); if (performance.now() - t > 40) { await nap(0); t = performance.now(); } }
    await this._texReady; this._packs = {}; { const mats = [...this._matCache.values(), ...this._farMats]; for (const [k, x] of this._late) this._swapTex(k, x, mats); this._late = null; } this._mark('textures in');
    // one tiny frame per group with everything in view: meshes, light maps and textures reach the graphics card now
    const cam = new THREE.OrthographicCamera(-150, 150, 150, -150, .1, 2000), small = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: this.q.msaa }); if (this.q.ao) small.depthTexture = new THREE.DepthTexture(16, 16, THREE.UnsignedIntType); cam.position.set(24, 500, -4.5); cam.lookAt(24, 0, -4.5); cam.updateMatrixWorld(); const K = Object.keys(this.groups); this._shadowDirty = 1;
    for (let i = 0; i < K.length; i += 12) { const set = new Set(K.slice(i, i + 12)); for (const k in this.groups) this.groups[k].visible = set.has(k); this.outdoor.visible = !i; this.reflector.visible = !i; this.reflector.frustumCulled = !!i; r.setRenderTarget(small); r.render(this.scene, cam); this.onProgress(.98 + .02 * i / K.length, 'Preparing rooms'); await nap(0); }
    r.setRenderTarget(null); small.dispose(); this.reflector.visible = false; this.reflector.frustumCulled = true; if (this.flame) this.flame.visible = flame; this._restoreVis(vis); this._visDirty = true; this._mark('rooms drawn'); this.settle(1);
  }
  // every room is lit like a bracketed listing photo: daylight and lamps are balanced per room; rooms that open into each other share the balance of the one you stand in
  _balance(light) {
    this._light0 = light; this.gains = {}; this._target = {}; const N = {}; for (const [a, b] of this.manifest.links) { (N[a] ||= new Set()).add(b); (N[b] ||= new Set()).add(a); }
    this._linked = N; this._open = new Set(); const q = ['GT']; while (q.length) { const r = q.pop(); if (this._open.has(r)) continue; this._open.add(r); q.push(...N[r] || []); } this._open.add('STAIR').add('EL');
    this._neutral = new THREE.DataTexture(new Uint8Array([85, 85, 85, 255]), 1, 1); this._neutral.needsUpdate = true;
  }
  gain(room) { return this.gains[room] ||= { D: { value: V3(1, 1, 1) }, N: { value: V3(1, 1, 1) }, E: { value: 1 }, C: { value: new THREE.Vector4(0, 0, .5, 0) } }; }
  _solveGains() {
    const K = LOOKS[this.lookName], p0 = K.room ? { ...this.preset.room, ...K.room(this.preset.room) } : this.preset.room, RL = this.preset.level || TIMES.day.level, L = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722, solve = (l, k = 1) => { const p = { ...p0, T: p0.T * k }, d = L(l.d) + 1e-6, n = L(l.n) + 1e-6, gd = Math.min(p.T * (1 - p.lamp) / d, (p.maxD ?? 150) * Math.min(1, d / 6e-4)), gn = Math.min(Math.max(p.T - gd * d, 0) / n, 40), wb = (c, m, g, W = p.wb) => { if (m < 1e-4) return V3(g, g, g); const q = c.map(v => Math.pow(m / (v + 1e-6), W)), k = m / L(c.map((v, i) => v * q[i])); return V3(...q.map(v => v * k * g)); }; return { D: wb(l.d, d, gd), N: wb(l.n, n, gn, p.wbN), ref: p.T }; };
    for (const r in this._light0) this._target[r] = solve(this._light0[r], RL[r] ?? RL['*'] ?? 1); const O = [...this._open].filter(r => this._light0[r] && this.rooms[r]), A = O.reduce((s, r) => s + this.rooms[r].area, 0), m = { d: [0, 0, 0], n: [0, 0, 0] }; for (const r of O) for (const k of 'dn') for (let i = 0; i < 3; i++) m[k][i] += this._light0[r][k][i] * this.rooms[r].area / A; this._target.open = solve(m, RL.GT ?? 1); if (this._target.GS) this._target.OT = this._target.GS; this._gainFrom = null;
  }
  _applyGains(from, k = 1) { if (this.u.uOver) this.u.uOver.value += ((this.preset.overcast?.[from] ?? .15) - this.u.uOver.value) * k; this.u.uSunIn.value += (this.preset.room.sunIn * (this.preset.sunRoom?.[from] ?? 1) - this.u.uSunIn.value) * k; for (const r in this._light0) { const own = this._target[r], t = this._open.has(r) ? this._target[this._open.has(from) && this._target[from] ? from : 'open'] : own, g = this.gain(r); g.D.value.lerp(t.D, k); g.N.value.lerp(t.N, k); g.E.value = (g.D.value.y + 1e-6) / (own.D.y + 1e-6); if (!isFinite(g.E.value)) g.E.value = 1; g.E.value = clamp(g.E.value, .25, 4); const K = this.preset.contrast || TIMES.day.contrast, c = K[r !== 'GT' && from !== 'GT' && this._linked[from]?.has(r) ? from : r] ?? K['*'] ?? [.25, .8]; g.C.value.lerp(new THREE.Vector4(c[0] * (LOOKS[this.lookName].contrast ?? 1), c[1], t.ref, c[2] || 0), k); } }
  async _ktx(path) {
    const at = this._packIdx?.[path]; if (!at) return this._retry(() => this.ktx.loadAsync(this.assets + path));
    const b = await (this._packs[at[0]] ||= this._retry(async () => { const r = await fetch(`${this.assets}small_${at[0]}.pack`); if (!r.ok) throw new Error(`${r.status} small_${at[0]}.pack`); return r.arrayBuffer(); }));
    return new Promise((ok, no) => this.ktx.parse(b.slice(at[1], at[1] + at[2]), ok, no));
  }
  async _matTex(n, path) { const t = await this._ktx(path); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.q.aniso; if (!/_(n|r)$/.test(n)) t.colorSpace = THREE.SRGBColorSpace; return t; }
  async _lmTex(path) { const t = await this._ktx(path); t.channel = 1; t.anisotropy = 4; return t; }
  _swapTex(k, x, mats) {
    const [t, n] = k.split(':'); this.renderer.initTexture(x);
    if (t === 'lm') { const [i, L] = n.split('_'), old = this.lm[i][L]; this.lm[i][L] = x; for (const m of mats) if (m.userData.atlas === +i) { if (L === 'D') m.lightMap = x; else m.userData.own[{ N: 'uN', dD: 'uDirD', dN: 'uDirN' }[L]].value = x; } old?.dispose(); }
    else { const old = this.tex[n]; this.tex[n] = x; for (const m of mats) for (const s of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (m[s] === old) m[s] = x; if (n === 'imperfection_r') for (const m of mats) if (m.userData.own?.tImp) m.userData.own.tImp.value = x; old.dispose(); }
  }
  /** a graphics card that has run out of memory freezes for a moment at every doorway, while our own work per frame stays short. Seen often enough, the textures and light maps go back to their light versions. Fires 'lightened' */
  _watchMemory(ms, work) {
    const w = this._mem ||= { hits: [], n: 0 }; if (this._lean || !this._full?.size || document.hidden || ++w.n < 200 || ms < 170 || ms > 5000 || work > 90) return; const now = performance.now(); w.hits.push(now); while (now - w.hits[0] > 15000) w.hits.shift(); if (w.hits.length >= 8) this.lighten();
  }
  async lighten() {
    if (this._lean) return; this._lean = true; const mats = [...this._matCache.values()].filter(m => m.userData.room), jobs = [...(this._full || [])].filter(k => !/_d[DN]$/.test(k)).sort((a, b) => /^lm/.test(b) - /^lm/.test(a)); this.dispatchEvent({ type: 'lightened' });
    for (const k of jobs) { const [t, n] = k.split(':'); try { this._swapTex(k, t === 'lm' ? await this._lmTex(`lm/m/${n}.ktx2`) : await this._matTex(n, `tex/s/${n}.ktx2`), mats); this._full.delete(k); } catch (e) { console.warn('kept', k, e.message); } } this._packs = {};
  }
  /** Stream full-resolution lighting and textures in the background, nearest rooms first. Fires 'streamed' when done. */
  async streamFull({ lighting = this.q.fullLight, textures = this.q.fullTex, parallel = 3 } = {}) {
    const mats = [...this._matCache.values()].filter(m => m.userData.room), done = this._full ||= new Set(), todo = new Set();
    if (lighting) for (let i = 0; i < this.manifest.atlases; i++) for (const L of lighting === 'm' ? ['N', 'D'] : ['N', 'D', 'dD', 'dN']) todo.add(`lm:${i}_${L}`); if (textures) for (const n in this.tex) todo.add('tex:' + n); for (const d of done) todo.delete(d); const total = todo.size;
    const pick = () => { const vis = mats.filter(m => this.visibleRooms.has(m.userData.room)); let best = null, bs = -1; for (const k of todo) { const [t, n] = k.split(':'); const u = vis.filter(m => t === 'lm' ? m.userData.atlas === +n[0] : m.userData.tex.includes(n)).length; const s = u * (t === 'lm' ? 3 : 1) + (t === 'lm' ? 2 : 0); if (s > bs) { bs = s; best = k; } } return best; };
    const worker = async () => { while (todo.size && !this.disposed && !this._lean) { const k = pick(); todo.delete(k); const [t, n] = k.split(':'); try {
      const x = t === 'lm' ? await this._lmTex(`lm/${lighting === 'm' ? 'm/' : ''}${n}.ktx2`) : await this._matTex(n, `tex/${n}.ktx2`); if (this._lean) { x.dispose(); break; } this._swapTex(k, x, mats);
      done.add(k); this.dispatchEvent({ type: 'streaming', done: total - todo.size, total }); } catch (e) { console.warn('Kept the light version of', n, e.message); } await new Promise(r => setTimeout(r, 30)); } };
    await Promise.all(Array.from({ length: parallel }, worker)); this.dispatchEvent({ type: 'streamed' });
  }

  /** doors and their frames stand between two rooms: each face is lit with the balance of the room it looks into. Returns the other room and the direction towards it */
  _doorPair(grp, room) {
    if (!grp.startsWith('D|')) return null; const P = this._dpairs ||= {}, k = grp + '>' + room; if (k in P) return P[k]; const R = grp.slice(2).split('|'), to = R.find(r => r !== room), d = this.manifest.doors.find(d => d.rooms.join('|') === R.join('|') && d.min); if (!R.includes(room) || !to || !this.rooms[to] || !d || !this.rooms[room]) return P[k] = null;      // outside doors: their stored light is cut off at indoor levels, so they keep the balance of the room
    const x = d.max[0] - d.min[0] < d.max[2] - d.min[2], c = [(d.min[0] + d.max[0]) / 2, (d.min[2] + d.max[2]) / 2], at = (r, s) => this.rooms[r] && this._inside(this.rooms[r].polygon, c[0] + (x ? s : 0), c[1] + (x ? 0 : s)); let s = 0; for (const q of [.35, .6, .9]) if (!s) s = at(to, q) || at(room, -q) ? 1 : at(to, -q) || at(room, q) ? -1 : 0; return P[k] = s ? { to, axis: V3(x ? s : 0, 0, x ? 0 : s) } : null;
  }
  _material(name, room, atlas, pair = null, grp = '') {
    if (atlas < 0 || /^(glass|mirror|screen|poolwater)$/.test(name)) pair = null; const own_ = atlas >= 0 && this._ranges[`${atlas}_D|${grp}`] ? grp : '';      // door groups between a dim and a bright room have a light range of their own (src/doorfix.py)
    const key = `${name}|${room}|${atlas}${pair ? '|' + pair.to + pair.axis.toArray() : ''}${own_}`; let m = this._matCache.get(key); if (m) return m;
    const d = this.manifest.materials[name], ext = EXTERIOR.has(room), T = this.tex;
    if (name === 'poolwater') return this._water(room);
    const P = { name, color: new THREE.Color().setRGB(...d.color, THREE.LinearSRGBColorSpace), roughness: d.roughness, metalness: d.metalness, side: d.doubleSided ? THREE.DoubleSide : THREE.FrontSide };
    if (d.map) P.map = T[d.map]; if (d.normalMap) { P.normalMap = T[d.normalMap]; P.normalScale = new THREE.Vector2(d.normalScale, d.normalScale); } if (d.roughnessMap) P.roughnessMap = T[d.roughnessMap];
    if (d.emissive) { P.emissive = new THREE.Color().setRGB(...d.emissive, THREE.LinearSRGBColorSpace); P.emissiveIntensity = d.emissiveStrength; if (/_pokertv$|_oatlit$/.test(name)) P.emissiveMap = P.map; }
    if (d.alpha === 'BLEND') { P.transparent = true; P.opacity = d.opacity; P.depthWrite = false; P.forceSinglePass = true; }
    if (d.alpha === 'MASK') { P.alphaTest = .42; P.alphaToCoverage = this.q.msaa > 0; }
    if (name === 'extwhite') P.side = THREE.DoubleSide;      // outer window stiles are hollow boxes: from indoors one looks into their open back
    m = new THREE.MeshStandardMaterial(P); m.shadowSide = THREE.DoubleSide; m.userData = { room, atlas, base: d.emissiveStrength || 0, tex: [d.map, d.normalMap, d.roughnessMap].filter(Boolean) };
    const lit = atlas >= 0, pale = /wall|ceil|white|trim|door|plate|shiplap|china|paint|blind|shade|_sh_/.test(name) || !d.map && Math.min(...d.color) > .42; if (lit) m.lightMap = this.lm[atlas].D;
    const box = !ext && this.rooms[room], caustic = /^(plaster|oc_(deep|mid|shelf))$/.test(name), sand = /^(sand|oc_sand|oc_dune)$/.test(name), foliage = d.alpha === 'MASK' && !/_net$|_patch$/.test(name), glass = name === 'glass', soft = /^st_(hedge|plant|yel)/.test(name);
    const small = !!box && /^(bath|closet)$/.test(box.kind);      // lit by lamps only: the warm cast is halved, or grey paint turns beige
    const lamp = this.lampLevels[room] ||= { value: 1 };
    const own = { uN: { value: lit ? this.lm[atlas].N : null }, uDirD: { value: lit && this.lm[atlas].dD || this._neutral }, uDirN: { value: lit && this.lm[atlas].dN || this._neutral }, uR: { value: new THREE.Vector2(lit ? this.lm[atlas].rD(own_ || room) : 1, lit ? this.lm[atlas].rN(room) : 1) }, uLamp: lamp, uBMin: { value: V3() }, uBMax: { value: V3() }, uBPos: { value: V3() } };
    if (name === 'mirror') m.color.multiplyScalar(.62);
    m.userData.own = own; const G = ext ? null : this.gain(room), blind = /^(blind|r14_blindw?)$/.test(name) && !ext, floorish = !ext && /^(lvp|ba_tile|marbletile|ba_hex)$/.test(name), imp = !ext && !d.roughnessMap && !d.alpha && d.roughness < .56 && /nickel|nk$|chrome|steel|_ss|_hood|satin|pewt|brass|metal|stool|_lea$|granite/.test(name); if (imp) m.userData.tex.push('imperfection_r'); own.tImp = { value: T.imperfection_r };
    if (box) { const p = box.polygon, xs = p.map(q => q[0]), zs = p.map(q => q[1]); own.uBMin.value.set(Math.min(...xs), box.y, Math.min(...zs)); own.uBMax.value.set(Math.max(...xs), box.top, Math.max(...zs)); own.uBPos.value.copy(this.probePosition(room)); }
    const glint = !!box && lit && (/^(r14_acr|r7_acrp|r8_tan|gt_lea|gt_(bar)?granite|r7_quartz|co_(slat|barn))/.test(name) || imp), wfill = !!box && lit && !floorish && !blind && name !== 'mirror' ? WFILL[room] || 0 : 0, lampw = glint || room === 'TH' && /^wall/.test(name);
    const sheen = floorish || box && lit && /^(co_honey|co_oakv|gt_table|gt_granite|gt_bargranite|r7_quartz)/.test(name), W = this.winU[room] ||= { A: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, B: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, O: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, Q: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, L: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, own, { uWA: W.A, uWB: W.B, uWO: W.O, uWQ: W.Q, uLP: W.L, uWC: this.u.uWC, uFlat: this.u.uFlat, uMood: this.u.uMood, uGlow: this.u.uGlow, uD: ext ? this.u.uDOut : G.D, uNS: ext ? this.u.uNOut : G.N, uER: ext ? { value: 1 } : G.E, uCon: ext ? { value: new THREE.Vector4() } : G.C, uSeen: ext ? { value: 1 } : this.u.uSeen, uSunIn: ext ? this.u.uOutK : this.u.uSunIn, uBlind: this.u.uBlind, uTime: this.u.uTime, tWaves: this.u.tWaves, uSunCol: this.u.uSunCol, tPl: this.u.tPl, uPlM: this.u.uPlM, uPl: this.u.uPl });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (foliage ? 'uniform float uTime;' : '')).replace('#include <project_vertex>', (foliage ? 'transformed.xz+=vec2(sin(uTime*1.7+transformed.x*.9+transformed.z*.7),cos(uTime*1.3+transformed.z*1.1))*.035*(1.-uv.y);\n' : '') + '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
      let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D uN; uniform vec2 uR; uniform vec3 uD,uBMin,uBMax,uBPos,uSunCol; uniform vec3 uNS; uniform sampler2D uDirD,uDirN; uniform vec4 uCon; uniform float uMood,uGlow,uLamp,uTime,uFlat,uER,uSeen,uSunIn,uBlind; uniform sampler2D tWaves;' + (floorish ? 'uniform sampler2D tPl; uniform mat4 uPlM; uniform vec2 uPl;' : '') + (sheen || wfill ? 'uniform vec4 uWA[8],uWB[8]; uniform vec3 uWO[6],uWQ[6]; uniform vec3 uWC;' : '') + (lampw ? 'uniform vec4 uLP[6];' : ''));
      if (lit) {
        let c = THREE.ShaderChunk.lights_fragment_maps;
        const cloth = CLOTH.test(name), spec = !ext && !cloth && name !== 'mirror' && d.roughness < 1.01; const dir = d.normalMap || spec ? `{ vec3 gn=normalize(nonPerturbedNormal), e0=dFdx(-vViewPosition), e1=dFdy(-vViewPosition); vec2 s0=dFdx(vLightMapUv), s1=dFdy(vLightMapUv); vec3 p1=cross(e1,gn), p0=cross(gn,e0); vec3 T=p1*s0.x+p0*s1.x, B=-(p1*s0.y+p0*s1.y); float tl=dot(T,T), bl=dot(B,B);
          if(tl>0.&&bl>0.){ T*=inversesqrt(tl); B*=inversesqrt(bl); vec3 t=vec3(dot(normal,T),dot(normal,B),dot(normal,gn)); vec3 qD=texture2D(uDirD,vLightMapUv).rgb,qN=texture2D(uDirN,vLightMapUv).rgb; vec3 w=max(vec3(.8164966*t.x+.5773503*t.z,-.4082483*t.x+.7071068*t.y+.5773503*t.z,-.4082483*t.x-.7071068*t.y+.5773503*t.z),0.); w*=w; w*=3./max(dot(w,vec3(1.)),1e-4); dw=vec2(dot(w,qD),dot(w,qN)); ${spec ? 'float a1=dot(lightMapTexel.rgb*uR.x*uD,vec3(.33)),a2=dot(texture2D(uN,vLightMapUv).rgb*uR.y*uNS*uLamp,vec3(.33)); vec3 q=(qD*a1+qN*a2)/(a1+a2+1e-5); sL=normalize(T*(.8164966*q.x-.4082483*(q.y+q.z))*1.7+B*(.7071068*(q.y-q.z))*1.7+gn*.5773503); sK=' + (/^cab|panel|frame|w_champ/.test(name) ? '.12' : /^r8_tan/.test(name) ? '.18' : /_sh_|cream/.test(name) ? '.0' : '.22') + ';' : ''} } }` : '';
        c = c.replace('vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;', (sand ? 'lightMapTexel.rgb=mix(lightMapTexel.rgb,vec3(.40,.43,.47)/uR.x,uFlat);' : '') + 'vec2 dw=vec2(1.);' + dir.replace('dw=vec2(dot(w,qD),dot(w,qN));', 'dw=clamp(vec2(dot(w,qD),dot(w,qN)),0.,3.);') + 'vec3 lmA=lightMapTexel.rgb*uR.x*uD*dw.x, lmB=texture2D(uN,vLightMapUv).rgb*uR.y*uNS*uLamp*dw.y, lmE=lmA+lmB; float lmS=dot(lmB,vec3(.2126,.7152,.0722))/max(dot(lmE,vec3(.2126,.7152,.0722)),1e-5); ' + (ext ? '' : blind ? '{ float L=max(dot(lmE,vec3(.2126,.7152,.0722)),1e-4); lmE=mix(lmE,vec3(L),.6)*1.06*pow(L,.12)/L; }' : '{ ' + (name === 'gt_lea' ? 'lmE*=.50;' : '') + 'float L=max(dot(lmE,vec3(.2126,.7152,.0722)),1e-5); lmE=mix(vec3(L),lmE,mix(' + (name === 'ceil' ? '.32' : /wall|shiplap/.test(name) ? '.16' : WHITE.test(name) ? '.25' : floorish ? '.12' : name === 'gt_lea' ? '.22' : /^gt_chair/.test(name) ? '.10' : /^gt_(cab|slat|reveal|pine)$|^porcelain/.test(name) ? '.25' : '.75') + ',.85,uGlow)); float cg=pow(clamp(L/uCon.z,.30,6.),uCon.x' + (name === 'gt_table' ? '+.9' : name === 'gt_yel' ? '+.45' : name === 'gt_tile' ? '+.35' : /^gt_chair/.test(name) ? '+.40' : name === 'gt_lea' ? '-.30' : '') + (name === 'ceil' ? '*1.5)*uCon.y' : ')') + '; lmE*=cg*mix(vec3(1.),vec3(1.12,.985,.76),uGlow); L*=cg;' + ' lmE*=mix(vec3(1.),vec3(1.06,.99,.89),uCon.w' + (pale ? '*.35' : '') + ');' + (/^ceil|wall|shiplap/.test(name) ? ' lmE*=1.30*pow(1.+pow(L*1.02,1.35),-1./1.35)*mix(1.,' + (room === 'GT' ? (name === 'ceil' ? 'clamp(.72*pow(max(L,.02)/1.6,.24),.62,.77)' : 'clamp(.80*pow(max(L,.02)/1.6,.28),.61,.83)') : 'clamp(.80*pow(max(L,.02)/1.1,.30),.62,.88)') + ',uMood);' + (name === 'ceil' && room !== 'GT' ? '' : WALLK[room] || '') : ' lmE*=pow(1.+pow(L*.86,3.6),-1./3.6)' + (/white|trim|quartz|^doorw|^st_door|^louv/.test(name) ? '*mix(1.,clamp(.70*pow(max(L,.02)/1.1,.22),.56,.76),uMood)' : '') + ';') + ' lmE=max(lmE,vec3(' + (floorish ? '.035' : name === 'ceil' && room === 'GT' ? '.24' : name === 'gt_beam' ? '.62' : name === 'gt_rug' ? '.18' : /^gt_cab$/.test(name) ? '(.70+.34*clamp(inverseTransformDirection(normalize(vNormal),viewMatrix).y,-.8,1.))' : /^gt_(lea|seam)$/.test(name) ? 'mix(.05,.085,uMood)' : name === 'gt_oak' ? 'mix(.13*uCon.y,mix(.26,.42,smoothstep(.35,.7,abs(inverseTransformDirection(normalize(vNormal),viewMatrix).x))),uMood)' : name === 'gt_reveal' ? '.62' : name === 'ba_navy' ? '.42' : name === 'gt_cabin' ? '.40' : /china|dish|plate_w|porcelain/.test(name) ? '.36' : '.13*uCon.y') + ')*mix(1.,' + (/^gt_(cab|reveal)$/.test(name) ? '1.05' : /^gt_(lea|seam)$/.test(name) ? '4.0' : floorish ? '1.5' : '.78') + ',uMood)); lmE*=mix(vec3(1.),mix(vec3(.965,1.,1.05),vec3(1.075,.99,.855),smoothstep(.20,.85,lmS)),uMood*(1.-uGlow)*' + (/^gt_chair/.test(name) || room === 'TH' && WHITE.test(name) ? '.2' : /white|trim|quartz|^doorw|^st_door|^louv|gt_cab|gt_slat|gt_reveal|gt_pine|porcelain/.test(name) || floorish ? '.4' : room === 'GT' && /^ceil|wall/.test(name) ? '.3' : room === 'TH' && (/^ceil|wall|shiplap/.test(name) || WHITE.test(name)) ? '.2' : small ? '.5' : '1.') + ');' + ' }')  + (ext ? '{ vec3 wn=inverseTransformDirection(normalize(vNormal),viewMatrix); ' + (/shingle/.test(name) ? 'lmE=mix(vec3(dot(lmE,vec3(.2126,.7152,.0722)))*vec3(1.10,1.,.86),lmE,.32);' : '') + ' lmE*=mix(vec3(1.),vec3(1.32,1.24,1.10),smoothstep(.6,.95,-wn.x)); float bn=smoothstep(.6,.95,-wn.z)*smoothstep(-1.,1.,vWP.x)*smoothstep(37.,35.,vWP.x)*smoothstep(-10.5,-9.,vWP.z)*step(vWP.z,-8.5); lmE*=mix(vec3(1.),vec3(1.42,1.20,.94),bn); float Lx=max(dot(lmE,vec3(.2126,.7152,.0722)),1e-4), lift=pow(clamp(Lx/.17,.03,1.),-.50);' + (soft ? ' lift=pow(lift,.6); lmE+=uSunCol*.055*smoothstep(-.1,.8,wn.y);' : '') + ' lmE*=mix(vec3(1.),vec3(1.04,1.03,.80),clamp((lift-1.)*.9,0.,1.))*lift; ' + (name === 'extwhite' ? 'lmE=max(lmE,uD*.30); ' : '') + '}' : '') + (wfill ? SH.WINDOW_FILL.replace('KW', (wfill * (name === 'ceil' ? 1.5 : 1)).toFixed(3)) : '') + (room === 'S3' && WHITE.test(name) ? ' lmE*=mix(vec3(1.),vec3(.78,.785,.79),(1.-uGlow)*smoothstep(.25,.6,vWP.y-uBMin.y));' : '') + 'vec3 lightMapIrradiance = PI*uSeen*lmE; lmO=dot(lmE,vec3(.3,.6,.1));' + (spec ? 'if(sK>0.){ PhysicalMaterial sm=material; sm.roughness=max(material.roughness,.26); reflectedLight.directSpecular+=lightMapIrradiance*sK*BRDF_GGX(sL,geometryViewDir,normal,sm); }' : '') + (caustic ? 'vec2 cq=vWP.xz+vWP.y*vec2(.83,1.13); vec3 kA=texture2D(tWaves,cq*.21+uTime*.021).xyz,kB=texture2D(tWaves,cq*.17-uTime*.017).xyz; float kk=pow(clamp(1.-abs(kA.x+kB.y-1.)*3.2,0.,1.),5.); lightMapIrradiance+=uSunCol*kk*.24;' : ''))
          .replace('irradiance += getIBLIrradiance( geometryNormal );', '');
        c = 'float lmO=1., occW=1.; vec3 sL=vec3(0.); float sK=0.;\n' + c + (box ? '\nradiance*=uER*uSeen*' + (d.metalness > .5 ? 'clamp(lmO*1.5,.45,1.)' : 'clamp(lmO*1.5,.04,1.)') + '*mix(' + (name === 'gt_table' ? '.45' : name === 'gt_lea' ? '2.5*clamp(lmO*1.6,.12,1.)' : /granite/.test(name) ? '.9' : sheen && !floorish ? '2.' : '1.') + ',.6,smoothstep(.35,.8,material.roughness));' + (/^gt_(hood|ss|ssdk)$/.test(name) ? '{ vec3 bR=reflect(normalize(vWP-cameraPosition),inverseTransformDirection(normalize(vNormal),viewMatrix)); radiance*=mix(1.,mix(.55,1.9,pow(.5+.5*sin(atan(bR.z,bR.x+1e-4)*3.+.6),2.)),uMood); }' : '') : '\nradiance*=clamp(lmO*2.2,.1,1.);') + (floorish ? SH.PLANAR_LOOKUP : '') + (sheen ? (name === 'gt_table' ? SH.TABLE_SHEEN.replaceAll('TK', '(2.7*clamp(lmO*1.3,.05,1.2))') : (floorish ? SH.WINDOW_SHEEN.replace('s+=B.z*(q.x-q.y)*(q.z-q.w); }', 's+=B.z*(q.x-q.y)*(q.z-q.w); su=.30+t*.60; sv=.4+t*1.35; q=1./(1.+exp(-clamp(1.7*vec4((u+B.x)/su,(u-B.x)/su,(v+B.y)/sv,(v-B.y)/sv),-30.,30.))); sW+=B.z*(q.x-q.y)*(q.z-q.w); }').replace(' s=0.;', ' s=0., sW=0.;').replace('min(s,1.2)*occW;', room === 'GT' ? '(min(s,1.2)*FURN*mix(1.,2.9*GA,uMood)+min(sW,1.2)*mix(.45,1.,FURN)*7.*GA*uMood);' : 'min(s,1.2)*FURN*mix(1.,1.9*GA,uMood);').replace('float FURN=1.;', 'float FURN=1., GA=' + (room === 'GT' ? 'mix(.30,1.,smoothstep(.06,.38,' : '(smoothstep(.10,.55,') + 'abs(dot(normalize(vNormal),normalize(vViewPosition)))));')      // glare never washes the boards out when they are seen at a low angle
        .replace('/*FURN*/', room === 'GT' ? SH.FURN.replace('.94*smoothstep(-.42,.55,h)', '.72*smoothstep(-1.5,1.7,h)') : SH.FURN) : /granite/.test(name) ? SH.WINDOW_SHEEN.replace('uWC*min', 'uWC*.42*min') : SH.WINDOW_SHEEN)) : '') + (room === 'SR' && /^co_(slat|barn)$/.test(name) ? SH.BULB_SHEEN : '') + (glint ? SH.LAMP_GLINT : '') + (name === 'mirror' ? '\nradiance=min(radiance,vec3(.75));' : name === 'gt_cglass' ? '\nradiance*=.22;' : '');
        f = f.replace('#include <lights_fragment_maps>', c);
      }
      f = f.replace('#include <opaque_fragment>', 'if(!(dot(outgoingLight,vec3(1.))<1e4)) outgoingLight=vec3(0.);' + (floorish ? ' { vec3 fD=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse, fS=max(outgoingLight-fD-totalEmissiveRadiance,vec3(0.)); float gl=dot(fS,vec3(.2126,.7152,.0722)), al=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)); fS*=mix(1.,clamp(al/.13,.6,1.4),.30*smoothstep(.05,.3,gl)); outgoingLight=fD+totalEmissiveRadiance+fS/(1.+gl/' + (room === 'GT' ? '.42' : '.55') + '); }      // the shine of the windows never hides the boards\n { float fl=dot(outgoingLight,vec3(.2126,.7152,.0722)); outgoingLight=mix(outgoingLight,fl*vec3(1.,.99,.975),smoothstep(.4,1.3,fl)*.75*uMood); outgoingLight/=1.+.40*max(fl-.6,0.)*uMood; }' : '') + ' { float pk=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)), le=dot(totalEmissiveRadiance,vec3(.33)), cap=2.2+min(le*40.,58.); if(pk>cap) outgoingLight=mix(outgoingLight*cap/pk,vec3(cap),.35); }\n#include <opaque_fragment>');
      if (/^(peel_n|ceil_n)$/.test(d.normalMap) || name === 'ceil' && d.normalMap) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,smoothstep(2.5,7.,length(vViewPosition))));');      // plaster texture melts away with distance instead of showing its repeat
      if (name === 'glass' && room === 'GT') f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vec3(0.);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=(vec3(1.,.99,.97)*.55+vec3(1.7,1.95,2.2)*smoothstep(8.25,8.40,vWP.y)*step(.8,uBMax.x-vWP.x))*min(uWC.x*.25,1.)*smoothstep(.5,1.,uSeen)*smoothstep(1.1,.8,min(min(vWP.z-uBMin.z,uBMax.z-vWP.z),uBMax.x-vWP.x));').replace('uniform vec4 uCon;', 'uniform vec4 uCon; uniform vec3 uWC;');      // bright haze of daylight in the panes
      if (/granite/.test(name)) f = f.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -.6 )'));      // thin veins stay visible at low angles
      if (floorish) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*.8,.05,1.);');
      if (imp) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ vec3 wn=abs(inverseTransformDirection(normalize(vNormal),viewMatrix)); vec2 iu=(wn.y>.7?vWP.xz:wn.x>wn.z?vWP.zy:vWP.xy)*.83; vec3 im=texture2D(tImp,iu).rgb; roughnessFactor=clamp(roughnessFactor*(.88+.38*im.r)+im.b*.02+im.g*.02,.03,1.); }').replace('#include <common>', '#include <common>\nuniform sampler2D tImp;');
      if (name === 'plaster') f = f.replace('#include <color_fragment>', '#include <color_fragment>\n{ float wd=max(-1.28-vWP.y,0.)*4.1+max(-1.04-vWP.y,0.)*.25; diffuseColor.rgb*=exp(-wd*vec3(.80,.150,.105)); }');
      f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=' + (soft ? 'uSunIn*.62' : /^r8_tan/.test(name) ? '0.' : !ext && /wall|shiplap|white|trim|^doorw|^louv/.test(name) ? (room === 'GT' ? 'mix(uSunIn,1.,.92)*vec3(.72,.64,.54)' : 'mix(uSunIn,1.,.92)*vec3(1.14,1.,.82)') : 'uSunIn') + ';').replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( directLight.visible && receiveShadow && directLight.color.g > 0. ) ? getShadow( directionalShadowMap').replace(/(getShadow\( directionalShadowMap[^#]*#endif\s*)RE_Direct\(/, '$1if ( directLight.color.g > 0. ) RE_Direct(').replace(/\? (getShadow\( directionalShadowMap[^;]*?) : 1\.0;/, caustic ? '? mix(1.,$1,.24) : 1.0;' : '? $1 : 1.0;'));
      if (CLOTH.test(name) && !/wall|ceil|^acc_|sand|turf|blind/.test(name)) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.35; material.specularColorBlended*=.35; material.specularF90=.35;'); // woven surfaces have almost no gloss at grazing angles
      if (/^r7_chen/.test(name)) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.); diffuseColor.rgb*=' + (/14/.test(name) ? 'mix(vec3(.66,.655,.65),vec3(1.60,1.62,1.68),pow(nv,1.35))*mix(1.16,.56,smoothstep(1.6,5.,length(vViewPosition)))' : 'mix(vec3(.50,.46,.42),vec3(1.75,1.80,1.90),nv*nv)') + '; }'); // brushed pile: pale when looked into, dark at grazing angles
      if (/^st_hedge14/.test(name)) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n { float zc=vWP.z>-17.5?-13.3:-22.1; vec3 hn=normalize(vec3(0.,clamp((vWP.y-.7)/1.3,-.1,1.),(vWP.z-zc)/2.4)), sd=inverseTransformDirection(normalize(directionalLights[0].direction*(directionalLights[0].color.g+1e-5)+directionalLights[1].direction*directionalLights[1].color.g),viewMatrix); float hl=smoothstep(-.15,.75,dot(hn,sd))*smoothstep(-.2,1.6,vWP.y); diffuseColor.rgb*=mix(vec3(.50,.55,.58),vec3(1.75,1.68,1.50),hl); }');      // light falls off quickly inside and down the sides of the hedge
      if (sand) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n{ float yd=smoothstep(39.,33.,vWP.x)*smoothstep(-31.,-27.,vWP.x); float n1=.5+.25*sin(vWP.x*1.7+2.*sin(vWP.z*1.1))+.25*sin(vWP.z*2.3+1.6*sin(vWP.x*.8)); diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.74,.71,.68),vec3(.94,.92,.90),n1),yd); }');
      if (blind) f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.80,1.,smoothstep(0.,.50,vBU.y))*mix(1.,.9,smoothstep(.75,1.,vBU.y))*(gl_FrontFacing?1.:.86);').replace('#include <common>', '#include <common>\nvarying vec2 vBU;');
      if (blind) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBU;').replace('#include <project_vertex>', 'vBU=uv;\n#include <project_vertex>');
      if (blind) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uBlind*uSeen;');
      if (box) f = f.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix ); { vec3 iv=1./(reflectVec+vec3(1e-5)); vec3 fa=(uBMax-vWP)*iv, fb=(uBMin-vWP)*iv; vec3 ff=max(fa,fb); float fd=max(min(min(ff.x,ff.y),ff.z),.05); reflectVec=normalize(vWP+reflectVec*fd-uBPos); }'));
      if (foliage) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 p=vWP; float q=.5+.5*sin(p.x*2.3+2.*sin(p.z*1.9+p.y*1.3))*sin(p.y*2.9+1.7*sin(p.x*1.1)); float r=.5+.5*sin(p.x*9.1+p.y*7.3)*sin(p.z*8.7-p.y*5.1); diffuseColor.rgb*=mix(' + (soft ? '.62,1.25' : '.36,1.32') + ',.65*q+.35*r); float L=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)); diffuseColor.rgb*=clamp(pow(L/' + (soft ? '.15,.55),.22,1.9' : '.13,.75),.12,2.4') + '); }');
      f = f.replace('#include <clipping_planes_fragment>', '#if NUM_CLIPPING_PLANES > 2\nif(dot(vClipPosition,clippingPlanes[0].xyz)>clippingPlanes[0].w||(dot(vClipPosition,clippingPlanes[1].xyz)>clippingPlanes[1].w&&dot(vClipPosition,clippingPlanes[2].xyz)>clippingPlanes[2].w)) discard;\n#endif');      // see setCutaway
      if (pair) {
        const o = pair.to === 'EXT' || !this.rooms[pair.to] ? { D: this.u.uDOut, N: this.u.uNOut, E: { value: 1 }, C: { value: new THREE.Vector4() } } : this.gain(pair.to); Object.assign(s.uniforms, { uAx: { value: pair.axis }, uD2: o.D, uNS2: o.N, uER2: o.E, uCon2: o.C, uLamp2: this.lampLevels[pair.to] ||= { value: 1 } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uAx; varying float vSd;').replace('#include <project_vertex>', 'vSd=smoothstep(-.35,.35,dot(normal,uAx));\n#include <project_vertex>');
        const i = f.indexOf('void main()'); f = f.slice(0, i) + 'uniform vec3 uD2,uNS2; uniform float uER2,uLamp2; uniform vec4 uCon2; varying float vSd;\n' + f.slice(i).replace(/\b(uD|uNS|uER|uLamp|uCon)\b/g, 'mix($1,$12,vSd)');
      }
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `cs${room === 'TH' && WHITE.test(name) ? 'T' : ''}${small ? 'b' : ''}${name === 'ba_navy' ? 'n' : ''}${pair ? 'P' : ''}${+/^gt_(hood|ss|ssdk)$/.test(name)}${/^gt_chair/.test(name)?1:name==='gt_yel'?2:name==='gt_tile'?4:name==='gt_oak'?5:/quartz/.test(name)?3:0}${+floorish}${+sheen}${+lit}${+!!box}${+caustic}${+foliage}${+soft}${+sand}${+ext}${+blind}${+imp}${+(lit && !ext && !CLOTH.test(name))}${+!!d.normalMap}${+(name === 'ceil')}${+(CLOTH.test(name) && !/wall|ceil|^acc_|sand|turf|blind/.test(name))}${+(name === 'mirror')}${+/wall|shiplap/.test(name)}${+pale}${+WHITE.test(name)}${+/^r7_chen/.test(name)}${+/^r7_chen14/.test(name)}${+(name==='gt_table')}${+/^st_hedge14/.test(name)}${+(room==='SR'&&/^co_(slat|barn)$/.test(name))}${/^ceil|wall|shiplap/.test(name) && WALLK[room] ? room : ''}${+(d.metalness > .5)}${+/^cab|panel|frame|w_champ/.test(name)}${+/^r8_tan/.test(name)}${+/_sh_|cream/.test(name)}${+/shingle/.test(name)}${+/^ceil|wall|shiplap/.test(name)}${+glint}${+lampw}w${wfill}${+(/^(peel_n|ceil_n)$/.test(d.normalMap)||name==='ceil'&&!!d.normalMap)}${+(name==='glass'&&room==='GT')}${+/^gt_cab$/.test(name)}${+/china|dish|plate_w|porcelain/.test(name)}${name==='gt_lea'?1:name==='gt_seam'?2:0}${name==='extwhite'?9:name==='gt_cabin'?7:name==='gt_cglass'?8:name==='gt_reveal'?1:name==='gt_beam'?2:name==='gt_rug'?3:/^gt_(slat|pine)$/.test(name)?4:name==='ceil'&&room==='GT'?5:0}${+/granite/.test(name)}${+(room==='GT'&&floorish)}${+(room==='S3'&&WHITE.test(name))}`;
    this._matCache.set(key, m); return m;
  }
  // siding, corner boards and three storeys of trimmed windows for the distant cottages
  _cottageTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512); g.fillStyle = 'rgba(0,0,0,.13)'; for (let y = 0; y < 512; y += 9) g.fillRect(0, y, 512, 2);
    g.fillStyle = '#fafafa'; g.fillRect(0, 0, 14, 512); g.fillRect(498, 0, 14, 512); for (const y of [0, 168, 338]) g.fillRect(0, y, 512, 10);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const big = r < 2 && (i === 1 || i === 2), w = big ? 84 : 48, h = big ? 104 : 78, x = 64 + i * 128 - w / 2, y = 34 + r * 170; g.fillStyle = '#fbfbfa'; g.fillRect(x - 8, y - 8, w + 16, h + 16); const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, '#5f7482'); l.addColorStop(1, '#1f292f'); g.fillStyle = l; g.fillRect(x, y, w, h); g.fillStyle = '#f4f4f2'; g.fillRect(x + w / 2 - 2, y, 4, h); g.fillRect(x, y + h / 2 - 2, w, 4); if (big) { g.fillRect(x - 14, y + h + 2, w + 28, 5); g.fillRect(x - 14, y + h - 30, w + 28, 4); for (let k = 0; k <= 12; k++) g.fillRect(x - 14 + k * (w + 26) / 12, y + h - 30, 2, 34); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  _water(room) {
    return new THREE.ShaderMaterial({ name: 'poolwater', uniforms: { ...this.u, uTint: { value: V3(.30, .62, .66) }, uJets: { value: 0 } }, vertexShader: SH.POOL_VS, fragmentShader: SH.POOL_FS, transparent: true, depthWrite: false });
  }

  _ingest({ g, acc }) {
    const buckets = new Map(); const matName = i => g.materials[i].name;
    const pair = this._pairs ||= new Map(this.manifest.doors.map(d => [d.object.match(/^door\d+/)?.[0] ?? d.object, 'D|' + d.rooms.join('|')]));
    const visit = (ni, room) => {
      const n = g.nodes[ni]; if (n.extras?.room && n.children) room = n.extras.room;
      if (n.mesh !== undefined) {
        const e = n.extras, grp = pair.get(n.name.match(/^door\d+/)?.[0] ?? n.name) || room, info = { name: n.name, room, group: grp, category: e.category, meta: e.meta || {}, dyn: e.dyn || null, box: new THREE.Box3(), parts: [], node: null }; this.objects.set(n.name, info);
        const own = !!e.dyn || e.category === 'mirror'; if (own) { info.node = new THREE.Group(); info.node.name = n.name; if (n.translation) info.node.position.fromArray(n.translation); info.node.userData.object = n.name; this._group(grp).add(info.node); }
        for (const p of g.meshes[n.mesh].primitives) {
          const mat = matName(p.material); if (e.category === 'ocean') continue; const A = {}; for (const [k, i] of Object.entries(p.attributes)) A[k] = acc(i); const I = acc(p.indices); const P = A.POSITION; info.box.union(new THREE.Box3(V3(...P.min), V3(...P.max)));
          const solo = own || mat === 'screen' || mat === 'poolwater' || e.category === 'flame'; const nb = room === 'SITE' && /^(neighbor|bg_house|ridge_caps_site)/.test(n.name); const key = solo ? `${n.name}|${mat}`   : `${mat}|${room}|${e.atlas ?? -1}|${grp}${nb ? '|nb' : ''}`; let b = buckets.get(key); if (!b) buckets.set(key, b = { mat, room, grp, atlas: e.atlas ?? -1, solo: solo ? info : null, own, nb, items: [], nv: 0, ni: 0, cat: e.category });
          b.items.push({ A, I, info }); b.nv += P.count; b.ni += I.count;
        }
        if (n.translation) info.box.translate(V3(...n.translation));
      }
      for (const c of n.children || []) visit(c, room);
    };
    for (const s of g.scenes[0].nodes) visit(s, null);
    for (const b of buckets.values()) {
      const pos = new Float32Array(b.nv * 3), nor = new Int8Array(b.nv * 4), uv = new Float32Array(b.nv * 2), uv1 = b.atlas >= 0 ? new Uint16Array(b.nv * 2) : null, idx = new Uint32Array(b.ni); let v = 0, i = 0;
      for (const { A, I, info } of b.items) { pos.set(A.POSITION.array, v * 3); nor.set(A.NORMAL.array, v * 4); uv.set(A.TEXCOORD_0.array, v * 2); if (uv1 && A.TEXCOORD_1) uv1.set(A.TEXCOORD_1.array, v * 2); for (let k = 0; k < I.count; k++) idx[i + k] = I.array[k] + v; info.parts.push({ mesh: null, start: i, count: I.count, bucket: b }); v += A.POSITION.count; i += I.count; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const ib = new THREE.InterleavedBuffer(nor, 4); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (uv1) geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2, true)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const mat = this._material(b.mat, b.room, b.atlas, this._doorPair(b.grp, b.room), b.grp); const m = new THREE.Mesh(geo, mat); m.name = b.solo ? b.solo.name : `${b.room}:${b.mat}`; const tr = mat.transparent; m.castShadow = !tr && b.mat !== 'mirror' && b.cat !== 'terrain'; m.receiveShadow = !tr; if (tr) m.renderOrder = 5;
      m.userData = { room: b.room, items: b.items.map((q, k) => ({ info: q.info, part: q.info.parts.find(p => p.bucket === b && p.mesh === null) })) }; for (const q of m.userData.items) q.part.mesh = m;
      (b.own ? b.solo.node : this._group(b.grp)).add(m); m.matrixAutoUpdate = b.own;
      if (b.nb) this.neighbours.push(m);
      if (!b.own) { let a = 0, E = 0; for (let k = 0; k < b.ni; k += 3) { const p = idx[k] * 3, q = idx[k + 1] * 3, r = idx[k + 2] * 3, x1 = pos[q] - pos[p], y1 = pos[q + 1] - pos[p + 1], z1 = pos[q + 2] - pos[p + 2], x2 = pos[r] - pos[p], y2 = pos[r + 1] - pos[p + 1], z2 = pos[r + 2] - pos[p + 2]; E = Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2) / 2; a += E; } m.userData.area = a; }
      if (b.mat === 'mirror' && b.solo) this._mirror(m, b.solo); if (b.mat === 'screen') { this._screen(m, b.solo); this._mirror(m, b.solo); this.mirrors[this.mirrors.length - 1].tv = b.solo.name; } if (b.cat === 'flame') this._flame(m);
      if (b.solo?.dyn?.type === 'spin') this.fans.includes(b.solo) || this.fans.push(b.solo);
    }
  }
  _group(room) { let g = this.groups[room]; if (!g) { g = this.groups[room] = new THREE.Group(); g.name = 'room_' + room; this.root.add(g); } return g; }

  _collider(a) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.boundsTree = new MeshBVH(g); this.collider = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ wireframe: true, color: 0x33ff88 })); this.collider.name = 'collider';
  }

  // ------------------------------------------------------------------ environment
  _environment() {
    const S = this.scene, u = this.u; const sz = Math.min(this.q.shadow, this.renderer.capabilities.maxTextureSize);
    // two suns, of which one shines: when the sun's place changes (indoors / outdoors) the other one is set up there and they cross-fade, so shadows never jump
    this._suns = [0, 1].map(() => { const l = new THREE.DirectionalLight(0xffffff, 4.2), sh = l.shadow; l.castShadow = true; sh.mapSize.set(sz, sz); this._shadowMap(sh, sz); sh.bias = -.00025; sh.normalBias = .018; sh.radius = 1.6; sh.autoUpdate = false; sh.needsUpdate = true; l.userData.dir = this.u.uSunDir.value.clone(); S.add(l, l.target); this._aimSun(l); return l; }); this._sunK = 1; this.sun = this._suns[0]; this._suns[1].intensity = 0;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: u, vertexShader: SH.DOME_VS, fragmentShader: SH.DOME_FS, side: THREE.BackSide, depthWrite: false, depthTest: true })); this.dome.frustumCulled = false; this.dome.renderOrder = -10; S.add(this.dome);
    this.outdoor = new THREE.Group(); this.outdoor.name = 'outdoor'; S.add(this.outdoor);
    // ocean: grid that is dense at the beach
    const nx = 230, nz = 220, P = new Float32Array((nx + 1) * (nz + 1) * 3), I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const t = i / nx, s = j / nz * 2 - 1, k = (j * (nx + 1) + i) * 3; P[k] = 105 + 170 * t + 3600 * Math.pow(Math.max(0, t - .55) / .45, 4); P[k + 1] = -2.62; P[k + 2] = Math.sign(s) * (170 * Math.abs(s) + 3400 * Math.pow(Math.abs(s), 5)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.BufferAttribute(P, 3)); og.setIndex(I); this.ocean = new THREE.Mesh(og, new THREE.ShaderMaterial({ uniforms: u, vertexShader: SH.OCEAN_VS, fragmentShader: SH.OCEAN_FS, transparent: true, side: THREE.DoubleSide })); this.ocean.frustumCulled = false; this.ocean.renderOrder = 1; this.ocean.name = 'ocean'; this.outdoor.add(this.ocean);
    // land beyond the modelled lot
    const far = new THREE.MeshStandardMaterial({ color: 0x8d8b62, roughness: 1 }), bch = new THREE.MeshStandardMaterial({ color: 0xc6b48f, roughness: 1 });
    const pl = (x0, x1, z0, z1, y, m) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m); q.rotation.x = -Math.PI / 2; q.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); this.outdoor.add(q); };
    pl(-2600, -90.6, -3000, 3000, -2.645, new THREE.MeshStandardMaterial({ color: 0x6f7350, roughness: 1 })); this._treeline(); for (const s of [-1, 1]) { pl(-91, 62, s > 0 ? 127.5 : -3000, s > 0 ? 3000 : -127.5, -1.2, far); pl(62, 114, s > 0 ? 127.5 : -3000, s > 0 ? 3000 : -127.5, -1.55, bch); }
    // dune ridge, beach and scattered cottages up and down the coast
    { const h = (x, z) => { const s = Math.sin, r = 3.1 + 1.3 * s(z * .031 + 1) + .9 * s(z * .083 + x * .05) + .45 * s(z * .21 + x * .17), a = Math.exp(-Math.pow((x - 66 - 5 * s(z * .017)) / 11, 2)); return -1.75 + 3.0 * a * r / 3.1 + .30 * a * (s(x * .9 + z * .7) + s(z * 1.3 - x * .6)) + .4 * Math.exp(-Math.pow((x - 38) / 16, 2)) - clamp((x - 80) / 24, 0, 1) * .5; }; const c0 = new THREE.Color(0xd2b88e), c1 = new THREE.Color(0x7d8250), c2 = new THREE.Color(0x9a8f63), t = new THREE.Color();
      for (const s of [-1, 1]) { const nx = 70, nz = 150, P = [], C = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = 20 + i * 1.2, z = s * (127 + 9 * j * (.35 + .65 * j / nz)); P.push(x, h(x, z), z); const n = .5 + .5 * Math.sin(x * .7 + 3 * Math.sin(z * .13)) * Math.sin(z * .37 + 2 * Math.sin(x * .21)), g = clamp((1 - Math.abs(x - 62) / 17) * 1.5, 0, 1) * (.35 + .65 * n); t.copy(c0).lerp(n > .5 ? c1 : c2, g); C.push(t.r, t.g, t.b); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; s > 0 ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); this.outdoor.add(new THREE.Mesh(g, this._duneMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))); }
      const N = 44, wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this._cotMat = new THREE.MeshStandardMaterial({ roughness: .8, map: this._cottageTexture() }), N), rg = new THREE.CylinderGeometry(0, .7072, 1, 4, 1); rg.rotateY(Math.PI / 4); const roof = new THREE.InstancedMesh(rg, this._cotRoof = new THREE.MeshStandardMaterial({ color: 0x5e5c5b, roughness: .95 }), N); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), pal = [0xe9e6de, 0xd9d6cd, 0xb7a58c, 0xa39d94, 0xd9c7a8, 0xa9836a]; let rs = 7; const R = () => (rs = rs * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, z = s * (150 + (i >> 1) * 31 + R() * 10), w = 12 + R() * 7, d = 10 + R() * 5, hh = 8.5 + R() * 4.5, x = 26 + R() * 12; wall.setMatrixAt(i, M.compose(V3(x, hh / 2 - 1.6, z), q, V3(w, hh, d))); wall.setColorAt(i, t.setHex(pal[(R() * 6) | 0])); roof.setMatrixAt(i, M.compose(V3(x, hh + .1, z), q, V3(w + 1.6, 3.6, d + 1.6))); } wall.frustumCulled = roof.frustumCulled = false; this.outdoor.add(wall, roof); }
    this._farMats = [far, bch, this._duneMat, this._cotMat, this._cotRoof]; this._cardMat = [0, 1].map(b => new THREE.MeshStandardMaterial({ color: b ? 0x55585a : 0x0b0d0f, roughness: .04, side: THREE.DoubleSide })); this._farMats.push(...this._cardMat); S.fog = new THREE.FogExp2(0xffffff, .001);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
  }
  probePosition(room) { const r = this.rooms[room]; let [x, z] = [0, 0]; const s = r.spawn.position, p = r.polygon; for (const q of p) { x += q[0] / p.length; z += q[1] / p.length; } const inside = this._inside(p, x, z); if (!inside) { x = s[0]; z = s[2]; } const h = r.top - r.y; return V3(x, r.y + Math.min(h * .55, 1.9), z); }
  _requestProbes(all) { if (all) { this._job?.return(); this._job = null; this._probesStale = new Set(['EXT', ...Object.keys(this.rooms)]); } }
  _captureProbe(room) { for (const _ of this._probeSlices(room)); }
  /** one cube side per step, so that a new room costs a few short frames instead of one long one */
  *_probeSlices(room) {
    const X = room === 'EXT', P = this.pmrem, out = V3(56, 7, 6); P._setSize(this.q.probe); const rt = P._allocateTarget(); let ok = false;
    try {
      const cube = new THREE.CubeCamera(.1, X ? 5000 : 3000, P._getSourceTarget(true)); cube.position.copy(X ? out : this.probePosition(room));
      for (let f = 0; f < 6; f++) {
        const vis = this._saveVis(), seen = this.u.uSeen.value, G = X ? null : this._saveGains(); if (X) { this._showOnly(new Set(['EXT', 'SITE'])); this.root.visible = false; this.outdoor.visible = true; } else { this.u.uSeen.value = 1; this._applyGains(room); this._showOnly(this._flood(room)); }
        this._cubeSide(cube, f); if (X) this.root.visible = true; else { this.u.uSeen.value = seen; this._restoreGains(G); } this._restoreVis(vis); yield;
      }
      P._applyPMREM(rt); ok = true;
    } finally { if (!ok) rt.dispose(); }
    const old = this._probes.get(room); this._probes.delete(room); this._probes.set(room, rt);
    for (const m of this._matCache.values()) if (m.userData.room === room || (X && (m.userData.room === 'SITE' || !this.rooms[m.userData.room]))) { m.envMap = rt.texture; m.envMapIntensity = m.alphaTest ? this.preset.veg ?? 1 : 1; }
    if (X) this._farMats.forEach(m => { m.envMap = rt.texture; }); old?.dispose();
    // keep the reflections of the most recent rooms only
    if (this._envNone && this._probes.size > 28) for (const [k, t] of this._probes) if (k !== 'EXT' && k !== room && !this.visibleRooms.has(k)) { for (const m of this._matCache.values()) if (m.envMap === t.texture) m.envMap = this._envNone.texture; t.dispose(); this._probes.delete(k); this._probesStale?.add(k); break; }
    if (X) { yield; yield* this._poolSlices(); }
  }
  _cubeSide(cube, f) {
    const r = this.renderer, T = cube.renderTarget.texture, bg = this.scene.background, old = r.getRenderTarget(); if (cube.coordinateSystem !== r.coordinateSystem) { cube.coordinateSystem = r.coordinateSystem; cube.updateCoordinateSystem(); } cube.updateMatrixWorld();
    const mip = T.mipmapsAutoUpdate; T.mipmapsAutoUpdate = f === 5; if (bg === null) this.scene.background = r.getClearColor(this._clearCol ||= new THREE.Color()); r.setRenderTarget(cube.renderTarget, f, 0); r.render(this.scene, cube.children[f]); r.setRenderTarget(old); T.mipmapsAutoUpdate = f === 5 ? mip : true; this.scene.background = bg;
  }
  // static reflection of the house for the pool surface
  *_poolSlices() {
    if (this.q.probe < 256 || !this.groups.EXT) return; const mk = () => new THREE.CubeCamera(.05, 3000, new THREE.WebGLCubeRenderTarget(this.q.pool || 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); const [show, c] = this._cubes ||= [mk(), mk()]; c.position.copy(this.u.uCubePos.value);
    for (let f = 0; f < 6; f++) { const vis = this._saveVis(), W = this._waters.filter(o => o.visible), s = this.u.uSeen.value, on = this.u.uCubeOn.value; this._showOnly(new Set(['EXT', 'SITE'])); for (const o of W) o.visible = false; this.u.uSeen.value = this.preset.room.seen; this._cubeSide(c, f); this.u.uSeen.value = s; this.u.uCubeOn.value = on; for (const o of W) o.visible = true; this._restoreVis(vis); if (f < 5) yield; }
    this.u.tCube.value = c.renderTarget.texture; this.u.uCubeOn.value = 1; this._cubes = [c, show];
  }
  // the light balance eases from room to room; a reflection capture must not make it jump
  _saveGains() { return { o: this.u.uOver.value, s: this.u.uSunIn.value, g: Object.values(this.gains).map(g => [g, g.D.value.clone(), g.N.value.clone(), g.E.value, g.C.value.clone()]) }; }
  _restoreGains(G) { this.u.uOver.value = G.o; this.u.uSunIn.value = G.s; for (const [g, D, N, E, C] of G.g) { g.D.value.copy(D); g.N.value.copy(N); g.E.value = E; g.C.value.copy(C); } }
  _saveVis() { return { r: Object.fromEntries(Object.entries(this.groups).map(([k, g]) => [k, g.visible])), o: this.outdoor.visible, m: this.reflector?.visible }; }
  _restoreVis(v) { this.dome.visible = this.visibleRooms.has('EXT') || this.mode === 'orbit' || !this.visibleRooms.size; for (const k in v.r) this.groups[k].visible = v.r[k]; this.outdoor.visible = v.o; if (this.reflector) this.reflector.visible = v.m; }
  _shows(set, k) { return k.startsWith('D|') ? k.slice(2).split('|').some(r => set.has(r)) : set.has(k); }
  _showOnly(set) { this.dome.visible = true; for (const k in this.groups) this.groups[k].visible = this._shows(set, k); this.outdoor.visible = set.has('SITE'); if (this.reflector) this.reflector.visible = false; }

  /** everything that never moves casts its shadow from two merged meshes (layer 31, seen by the shadow pass only): two draw calls instead of some 1800 */
  _mergeCasters() {
    const sets = [[], []]; this.root.updateMatrixWorld(true); this.root.traverse(m => { if (m.isMesh && m.castShadow && !m.matrixAutoUpdate && m.geometry.index && !m.material.alphaTest && !m.material.shadowSide && !this.neighbours.includes(m) && m.matrixWorld.equals(this.root.matrixWorld)) sets[+(m.material.side === THREE.DoubleSide)].push(m); });
    this._casters = new Map(); for (const [d, L] of sets.entries()) { if (!L.length) continue; let nv = 0, ni = 0; for (const m of L) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; } const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni); let v = 0, i = 0;
      const g = new THREE.BufferGeometry(); for (const m of L) { const I = m.geometry.index.array; pos.set(m.geometry.attributes.position.array, v * 3); for (let k = 0; k < I.length; k++) idx[i + k] = I[k] + v; this._casters.set(m, { g, at: i }); v += m.geometry.attributes.position.count; i += I.length; m.castShadow = false; }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); const M = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: d ? THREE.DoubleSide : THREE.FrontSide, colorWrite: false, depthWrite: false })); M.name = 'shadow casters'; M.layers.set(31); M.castShadow = true; M.matrixAutoUpdate = false; M.raycast = () => {}; this.scene.add(M); }
  }
  _aimSun(l) {
    const c = V3(24, 3, -4.5), sh = l.shadow; l.position.copy(c).addScaledVector(l.userData.dir, 120); l.target.position.copy(c); l.target.updateMatrixWorld(); l.updateMatrixWorld(true);
    const cam = sh.camera; const mx = new THREE.Matrix4().lookAt(l.position, c, V3(0, 1, 0)); const inv = mx.clone().setPosition(l.position).invert(); const bb = new THREE.Box3(); for (const x of [-14, 78]) for (const y of [-2, 12.6]) for (const z of [-14, 5.5]) bb.expandByPoint(V3(x, y, z).applyMatrix4(inv)); cam.left = bb.min.x; cam.right = bb.max.x; cam.bottom = bb.min.y; cam.top = bb.max.y; cam.near = Math.max(1, -bb.max.z - 45); cam.far = -bb.min.z + 5; cam.updateProjectionMatrix();
  }
  /** move the live sun: compass-style azimuth in house axes (0 = north side, 90 = ocean) and elevation, in degrees. Bounced light stays as baked. Pass nothing to return to the preset's own sun. */
  setSun(azimuth, elevation) { this._sunFixed = azimuth !== undefined; if (this._sunFixed) this._sunTo(azimuth, elevation); else this._sunIn = undefined; }
  /** the sun goes to a new place: at once, or by cross-fading to the second sun. False while an earlier fade is still running (ask again) */
  _sunTo(az, el, color, fade) {
    const a = az * D2R, e = el * D2R, d = V3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)), other = this._suns[+(this.sun === this._suns[0])];
    if (fade && this._sunK < 1) { if (other.userData.dir.distanceToSquared(d) > 1e-8) return false; this.sun = other; this._sunK = 1 - this._sunK; }      // turned round in the doorway: fade back
    else { if (fade) { this.sun = other; this._sunK = 0; if (other.shadow.map.width < 2) { other.shadow.map.dispose(); this._shadowMap(other.shadow, other.shadow.mapSize.x); } } else this._sunK = 1; this.sun.userData.dir.copy(d); this._aimSun(this.sun); this._shadowDirty = 1; }
    if (color) this.sun.color.setRGB(...color); this._sunMix(); if (this.room) this._probesStale?.add(this.room); return true;
  }
  /** shadow map with a 16 bit depth and a one byte colour layer: three.js would take 8 bytes a point, half of them for a colour nobody reads (two suns at 8192 : 1.07 GB instead of .4) */
  _shadowMap(sh, sz) { const m = sh.map = new THREE.WebGLRenderTarget(sz, sz, { format: THREE.RedFormat, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), d = m.depthTexture = new THREE.DepthTexture(sz, sz, THREE.UnsignedShortType); d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.renderer.initRenderTarget(m); }
  _sunMix() { const k = this._sunK, w = k * k * (3 - 2 * k), I = this.preset?.sunI ?? 4.2; for (const l of this._suns) l.intensity = I * (l === this.sun ? w : 1 - w); const o = this._suns[+(this.sun === this._suns[0])]; this.u.uSunDir.value.copy(o.userData.dir).lerp(this.sun.userData.dir, w).normalize(); }

  /** 'sunrise' | 'day' | 'sunset' | 'night' (or a custom object shaped like TIMES.day) */
  /** 'classic': evenly lit like the listing photos. 'natural': as the eye sees it, with fuller shadows, warm lamps against cool daylight and film-like colour. Everything else stays the same. */
  setLook(name) { const L = LOOKS[name]; if (!L) throw new Error('unknown look ' + name); this.lookName = name; this.u.uFilm.value = L.film; this.u.uMood.value = L.mood; this._solveGains(); this._snapExp = true; this._requestProbes(true); this.dispatchEvent({ type: 'look', look: name }); }
  setTime(t, instant) { if (this.flame && !this._fireSet) this.flame.visible = t !== 'day';
    if (t === 'dusk') t = 'sunset'; /* its old name */ const p = typeof t === 'string' ? TIMES[t] : t; if (!p) throw new Error('unknown time ' + t); this.time = typeof t === 'string' ? t : 'custom'; this.preset = p; const u = this.u; [u.uDay.value, u.uDusk.value, u.uNight.value] = p.sky; u.uRise.value = p.rise ?? 0; this._sunIn = undefined; u.uWC.value.set(...(p.pane || [0, 0, 0])); u.uDOut.value.fromArray(p.dOut); u.uNOut.value.setScalar(p.nOut); u.uSunIn.value = p.room.sunIn; u.uBlind.value = p.room.blind; u.uGlow.value = p.glow ?? 0; this._solveGains(); this._applyGains(this.room); u.uHaze.value.fromArray(p.haze); u.uSunCol.value.fromArray(p.sun).multiplyScalar(p.sunI); u.uAmb.value.fromArray(p.amb);
    for (const l of this._suns) l.color.setRGB(...p.sun); this._sunK = 1; this._sunMix(); this.scene.fog.color.setRGB(...p.haze); this.scene.fog.density = p.fog; this._cardMat.forEach(m => m.emissive.setRGB(...(p.card || [0, 0, 0]))); this._applyLamps(); this._shadowDirty = 1; this._requestProbes(true); this.dispatchEvent({ type: 'timechange', time: this.time });
  }
  /** pines and houses of the town behind the street, as three hazy ridges */
  _treeline() {
    const P = [], C = [], I = [], c = new THREE.Color(), s = Math.sin; for (const [x, y, amp, col, k] of [[-175, 5.2, 2.6, 0x4c5840, 1.0], [-330, 9.5, 3.6, 0x66735f, 2.3], [-620, 17, 5, 0x86948a, 4.1]]) {
      const n = 520, L = 700 - x * 2.4, b = P.length / 3; for (let i = 0; i <= n; i++) { const z = (i / n * 2 - 1) * L, q = z / (-x / 175), h = y + amp * (.55 * s(q * .021 + k) + .35 * s(q * .067 + 2 * k) + .30 * s(q * .19 + 3 * k + s(q * .05)) + .22 * s(q * .53 + k) + .16 * s(q * 1.31 + 5 * k)); P.push(x, -4, z, x, h - 2.6, z); c.setHex(col); C.push(c.r * .8, c.g * .8, c.b * .8, c.r, c.g, c.b); if (i < n) { const a = b + i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); m.name = 'treeline'; this.outdoor.add(m);
  }
  /** glass panes of each room, joined into at most 8 bright panels, for the sheen on floors and polished tops */
  _windows() {
    const by = {}, blinds = []; for (const i of this.objects.values()) if (i.category === 'blind') blinds.push(i.box);
    for (const i of this.objects.values()) if (i.category === 'glass' && this.rooms[i.room] && !i.box.isEmpty()) {
      const s = i.box.getSize(V3()), c = i.box.getCenter(V3()), z = s.x > s.z; if (Math.min(s.x, s.z) > .06 || s.y < .2) continue; const b = i.box.clone().expandByScalar(.2), dim = blinds.some(q => q.intersectsBox(b)) ? .4 : 1;
      const R = this.rooms[i.room], list = by[this._open.has(i.room) ? 'open' + R.floor : i.room] ||= [], p = z ? c.z : c.x, u = z ? c.x : c.z, h = Math.max(s.x, s.z) / 2, o = list.find(o => o.z === z && Math.abs(o.p - p) < .12 && Math.abs(o.y0 - i.box.min.y) < .2 && Math.abs(o.y1 - i.box.max.y) < .2 && u - h < o.b + .5 && u + h > o.a - .5);
      if (o) { o.a = Math.min(o.a, u - h); o.b = Math.max(o.b, u + h); o.w += 2 * h * dim; } else list.push({ z, p, room: i.room, a: u - h, b: u + h, y0: i.box.min.y, y1: i.box.max.y, w: 2 * h * dim });
    }
    for (const r in this.winU) { const L = (by[this._open.has(r) && this.rooms[r] ? 'open' + this.rooms[r].floor : r] || []).sort((p, q) => q.w * (q.y1 - q.y0) - p.w * (p.y1 - p.y0)).slice(0, 8), U = this.winU[r], big = [...this.objects.values()].filter(i => i.room === r && i.category === 'furniture' && !i.box.isEmpty()).map(i => ({ b: i.box, s: i.box.getSize(V3()) })).filter(q => q.s.x * q.s.z > .45 && q.s.y > .3).filter(q => !(q.s.x < .8 && q.s.z < .8 && q.s.y > 1.2)).sort((p, q) => q.s.x * q.s.z * q.s.y - p.s.x * p.s.z * p.s.y).slice(0, 6); big.forEach((q, k) => { U.O.value[k].copy(q.b.min); U.Q.value[k].copy(q.b.max); if (r === 'FR') U.O.value[k].y += .12; }); [...this.objects.values()].filter(i => i.room === r && /_can_|sputnik/.test(i.name) && !i.box.isEmpty()).slice(0, 6).forEach((i, k) => { const c = i.box.getCenter(V3()); U.L.value[k].set(c.x, c.y - .02, c.z, 1); }); L.forEach((o, k) => { U.A.value[k].set(o.p, o.z ? 1 : 0, (o.a + o.b) / 2, (o.y0 + o.y1) / 2); U.B.value[k].set((o.b - o.a) / 2, (o.y1 - o.y0) / 2, o.w / (o.b - o.a) * ({ FR: 3.7, GS: 2.6, GT: 1.5, G8: 1.5 }[o.room] || 1), 0); }); }
  }
  /** soft warm pools on the flat ceilings round the recessed lights */
  _halos() {
    const by = {}; for (const i of this.objects.values()) { if (!/_can_/.test(i.name) || i.halo || !this.rooms[i.room] || /^(GT|T\d)/.test(i.room) || i.box.isEmpty()) continue; i.halo = 1; (by[i.room] ||= []).push(i.box); }
    if (!this._gtHalo && this.rooms.GT) { this._gtHalo = 1; const zr = -4.572, t = 2 / 3, L = []; for (const l of this.manifest.lights) if (l.room === 'GT' && l.position[1] < 10) { const [x, , z] = l.position; L.push({ p: V3(x, 11.866 - t * Math.abs(z - zr), z), n: V3(0, -1, z > zr ? -t : t).normalize() }); } if (L.length) by.GT = L; }      // the great room ceiling slopes 2 in 3 from a ridge along the middle
    for (const [room, L] of Object.entries(by)) {
      const R = .62, P = [], U = [], I = []; if (room !== 'GT') for (const b of L) { const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2, y = b.max.y - .006, k = P.length / 3; P.push(x - R, y, z - R, x + R, y, z - R, x + R, y, z + R, x - R, y, z + R); U.push(-1, -1, 1, -1, 1, 1, -1, 1); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      if (room === 'GT') for (const b of L) { const n = b.n, u = V3(1, 0, 0).addScaledVector(n, -n.x).normalize(), v = u.clone().cross(n), q = .85, k = P.length / 3; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = b.p.clone().addScaledVector(n, .008).addScaledVector(u, a * q).addScaledVector(v, c * q); P.push(p.x, p.y, p.z); U.push(a, c); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uL: this.lampLevels[room] ||= { value: 1 }, uK: this.u.uHalo, uSeen: this.u.uSeen }, vertexShader: 'varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform float uL,uK,uSeen; void main(){ float r=length(p), a=max(exp(-r*r*7.)-exp(-7.),0.)*.55+max(exp(-r*r*48.)-exp(-48.),0.)*.8; gl_FragColor=vec4(vec3(1.,.80,.55)*a*uL*uK*uSeen' + (room === 'TH' ? '*2.4' : '') + ',1.); }' }));
      m.name = room + ':halo'; m.renderOrder = 4; m.castShadow = m.receiveShadow = false; m.raycast = () => {}; this._group(room).add(m);
    }
  }
  _applyLamps() { for (const m of this._matCache.values()) if (m.userData.base) { const l = this.lampLevels[m.userData.room]?.value ?? 1; m.emissiveIntensity = /_pokertv$/.test(m.name) ? .55 : m.userData.base * .5 * (.02 + .98 * l); } }
  /** dim or switch the lamps of one room (0..1); affects baked light and visible bulbs */
  setRoomLights(room, level) { (this.lampLevels[room] ||= { value: 1 }).value = level; this._applyLamps(); this._probesStale?.add(room); this.dispatchEvent({ type: 'lights', room, level }); }
  toggleRoomLights(room = this.room) { if (room) this.setRoomLights(room, this.lampLevels[room]?.value > .5 ? 0 : 1); }

  // ------------------------------------------------------------------ mirrors, screens, fire
  _mirror(m, info) {
    const g = m.geometry, p = g.attributes.position; const c = info.box.getCenter(V3()); const a = V3().fromBufferAttribute(p, 0), n = V3().fromBufferAttribute(g.attributes.normal, 0).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), n); if (Math.abs(n.y) < .3) { const M = new THREE.Matrix4().lookAt(n, V3(), V3(0, 1, 0)); q.setFromRotationMatrix(M); }
    g.computeBoundingBox(); const ctr = g.boundingBox.getCenter(V3()); const iq = q.clone().invert(); const lg = g.clone(); lg.deleteAttribute('uv1'); lg.deleteAttribute('normal'); const P = new Float32Array(p.count * 3), v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(ctr).applyQuaternion(iq); P.set([v.x, v.y, v.z], i * 3); } lg.setAttribute('position', new THREE.BufferAttribute(P, 3)); lg.computeBoundingSphere();
    this.mirrors.push({ mesh: m, geo: lg, pos: ctr, quat: q, normal: n, room: info.room });
  }
  _updateMirror() {
    const cam = this.camera.position; let best = null, bd = 49; const f = V3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    for (const m of this.mirrors) { m.mesh.visible = true; if (!this.visibleRooms.has(m.room) || this.mode === 'orbit') continue; if (m.tv && (this.q.mirror < 512 || this.screens.get(m.tv)?.on)) continue; const d = m.pos.clone().sub(cam), l = d.lengthSq() * (m.tv ? 2 : 1); if (l < bd && d.dot(m.normal) < 0 && d.dot(f) > -.6) { bd = l; best = m; } }
    if (!this.reflector) { this.reflector = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: this.q.mirror, textureHeight: this.q.mirror, multisample: this.q.msaa, color: 0xeef2f1, clipBias: .001, shader: { ...Reflector.ReflectorShader, fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; void main(){ gl_FragColor=vec4(texture2DProj(tDiffuse,vUv).rgb*color,1.); }` } }); this.scene.add(this.reflector);
      // a dark TV screen shows a faint image: redraw it every third frame unless the view jumps (the old picture stays correctly placed on the glass meanwhile)
      const R = this.reflector, draw = R.onBeforeRender, lp = V3(1e9), lq = new THREE.Quaternion(); let last = null, age = 0;
      // drawn ahead of the picture, not from inside it: a nested render makes three.js look up every shader again, each frame
      R.onBeforeRender = () => {}; const see = new THREE.Frustum(), mx = new THREE.Matrix4(), ball = new THREE.Sphere();
      this._drawMirror = () => { const r = this.renderer, sc = this.scene, c = this.camera, b = this._mirrorNow; if (!R.visible) return; if (!R.geometry.boundingSphere) R.geometry.computeBoundingSphere(); if (!see.setFromProjectionMatrix(mx.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse.copy(c.matrixWorld).invert())).intersectsSphere(ball.copy(R.geometry.boundingSphere).applyMatrix4(R.matrixWorld))) return; if (b?.tv && b === last && ++age < (this._abForce ? 1 : 3) && c.position.distanceToSquared(lp) < .04 && c.quaternion.angleTo(lq) < .12) return; age = 0; last = b; lp.copy(c.position); lq.copy(c.quaternion); draw.call(R, r, sc, c); }; }
    this._mirrorNow = best; this.reflector.visible = !!best; if (best) { best.mesh.visible = false; const r = this.reflector, cv = best.tv ? Math.abs(best.pos.clone().sub(cam).normalize().dot(best.normal)) : 0, tv = .025 + .50 * Math.pow(1 - cv, 2.4); best.tv ? r.material.uniforms.color.value.setRGB(tv, tv * 1.01, tv * 1.03) : r.material.uniforms.color.value.set(0xeef2f1);      // a dark screen mirrors more the flatter you look at it
      r.geometry = best.geo; r.position.copy(best.pos); r.quaternion.copy(best.quat); r.updateMatrixWorld(); }
  }
  /** mirrored view of the floor you stand on, or of the pool: sampled, blurred by roughness, by floors and water */
  _updatePlanar() {
    const u = this.u, q = this.q.planar; u.uPl.value.x = 0; if (!q || this.mode === 'orbit') return; const cam = this.camera, room = this.room && this.rooms[this.room]; let y, water = false;
    if (room) y = room.y + .003; else { const P = this._poolBox ||= (() => { const b = new THREE.Box3(); this.root.traverse(o => { if (o.material?.name === 'poolwater' && o.geometry.boundingBox === null) o.geometry.computeBoundingBox(); if (o.material?.name === 'poolwater') { const s = o.geometry.boundingBox.getSize(V3()); if (s.x * s.z > 20) b.copy(o.geometry.boundingBox); } }); return b; })(); if (P.isEmpty() || !this.outdoor.visible && !this.visibleRooms.has('EXT') || P.distanceToPoint(cam.position) > 30 || cam.position.y < P.max.y + .1) return; y = P.max.y; water = true; }
    const f = V3(0, 0, -1).applyQuaternion(cam.quaternion); if (cam.position.y < y + .05 || Math.asin(clamp(f.y, -1, 1)) * 57.3 - cam.fov / 2 > 2) return;
    const sz = this.renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(64, Math.round(sz.x * q / 4) * 4), h = Math.max(64, Math.round(sz.y * q / 4) * 4); const rt = this._plRT ||= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: this.climb ? this.q.msaa : 0 /* switched on in the middle of a walk: same kind of target as the picture itself, so the graphics driver has nothing to prepare */ }); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    const v = this._plCam ||= new THREE.PerspectiveCamera(); v.fov = cam.fov; v.aspect = cam.aspect; v.near = cam.near; v.far = cam.far; v.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z); const up = V3(0, 1, 0).applyQuaternion(cam.quaternion); v.up.set(up.x, -up.y, up.z); v.lookAt(v.position.x + f.x, v.position.y - f.y, v.position.z + f.z); v.updateMatrixWorld(); v.updateProjectionMatrix();
    u.uPlM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(V3(0, 1, 0), -y - .004).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, k = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(k)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const hid = []; if (this.reflector?.visible) { this.reflector.visible = false; hid.push(this.reflector); } for (const m of this._waters) if (m.visible) { m.visible = false; hid.push(m); }
    // the reflection is blurred: parts with little surface (handles, plugs, screws, signs) never show in it, so they are not drawn
    for (const m of this._plSmall ||= (() => { const a = []; for (const g of Object.values(this.groups)) g.traverse(o => { if (o.isMesh && o.userData.area < (['EXT', 'SITE'].includes(o.userData.room) ? 12 : 1.5)) a.push(o); }); return a; })()) if (m.visible) { m.visible = false; hid.push(m); }
    if (water) for (const m of this._plRooms ||= (() => { const a = []; for (const g of Object.values(this.groups)) g.traverse(o => { if (o.isMesh && o.userData.area < 12 && !o.material.transparent) a.push(o); }); return a; })()) if (m.visible) { m.visible = false; hid.push(m); }
    const T = u.tPl.value; u.tPl.value = null; const r = this.renderer, old = r.getRenderTarget(), au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(this.scene, v); r.setRenderTarget(old); r.shadowMap.autoUpdate = au; for (const o of hid) o.visible = true; u.tPl.value = rt.texture; u.uPl.value.set(this._fx.planar ? .5 + .5 * this._fx.planar.k : 1, y);
  }
  _screen(m, info) {
    m.geometry.computeBoundingBox(); const p = m.geometry.attributes.position, uv = new Float32Array(p.count * 2); // 4 corners: right-bottom, left-bottom, left-top, right-top as seen from the front
    [[1, 0], [0, 0], [0, 1], [1, 1]].forEach((q, i) => { if (i < p.count) uv.set(q, i * 2); }); m.geometry.setAttribute('uvs', new THREE.BufferAttribute(uv, 2)); this.screens.set(info.name, { mesh: m, off: m.material, on: false, name: info.name, room: info.room });
  }
  /** Put a THREE.Texture (video, canvas, image) or null (built-in surf channel) on a TV. on=false turns it off. */
  setScreen(name, on = true, texture = null) {
    const s = this.screens.get(name); if (!s) return false; s.on = on; if (!on) s.mesh.material = s.off;
    else if (texture) { const g = s.mesh.geometry; g.setAttribute('uv', new THREE.BufferAttribute(g.attributes.uvs.array.slice(), 2)); texture.colorSpace = THREE.SRGBColorSpace; s.mesh.material = new THREE.MeshBasicMaterial({ map: texture }); }
    else s.mesh.material = this._tvMaterial();
    this.dispatchEvent({ type: 'screen', name, on }); return true;
  }
  _tvMaterial() { return this._tvMat ||= new THREE.ShaderMaterial({ uniforms: { ...this.u, uOn: { value: 1 } }, vertexShader: 'attribute vec2 uvs; varying vec2 vU; void main(){ vU=uvs; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SH.TV_FS }); }
  _flame(m) { m.visible = false; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, w = b.max.x - b.min.x; this.flame = new THREE.Mesh(new THREE.PlaneGeometry(w, .30), new THREE.ShaderMaterial({ uniforms: { ...this.u, uOn: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SH.FLAME_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); this.flame.position.set((b.min.x + b.max.x) / 2, b.min.y + .15, b.min.z - .02); this.flame.rotation.y = Math.PI; this.flame.name = 'flame'; this.flame.visible = this.time !== 'day'; m.parent.add(this.flame); }

  // ------------------------------------------------------------------ doors & elevator
  _doors() {
    for (const d of this.manifest.doors) { const o = this.objects.get(d.object); if (!o?.node) continue; const box = new THREE.Box3(V3(...d.min), V3(...d.max)); this.doors.set(d.object, { ...d, name: d.object, node: o.node, home: o.node.position.clone(), followers: d.followers.map(f => { const n = this.objects.get(f)?.node; return n && { n, home: n.position.clone() }; }).filter(Boolean), open: 0, target: 0, box, pinned: false, c: V3(...d.center), closet: d.rooms.some(r => this.rooms[r]?.kind === 'closet') }); }
    const E = this.manifest.elevator, cab = this.objects.get(E.object); this.elevator = { ...E, node: cab.node, y: 0, target: 0, floor: 0, moving: false, homeY: cab.node.position.y }; for (const o of this.objects.values()) if (o.dyn?.type === 'follow' && o.dyn.target === E.object) o.node && this.elevator.node.attach(o.node);
  }
  /** open / close / toggle a door by object name */
  setDoor(name, open) { const d = this.doors.get(name); if (!d) return false; if (d.elevator !== undefined && open && (this.elevator.moving || this.elevator.floor !== d.elevator)) { this.callElevator(d.elevator); d.pending = true; return true; } d.target = open === undefined ? +(d.target < .5) : +!!open; d.pinned = true; this.dispatchEvent({ type: 'door', name, open: !!d.target, rooms: d.rooms }); return true; }
  callElevator(floor) { const e = this.elevator; if (e.moving) { if (floor !== e.dest) { e.next = floor; e.hold = 3.5; } return; } e.next = undefined; for (const d of this.doors.values()) if (d.elevator !== undefined) d.target = 0; e.dest = floor; e.wait = .9; e.moving = floor !== e.floor; if (!e.moving) this._elevDoor(floor, 1); this.dispatchEvent({ type: 'elevator', floor, moving: e.moving }); }
  _elevDoor(f, open) { for (const d of this.doors.values()) if (d.elevator === f) { d.target = open; d.pinned = true; } }
  inElevator(p = this.player.pos) { const e = this.elevator; return Math.abs(p.x - e.x) < e.half[0] && Math.abs(p.z - e.z) < e.half[1] && p.y > -1 && p.y < 12; }
  _updateDoors(dt) {
    const p = this.player.pos, e = this.elevator; let moved = false;
    if (!e.moving && e.next !== undefined && (e.hold -= dt) < 0) this.callElevator(e.next);      // called while it was on its way elsewhere
    if (e.moving) { if (e.wait > 0) e.wait -= dt; else { const ty = e.floors[e.dest], dy = ty - e.y, st = Math.sign(dy) * Math.min(Math.abs(dy), dt * Math.min(1.6, .25 + Math.abs(dy) * 1.2)); e.y += st; if (this.inElevator()) { p.y += st; this.player.eyeY = null; } if (Math.abs(ty - e.y) < .004) { e.y = ty; e.floor = e.dest; e.moving = false; this._elevDoor(e.floor, 1); for (const d of this.doors.values()) d.pending = false; this.dispatchEvent({ type: 'elevator', floor: e.floor, moving: false }); } } e.node.position.y = e.homeY + e.y; }
    for (const d of this.doors.values()) {
      const dist = Math.hypot(d.c.x - p.x, d.c.z - p.z), near = Math.abs(d.min[1] - p.y) < 1.4 && this.mode !== 'orbit';
      if (this.autoDoors && !this.onRails && d.elevator === undefined && !d.closet) { const w = d.type === 'slide' ? .5 : 0; if (!d.pinned) d.target = near && dist < 1.55 + w ? 1 : (d.target && near && dist < 2.6 + w ? 1 : 0); }
      if (d.pinned && (dist > 5 || !near) && d.elevator === undefined) { d.pinned = false; }
      if (d.open !== d.target) { const s = dt * (d.type === 'slide' ? 1.5 : 1.9); d.open = d.target > d.open ? Math.min(d.target, d.open + s) : Math.max(d.target, d.open - s); const k = d.open * d.open * (3 - 2 * d.open); if (d.type === 'hinge') d.node.rotation.y = d.angle * D2R * k; else { const v = d.sv ||= V3(...d.slide); d.node.position.copy(d.home).addScaledVector(v, k); for (const f of d.followers) f.n.position.copy(f.home).addScaledVector(v, k); } if (d.rooms.includes('EXT')) moved = true; this._visDirty = true; }
    }
    if (moved ? this._doorSun = !this._doorSun : this._doorSunLate) this._shadowDirty = 1; this._doorSunLate = moved;      // every other frame while an outside door swings, and once when it stops
  }

  // ------------------------------------------------------------------ visibility
  _inside(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
  /** room id at a world position, or null when outdoors */
  roomAt(v) { let best = null, by = -1e9; for (const [k, r] of Object.entries(this.rooms)) if (v.y >= r.y - .35 && v.y < Math.max(r.top, r.y + 2.4) + .3 && r.y > by && this._inside(r.polygon, v.x, v.z)) { best = k; by = r.y; } if (!best && this.inElevator(v)) return 'ST' + clamp(Math.round((v.y - .5) / 3.048), 0, 3); return best; }
  _adjacency() { return this._adj ||= (() => { const a = {}; for (const [x, y] of this.manifest.links) { (a[x] ||= []).push([y]); (a[y] ||= []).push([x]); } for (const d of this.doors.values()) { const [x, y] = d.rooms; (a[x] ||= []).push([y, d]); (a[y] ||= []).push([x, d]); } return a; })(); }
  _findPanes() { const L = [], B = new Set([...this.objects.values()].filter(o => o.category === 'blind').map(o => o.room)); for (const o of this.objects.values()) if (o.category === 'glass' && this.rooms[o.room]) { const s = o.box.getSize(V3()), c = o.box.getCenter(V3()), n = s.x < s.z ? V3(1, 0, 0) : V3(0, 0, 1); const a = this.roomAt(c.clone().addScaledVector(n, .5)), b = this.roomAt(c.clone().addScaledVector(n, -.5)); if (a && b) continue; L.push({ room: o.room, c, s, n: a ? n.negate() : n, blind: B.has(o.room) }); } this._makeCards(L); return L; }
  // stand-ins for windows of rooms that are too far away or too oblique to be worth drawing
  _makeCards(L) {
    this._cards = {}; const by = {}; for (const w of L) (by[w.room] ||= []).push(w);
    for (const r in by) { const P = [], N = [], I = []; for (const { c, s, n } of by[r]) { const t = V3(-n.z, 0, n.x), hw = Math.max(s.x, s.z) / 2, hh = s.y / 2, k = P.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c.x + t.x * hw * a, c.y + hh * b, c.z + t.z * hw * a); N.push(n.x, 0, n.z); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const b = by[r][0].blind, m = this._cardMat[+b]; const q = new THREE.Mesh(g, m); q.visible = false; q.name = 'windows_' + r; this._cards[r] = q; this.scene.add(q); }
  }

  _flood(start) {
    const out = new Set(), M = this.manifest; if (!start) { // outdoors: rooms whose glass faces the camera (or whose outside door is open), plus what is openly connected to them
      const c = this.camera.position, W = this._panes ||= this._findPanes(), st = new Set(); for (const w of W) { const dx = c.x - w.c.x, dz = c.z - w.c.z, f = dx * w.n.x + dz * w.n.z, l = Math.hypot(dx, dz, c.y - w.c.y); if (f > (l > 14 ? .2 * l : 0) && l < (w.blind ? 32 : 60)) st.add(w.room); }
      for (const d of this.doors.values()) if (d.open > .001 && d.rooms.includes('EXT')) { const r = d.rooms.find(r => r !== 'EXT'); if (r) st.add(r); } const q = [...st]; while (q.length) { const r = q.pop(); out.add(r); for (const [n, d] of this._adjacency()[r] || []) if (!out.has(n) && n !== 'EXT' && (!d || d.open > .001)) { out.add(n); q.push(n); } }
      out.add('EXT').add('SITE'); if ([...out].some(r => r.startsWith('ST'))) out.add('STAIR').add('EL'); return out; }
    const pv = new Set(this.rooms[start].visible), adj = this._adjacency(); 
    const st = [start]; out.add(start); let ext = false; while (st.length) { const r = st.pop(); if (this.rooms[r]?.windows) ext = true; for (const [n, d] of adj[r] || []) { if (d && d.open <= .001) continue; if (n === 'EXT') { ext = true; continue; } if (n === 'EL') { out.add('EL'); continue; } if (!out.has(n) && pv.has(n)) { out.add(n); st.push(n); } } }
    if (out.has('GS') || out.has('OT') || out.has('H1')) out.add('OT').add('GS'); // double-height foyer
    if (out.has('GT')) out.add('H3').add('ST3'); else if (out.has('H3') && start.startsWith('H3')) out.add('GT'); // loft opening
    if (start.startsWith('ST') || [...out].some(r => r.startsWith('ST'))) out.add('STAIR').add('EL'); if (ext) out.add('EXT').add('SITE'); return out;
  }
  /** rooms whose outline is closer than d at this height: [[id, distance]], nearest first */
  _roomsNear(v, d) {
    const L = []; for (const [k, r] of Object.entries(this.rooms)) {
      if (v.y < r.y - .35 || v.y >= Math.max(r.top, r.y + 2.4) + .3) continue; const P = r.polygon, b = r._bb ||= P.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
      if (v.x < b[0] - d || v.x > b[2] + d || v.z < b[1] - d || v.z > b[3] + d) continue; let m = this._inside(P, v.x, v.z) ? 0 : 1e9;
      if (m) for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], ex = P[i][0] - ax, ez = P[i][1] - az, t = clamp(((v.x - ax) * ex + (v.z - az) * ez) / (ex * ex + ez * ez + 1e-9), 0, 1); m = Math.min(m, Math.hypot(v.x - ax - ex * t, v.z - az - ez * t)); }
      if (m < d) L.push([k, m]); }
    return L.sort((a, b) => a[1] - b[1]);
  }
  _visibility() {
    const cam = this.camera.position, walk = this.mode !== 'orbit'; let room = this.roomAt(cam);
    // room outlines end at the wall faces. Inside the thickness of a wall, in a doorway, one still belongs to the nearest room (not to the outdoors), and close to an opening the rooms on both sides are drawn
    const near = walk ? this._roomsNear(cam, .45) : []; if (!room && near.length && near[0][1] < .2) room = near.some(n => n[0] === this.room && n[1] < near[0][1] + .03) ? this.room : near[0][0];
    const adj = room ? this._adjacency()[room] || [] : [], also = near.filter(([n, q]) => n !== room && adj.some(([m, d]) => m === n && (!d || d.open > .001 || q < .25 && Math.hypot(d.c.x - cam.x, d.c.z - cam.z) < .8))).map(n => n[0]), ak = also.sort().join(); if (ak !== this._alsoKey) { this._alsoKey = ak; this._visDirty = true; } this._also = also;
    if (room !== this.room) { const from = this.room; this.room = room; this._visDirty = true; this.dispatchEvent({ type: 'roomchange', room, from, info: room ? this.rooms[room] : null }); }
    if (!room && this.mode !== 'orbit' && cam.distanceToSquared(this._vp ||= V3()) > .5) { this._vp.copy(cam); this._visDirty = true; } if (this.mode === 'orbit' && this.cutaway == null) this._visDirty = true;
    if (this._visDirty || !this.visibleRooms.size) { this._visDirty = false; this.visibleRooms = this.mode === 'orbit' && this.cutaway != null ? new Set(Object.keys(this.groups).filter(k => !(this.rooms[k.startsWith('D|') ? k.slice(2).split('|').find(r => this.rooms[r]) : k]?.floor > this.cutaway))) : this._flood(this.mode === 'orbit' ? null : room); for (const a of also) for (const k of this._flood(a)) this.visibleRooms.add(k); this._apply(this.visibleRooms); }
  }
  _apply(set) { this.dome.visible = set.has('EXT') || this.mode === 'orbit';      /* no strip of sky in the crack of a door between dark rooms */
    for (const k in this.groups) this.groups[k].visible = this._shows(set, k); this.outdoor.visible = set.has('SITE'); const c = this._cards; if (c) for (const r in c) c[r].visible = set.has('EXT') && !set.has(r) && this.mode !== 'orbit'; }

  // ------------------------------------------------------------------ movement
  /** teleport to a room id ('GT'), an exterior spawn ('pool'), or {position:[x,y,z], yaw, pitch} */
  teleport(t) {
    const E = this.manifest.exterior.spawns; const s = typeof t === 'string' ? (this.rooms[t]?.spawn || E[t]) : t; if (!s) return false; if (this.mode === 'orbit') this.setMode('walk'); this._lens(0); const p = this.player; p.pos.fromArray(s.position); p.vel.set(0, 0, 0); p.yaw = (s.yaw || 0) * D2R; p.pitch = (s.pitch ?? -4) * D2R; p.eyeY = null; if (this.mode === 'fly') p.pos.y += p.eye; this.fov = 68; this._place(0); this._visDirty = true; this._snapExp = true; this.dispatchEvent({ type: 'teleport', target: t }); return true;
  }
  /** 'walk' | 'fly' | 'orbit' (dollhouse view) */
  setMode(m) { this._lens(0);
    const p = this.player; if (m === this.mode) return; if (m === 'orbit') { this.orbit ||= { yaw: 215 * D2R, pitch: -32 * D2R, dist: 62, target: V3(20, 4, -4.6) }; this.orbitTime = this.preset; this._warmCut(); } if (this.mode === 'orbit') { this.setCutaway(null); this.fov = 68; }
    if (m === 'fly' && this.mode === 'walk') p.pos.y += p.eye; if (m === 'walk' && this.mode === 'fly') p.pos.y -= p.eye; this.mode = m; for (const n of this.neighbours) n.visible = m !== 'orbit'; this.u.uFlat.value = +(m === 'orbit'); this._shadowDirty = 1; p.vel.set(0, 0, 0); p.eyeY = null; this._visDirty = true; this._snapExp = true; this.dispatchEvent({ type: 'modechange', mode: m });
  }
  /** open floor plan of one storey (0-3) in orbit mode: roof, ceilings and all storeys above are taken off and the camera looks down on the rooms. null: the whole house again */
  setCutaway(f) {
    f ??= null; this._cutWant = f; if (f !== null && !this._clipReady) { this.dispatchEvent({ type: 'cutwait', floor: f }); this._warmCut().then(() => { if (this._cutWant === f && this.mode === 'orbit') this.setCutaway(f); }); return; }      // first the shaders, then roof and camera together
    const o = this.orbit, was = this.cutaway ?? null; this.cutaway = f; this._visDirty = true; if (this.cap) this.cap.visible = false;
    if (f === null) { this._clip([]); if (was !== null && this._whole) this._orbitTo = this._whole; this.dispatchEvent({ type: 'cutchange', floor: null }); return; }
    // the third storey covers only the street half; behind it the cut steps down so that the great room below lies open too
    const E = this.elevator.floors, y = E[f] + (f === 3 ? 1.62 : 2.1), y2 = f === 3 ? E[2] + 2.1 : y, X = f === 3 ? Math.max(...this.manifest.footprints[3].flat().map(p => p[0])) + .01 : 1e4;
    this._clip([new THREE.Plane(V3(0, -1, 0), y), new THREE.Plane(V3(0, -1, 0), y2), new THREE.Plane(V3(-1, 0, 0), X)]);
    // solid top on the cut walls: building outline minus the rooms
    const caps = this._caps ||= {}; if (!caps[f]) {
      const path = (P, T) => { const s = new T(); P.forEach(([x, z], i) => s[i ? 'lineTo' : 'moveTo'](x, -z)); return s; }, east = P => { const R = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], q = [X, a[1] + (b[1] - a[1]) * (X - a[0]) / (b[0] - a[0] || 1)]; if (a[0] >= X) { R.push(a); if (b[0] < X) R.push(q); } else if (b[0] >= X) R.push(q); }); return R; };
      const G = new THREE.Group(), top = (h, F, clip) => { const holes = Object.values(this.rooms).filter(r => r.floor === F || (r.top > h && r.y < h)).map(r => clip(r.polygon)).filter(P => P.length > 2); const g = new THREE.ShapeGeometry(this.manifest.footprints[F].map(P => { const S = path(clip(P), THREE.Shape); S.holes = holes.map(P => path(P, THREE.Path)); return S; })); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x20262a, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = h - .004; G.add(m); };
      top(y, f, P => P); if (f === 3) top(y2, 2, east); caps[f] = G; this.scene.add(G); G.updateMatrixWorld(true);
    }
    this.cap = caps[f]; this.cap.visible = true; if (was === null) this._whole = { yaw: o.yaw, pitch: o.pitch, dist: o.dist, target: o.target.clone() };
    const F = this.manifest.footprints[f === 3 ? 2 : f].flat(), x0 = Math.min(...F.map(p => p[0])), x1 = Math.max(...F.map(p => p[0])), z0 = Math.min(...F.map(p => p[1])), z1 = Math.max(...F.map(p => p[1])), a = this.camera.aspect, t = Math.tan(21 * D2R), tall = a < .9, L = (x1 - x0) / 2, W = (z1 - z0) / 2;      // street on the left and ocean on the right; on an upright phone the street is at the bottom
    this._orbitTo = { yaw: tall ? -Math.PI / 2 : 0, pitch: (tall ? -80 : -72) * D2R, dist: 1.14 * Math.max((tall ? W : L) / (t * a), (tall ? L : W) / t) + 1.5, target: V3((x0 + x1) / 2, E[f], (z0 + z1) / 2) }; this.dispatchEvent({ type: 'cutchange', floor: f });
  }
  _clip(P) {
    this.renderer.localClippingEnabled = P.length > 0; for (const m of this._matCache.values()) if (m.userData.room !== 'SITE') m.clippingPlanes = P;
  }
  // the sliced view needs its own version of every shader: built in the background, a few rooms at a time, before the cut is shown
  _warmCut() { return this._clipJob ||= this._clipWarm([0, 1, 2].map(() => new THREE.Plane(V3(0, -1, 0), 99))).then(() => { this._clipReady = true; }); }
  async _clipWarm(P) {
    const r = this.renderer, n0 = new Set(r.info.programs), nap = ms => new Promise(f => setTimeout(f, ms)); for (const g of Object.values(this.groups)) { const M = new Set(); g.traverse(o => { if (o.material && o.material.userData.room && o.material.userData.room !== 'SITE') M.add(o.material); }); if (!M.size) continue; const old = r.getRenderTarget(); r.localClippingEnabled = true; for (const m of M) m.clippingPlanes = P; r.setRenderTarget(this.composer.renderTarget1); r.compile(g, this.camera, this.scene); r.setRenderTarget(old); r.localClippingEnabled = false; for (const m of M) m.clippingPlanes = null; await nap(8); }
    while (r.info.programs.some(p => !p.isReady())) await nap(30); for (const p of r.info.programs) if (!n0.has(p)) { p.getUniforms(); await nap(0); }
  }
  look(dx, dy) { if (this.mode === 'orbit') { const o = this.orbit; this._orbitTo = null; o.yaw -= dx; o.pitch = clamp(o.pitch - dy, -1.52, -.03); return; } const p = this.player; p.yaw -= dx; p.pitch = clamp(p.pitch - dy, -1.5, 1.5); }
  zoom(k) { this._orbitTo = null; if (this.orbit) this.orbit.dist = clamp(this.orbit.dist * k, 6, 220); }
  pan(dx, dy) { this._orbitTo = null; const o = this.orbit, s = o.dist * .0012; o.target.x += (-Math.cos(o.yaw) * dx - Math.sin(o.yaw) * dy) * s; o.target.z += (Math.sin(o.yaw) * dx - Math.cos(o.yaw) * dy) * s; }
  /** vertical lens shift (fraction of the image height), as used for architectural photos: keeps walls upright */
  _lens(s) { const c = this.camera; if (!s && !c.view) return; c.view = s ? { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: -s, width: 1, height: 1 } : null; c.updateProjectionMatrix(); }
/** Put the camera anywhere (metres, degrees). It stays free of walls and gravity until setMode('walk') or teleport(). */
  setCamera({ position, yaw = 0, pitch = 0, fov = 68, shift = 0 }) { if (this.mode !== 'fly') this.setMode('fly'); const p = this.player; p.pos.fromArray(position); p.vel.set(0, 0, 0); p.yaw = yaw * D2R; p.pitch = pitch * D2R; p.eyeY = null; this.fov = fov; this._lens(shift); this._place(0); this._visDirty = true; this._snapExp = true; }
  _place(dt) {
    const p = this.player, c = this.camera; if (this.mode === 'orbit') { const o = this.orbit, g = this._orbitTo; if (g) { const k = 1 - Math.exp(-dt * 4.5), q = Math.atan2(Math.sin(g.yaw - o.yaw), Math.cos(g.yaw - o.yaw)); o.yaw += q * k; o.pitch += (g.pitch - o.pitch) * k; o.dist += (g.dist - o.dist) * k; o.target.lerp(g.target, k); if (Math.abs(q) + Math.abs(g.pitch - o.pitch) < .002 && Math.abs(g.dist - o.dist) < .02) this._orbitTo = null; } c.position.set(Math.sin(o.yaw) * Math.cos(o.pitch), -Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch)).multiplyScalar(o.dist).add(o.target); c.lookAt(o.target); if (c.fov !== 42) { c.fov = 42; c.updateProjectionMatrix(); } return; }
    if (c.fov !== this.fov) { c.fov = this.fov; c.updateProjectionMatrix(); } const ty = p.pos.y + (this.mode === 'fly' ? 0 : p.eye - (p.crouching && !this.seated ? p.crouchBy : 0)); p.eyeY = p.eyeY === null ? ty : (Math.abs(ty - p.eyeY) > .7 ? ty : p.eyeY + (ty - p.eyeY) * (1 - Math.exp(-dt * 16))); c.position.set(p.pos.x, p.eyeY, p.pos.z); c.rotation.set(p.pitch, p.yaw, 0);
  }
  _move(dt) {
    const p = this.player, i = this.input; const f = V3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), r = V3(-f.z, 0, f.x); const w = V3().addScaledVector(f, -i.z).addScaledVector(r, i.x); if (w.lengthSq() > 1) w.normalize();
    if (this.mode === 'fly') { const v = V3(0, 0, i.z).applyEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ')).addScaledVector(r, i.x); v.y += i.y; p.vel.lerp(v.multiplyScalar(i.run ? this.speed.flyFast : this.speed.fly), 1 - Math.exp(-dt * 9)); p.pos.addScaledVector(p.vel, dt); return; }
    if (i.crouch) p.crouching = true; else if (p.crouching && this._canStand()) p.crouching = false;
    const sp = p.crouching ? this.speed.crouch : i.run ? this.speed.run : this.speed.walk; const k = 1 - Math.exp(-dt * 12); p.vel.x += (w.x * sp - p.vel.x) * k; p.vel.z += (w.z * sp - p.vel.z) * k; const N = Math.ceil(dt / .012); for (let n = 0; n < N; n++) this._step(dt / N);
    if (p.pos.y < -12) this.teleport('street');
  }
  _canStand() { const p = this.player, T = this.collider.geometry.boundsTree, ray = this._upRay ||= new THREE.Ray(V3(), V3(0, 1, 0)), y = p.pos.y + .75; for (const [x, z] of [[0, 0], [.16, 0], [-.16, 0], [0, .16], [0, -.16]]) { ray.origin.set(p.pos.x + x, y, p.pos.z + z); if (T.raycastFirst(ray, THREE.DoubleSide, 0, p.height - .75)) return false; } return true; }
  /** a small hop, only when standing on something in walk mode */
  jump() { const p = this.player; if (this.mode !== 'walk' || !p.grounded || this.seated) return false; p.vel.y = 3; p.grounded = false; return true; }
  _step(dt) {
    const p = this.player, R = p.radius; p.vel.y = p.grounded ? -1.2 : p.vel.y - 9.8 * dt; p.pos.addScaledVector(p.vel, dt);
    const lift = .32, seg = this._seg ||= new THREE.Line3(), box = this._box ||= new THREE.Box3(), a = V3(), b = V3(); seg.start.set(p.pos.x, p.pos.y + R + lift, p.pos.z); seg.end.set(p.pos.x, p.pos.y + p.height - (p.crouching ? p.crouchBy : 0) - R, p.pos.z); box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(R);
    // walls: capsule raised by the step height
    this.collider.geometry.boundsTree.shapecast({ intersectsBounds: q => q.intersectsBox(box), intersectsTriangle: t => { const d = t.closestPointToSegment(seg, a, b); if (d < R) { const n = b.sub(a); if (d < 1e-6) return; n.normalize(); if (Math.abs(n.y) < .75) { n.y = 0; n.normalize(); } seg.start.addScaledVector(n, R - d); seg.end.addScaledVector(n, R - d); } } });
    for (const d of this.doors.values()) if (d.open < .45 && Math.abs(d.c.x - p.pos.x) < 3 && Math.abs(d.c.z - p.pos.z) < 3 && p.pos.y + 1.2 > d.min[1] && p.pos.y + .3 < d.max[1]) { const x = clamp(seg.start.x, d.min[0], d.max[0]), z = clamp(seg.start.z, d.min[2], d.max[2]); let nx = seg.start.x - x, nz = seg.start.z - z, l = Math.hypot(nx, nz); if (l < R && l > 1e-5) { seg.start.x += nx / l * (R - l); seg.start.z += nz / l * (R - l); } }
    p.pos.x = seg.start.x; p.pos.z = seg.start.z; if (seg.start.y < p.pos.y + R + lift - .02 && p.vel.y > 0) p.vel.y = 0;
    // ground: five short rays, highest walkable hit within step height
    const T = this.collider.geometry.boundsTree, ray = this._ray ||= new THREE.Ray(V3(), V3(0, -1, 0)); let g = -1e9; const top = p.pos.y + .62; for (const [ox, oz] of [[0, 0], [.13, 0], [-.13, 0], [0, .13], [0, -.13]]) { ray.origin.set(p.pos.x + ox, top, p.pos.z + oz); const h = T.raycastFirst(ray, THREE.DoubleSide, 0, 30); if (h && Math.abs(h.face.normal.y) > .55) g = Math.max(g, h.point.y); }
    if (this.inElevator()) { const y = this.elevator.y; if (Math.abs(p.pos.y - y) < 1.2 || p.pos.y < y) g = y; }
    const dy = p.pos.y - g; if (dy <= (p.grounded ? .34 : .02) && p.vel.y <= 0) { p.pos.y = g; p.grounded = true; p.vel.y = 0; } else p.grounded = false;
  }

  // ------------------------------------------------------------------ interaction
  /** pick the object under normalised device coords (default: screen centre) */
  pick(x = 0, y = 0, far = 60) {
    const rc = this._rc ||= new THREE.Raycaster(); this.camera.updateMatrixWorld(); rc.setFromCamera(new THREE.Vector2(x, y), this.camera); const ray = rc.ray, L = [], at = V3(), bx = new THREE.Box3();
    for (const o of this.objects.values()) { // boxes first, then only the triangles of plausible objects
      if (o.category === 'glass' || !this.groups[o.group]?.visible) continue; if (o.node) { const e = o.node.matrixWorld.elements, c = o._bxAt; if (!c || c[0] !== e[12] || c[1] !== e[13] || c[2] !== e[14] || c[3] !== e[0]) { (o._bx ||= new THREE.Box3()).setFromObject(o.node); o._bxAt = [e[12], e[13], e[14], e[0]]; } bx.copy(o._bx); } else bx.copy(o.box); if (bx.containsPoint(ray.origin)) L.push([0, o]); else if (ray.intersectBox(bx, at)) { const d = at.distanceTo(ray.origin); if (d < far) L.push([d, o]); }
    }
    L.sort((a, b) => a[0] - b[0]); let best = far, hit = null; const A = V3(), B = V3(), C = V3(), lr = new THREE.Ray(), im = new THREE.Matrix4();
    for (const [d, o] of L) { if (d > best) break; for (const part of o.parts) { const { mesh, start, count } = part; if (!mesh || !mesh.geometry.index) continue; mesh.updateWorldMatrix(true, false); lr.copy(ray).applyMatrix4(im.copy(mesh.matrixWorld).invert()); const P = mesh.geometry.attributes.position.array, I = mesh.geometry.index.array, { x: ox, y: oy, z: oz } = lr.origin, { x: dx, y: dy, z: dz } = lr.direction; let near = best, at3 = -1; const BX = count > 600 ? this._blocks(part) : null, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
      for (let k = start, n = start + count; k < n; k += 3) {
        if (BX && (k - start) % 384 === 0) { const j = (k - start) / 64, x1 = (BX[j] - ox) * ix, x2 = (BX[j + 3] - ox) * ix, y1 = (BX[j + 1] - oy) * iy, y2 = (BX[j + 4] - oy) * iy, z1 = (BX[j + 2] - oz) * iz, z2 = (BX[j + 5] - oz) * iz, t0 = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), t1 = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2)); if (t1 < 0 || t0 > t1 || t0 > near) { k += 381; continue; } } // Moeller-Trumbore on the raw arrays (nodes only move and turn, so distances are the same in local space)
        const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], e1x = P[b] - ax, e1y = P[b + 1] - ay, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay, e2z = P[c + 2] - az, px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-12 && det < 1e-12) continue;
        const q = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * q; if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * q; if (t > 0 && t < near) { near = t; at3 = k; }
      }
      if (at3 >= 0) { best = near; const Q = mesh.geometry.attributes.position; A.fromBufferAttribute(Q, I[at3]); B.fromBufferAttribute(Q, I[at3 + 1]); C.fromBufferAttribute(Q, I[at3 + 2]); hit = { object: o, name: o.name, room: o.room, distance: near, point: lr.at(near, V3()).applyMatrix4(mesh.matrixWorld), normal: new THREE.Triangle(A, B, C).getNormal(V3()).transformDirection(mesh.matrixWorld) }; } } }
    return hit;
  }
  // boxes round every 128 triangles of a part, made on first use, so that pointing at something tests a few hundred triangles and not all of them
  _blocks(p) {
    if (p.bx?.mesh === p.mesh) return p.bx.B; const P = p.mesh.geometry.attributes.position.array, I = p.mesh.geometry.index.array, B = new Float32Array(Math.ceil(p.count / 384) * 6);
    for (let j = 0, k = p.start, end = p.start + p.count; k < end; j += 6, k += 384) { let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9; for (let i = k, n = Math.min(end, k + 384); i < n; i++) { const q = I[i] * 3, x = P[q], y = P[q + 1], z = P[q + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; } B[j] = a - 1e-3; B[j + 1] = b - 1e-3; B[j + 2] = c - 1e-3; B[j + 3] = d + 1e-3; B[j + 4] = e + 1e-3; B[j + 5] = f + 1e-3; }
    p.bx = { mesh: p.mesh, B }; return B;
  }
  /** what a click at (x,y) would do: {action, label, run} or null */
  interaction(x = 0, y = 0) {
    const far = this.mode === 'orbit' ? 0 : 3.4; if (!far) return null; const h = this.pick(x, y, far); if (!h?.object) return null; const o = h.object, d = this.doors.get(o.name) || (o.dyn?.type === 'follow' && this.doors.get(o.dyn.target));
    if (d) { if (d.elevator !== undefined) return { action: 'elevator', label: this.elevator.floor === d.elevator && !this.elevator.moving ? (d.target ? 'Close elevator' : 'Open elevator') : 'Call elevator', run: () => this.setDoor(d.name) }; return { action: 'door', label: d.target ? 'Close door' : 'Open door', run: () => this.setDoor(d.name) }; }
    { const f = /^elev_frame(\d)$/.exec(o.name); if (f) { const e = this.elevator, n = +f[1]; if (e.moving && (e.dest === n || e.next === n)) return { action: 'elevator', label: 'Elevator is coming', run: () => {} }; const here = !e.moving && e.floor === n, dd = [...this.doors.values()].find(q => q.elevator === n); return { action: 'elevator', label: here ? (dd?.target ? 'Close elevator' : 'Open elevator') : 'Call elevator', run: () => here ? this.setDoor(dd.name) : this.callElevator(n) }; } }
    if (o.category === 'elevator') return { action: 'elevator-panel', label: 'Choose floor', run: () => this.dispatchEvent({ type: 'elevatorpanel' }) };
    if (o.category === 'electronics') { const s = this.screens.get(o.name); if (s) return { action: 'tv', label: s.on ? 'Turn TV off' : 'Turn TV on', run: () => this.setScreen(o.name, !s.on) }; }
    if (/switches|sconce|lamp|_can_|fan|sputnik/.test(o.name) && this.rooms[o.room]) return { action: 'lights', label: this.lampLevels[o.room].value > .5 ? 'Lights off' : 'Lights on', run: () => this.toggleRoomLights(o.room) };
    if (/fireplace|flame/.test(o.name) && this.flame) return { action: 'fire', label: this.flame.visible ? 'Fire off' : 'Light fire', run: () => { this.flame.visible = !this.flame.visible; this._fireSet = true; } };
    const seat = this._seatFor(o.name, h.point); if (seat) return { action: 'sit', label: 'Sit', run: () => this.sit(seat) };
    return null;
  }
  _seatFor(n, p) { let b = null, bd = 9; const all = this._seats ||= [...Object.values(this.rooms).flatMap(r => r.seats), ...this.manifest.exterior.seats]; for (const s of all) if (s.object === n) { const d = p.distanceTo(V3(...s.position)); if (d < bd) { bd = d; b = s; } } return b; }
  sit(s) { const p = this.player; this.seated = { back: p.pos.clone() }; p.pos.set(s.position[0], s.position[1] - .95, s.position[2]); p.yaw = (s.yaw + 180) * D2R; p.pitch = -.04; p.eyeY = null; p.vel.set(0, 0, 0); this.dispatchEvent({ type: 'sit', seat: s }); }
  stand() { if (this.seated) { this.player.pos.copy(this.seated.back); this.seated = null; this.player.eyeY = null; this.dispatchEvent({ type: 'stand' }); } }
  /** detach a merged object into its own Object3D so it can be moved, animated or hidden */
  extract(name) {
    const o = this.objects.get(name); if (!o) return null; if (o.node) return o.node; const G = new THREE.Group(); G.name = name; G.userData.object = name; const c = o.box.getCenter(V3()); c.y = o.box.min.y; G.position.copy(c);
    for (const p of o.parts) { const s = p.mesh.geometry, idx = s.index.array, map = new Map(), I = []; for (let k = p.start; k < p.start + p.count; k++) { const v = idx[k]; let n = map.get(v); if (n === undefined) map.set(v, n = map.size); I.push(n); idx[k] = 0; } s.index.needsUpdate = true; const sc = this._casters?.get(p.mesh); if (sc) { sc.g.index.array.fill(0, sc.at + p.start, sc.at + p.start + p.count); sc.g.index.needsUpdate = true; } const g = new THREE.BufferGeometry(); const A = { position: 3, normal: 3, uv: 2, uv1: 2 }; for (const [k, z] of Object.entries(A)) { const a = s.attributes[k]; if (!a) continue; const out = new Float32Array(map.size * z); for (const [v, n] of map) for (let j = 0; j < z; j++) out[n * z + j] = a.getComponent(v, j) - (k === 'position' ? c.getComponent(j) : 0); g.setAttribute(k, new THREE.BufferAttribute(out, z)); } g.setIndex(I); const m = new THREE.Mesh(g, p.mesh.material); m.castShadow = m.receiveShadow = true; m.userData = { room: o.room, items: [{ info: o, part: { start: 0, count: I.length } }] }; G.add(m); }
    this._group(o.room).add(G); this._shadowDirty = 1; if (this.seen) this.seen.on = false; /* the table knows only the furnished house */ G.updateMatrixWorld(true); o.parts = G.children.map(m => ({ mesh: m, start: 0, count: m.geometry.index.count })); o.node = G; return G;
  }
  find(q) { const f = typeof q === 'function' ? q : o => Object.entries(q).every(([k, v]) => v instanceof RegExp ? v.test(o[k]) : o[k] === v); return [...this.objects.values()].filter(f); }

  // ------------------------------------------------------------------ frame
  _post() { const r = this.renderer, up = this.climb, F = this._fx = {}, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.msaa }); this.composer = new FrameSteps(r, rt); const main = new RenderPass(this.scene, this.camera), draw = main.render; main.render = (...a) => { const off = this._off ||= []; off.length = 0; for (const m of this.seen?.hidden(this.camera.position) || []) if (m.visible) { m.visible = false; off.push(m); } try { draw.apply(main, a); } finally { for (const m of off) m.visible = true; } }; this.composer.addPass(main); if (this.q.ao || up) { if (this.q.ao) rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.composer.addPass(this.ao = new AOPass(this.camera, { scale: this.q.ao || QUALITY.medium.ao, radius: .26, strength: .85 })); if (!this.q.ao) F.ao = { k: 0, to: 0, set: k => { if (!!k !== !!rt.depthTexture) { rt.depthTexture?.dispose(); rt.dispose(); rt.depthTexture = k ? new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType) : null; } this.ao.enabled = k > 0; this.ao.u.uStr.value = .85 * k; } }; } if (this.q.bloom || up) { this.composer.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .05, .45, 1.8)); if (!this.q.bloom) F.bloom = { k: 0, to: 0, set: k => { this.bloom.enabled = k > 0; this.bloom.strength = .05 * k; } }; } if (up && !this.q.planar) F.planar = { k: 0, to: 0, set: k => { this.q.planar = k > 0 ? QUALITY.medium.planar : 0; } }; for (const f of Object.values(F)) f.set(0); const op = new OutputPass(); op.uniforms.uGrade = this.u.uGrade; op.material.uniforms.uGrade = this.u.uGrade; op.uniforms.uSat = op.material.uniforms.uSat = this.u.uSat; op.uniforms.uFilm = op.material.uniforms.uFilm = this.u.uFilm; this.composer.addPass(op); if (this.q.msaa) this.composer.addPass(new EdgePass()); }
  /** the steps of detail on this screen: [picture resolution, effects switched on], level 0 = the chosen quality */
  _steps() {
    const d = devicePixelRatio, q = this.q, base = Math.max(Math.min(d, q.ratio), q.min || 0), floor = d >= 1.5 ? Math.min(1, base) : base * .5, top = Math.min(d, 2), low = [], up = [];
    for (let r = base; r > floor * 1.01;) { r = Math.max(floor, r * .84); low.unshift([r, 0]); } let r = base; if (this.climb) { while (r < top * .97) { r = Math.min(top, r * 1.16); up.push([r, 0]); } for (let i = 1; i <= Object.keys(this._fx).length; i++) up.push([r, i]); } up.length = Math.min(up.length, this.climbMax);
    return { min: -low.length, max: up.length, at: l => l < 0 ? low[low.length + l] : l ? up[l - 1] : [base, 0] };
  }
  resize() {
    const c = this.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight, S = this._steps(), P = this._pace ||= new Pace(S.min, S.max); if (P.min !== S.min || P.max !== S.max) P.range(S.min, S.max); this.level = P.level; const [pr, fx] = S.at(P.level); Object.values(this._fx).forEach((f, i) => { f.to = +(i < fx); });
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dispatchEvent({ type: 'detail', ...this.detail });
  }
  /** what is being drawn now: level (0 = the chosen quality), picture resolution, screen resolution, effects */
  get detail() { const on = (k, own) => this._fx[k] ? !!this._fx[k].to : !!own; return { level: this.level, ratio: this.renderer.getPixelRatio(), screen: devicePixelRatio, shadows: on('ao', this.q.ao), glow: on('bloom', this.q.bloom), reflections: on('planar', this.q.planar) }; }
  /** register fn(dt, t) to run each frame; returns an unregister function */
  onUpdate(fn) { this.updates.add(fn); return () => this.updates.delete(fn); }
  start() { this.renderer.setAnimationLoop(() => this.frame()); }
  stop() { this.renderer.setAnimationLoop(null); }
  // keep motion smooth by trading detail, and use what the device has to spare (pace.js)
  _adapt(ms) { const P = this._pace; if (document.hidden) { P.reset(); return; } if (P.tick(ms)) this.resize(); }
  /** effects that come and go with the level fade, so that nothing pops */
  _fade(dt) { for (const f of Object.values(this._fx)) if (f.k !== f.to) { f.k = f.to > f.k ? Math.min(1, f.k + dt / .9) : Math.max(0, f.k - dt / .4); f.set(f.k); } }
  frame(fixed) { const t0 = performance.now(); this._frame(fixed); if (this.adaptive && fixed === undefined) { const e = performance.now(); this._watchMemory(t0 - (this._t0 ?? t0), this._w0 ?? 0); this._t0 = t0; this._w0 = e - t0; } }
  _frame(fixed) {
    this.timer.update(); const raw = this.timer.getDelta(), dt = fixed ?? Math.min(raw, .1); if (this.adaptive && fixed === undefined) this._adapt(raw * 1000); this._fade(dt); this.u.uTime.value += dt; this.renderer.info.reset();
    if (this.mode !== 'orbit' && !this.seated) this._move(dt); if (this.seated && (this.input.x || this.input.z)) this.stand(); this._updateDoors(dt); this._place(dt); this.camera.updateMatrixWorld();
    for (const f of this.fans) if (this.visibleRooms.has(f.room)) f.node.rotation.y += dt * f.dyn.speed; for (const f of this.updates) f(dt, this.u.uTime.value); this.scene.updateMatrixWorld();
    this._visibility(); this._light(dt); if (this._shadowDirty) { this._shadowDirty--; const v = this._saveVis(); this._showOnly(new Set(Object.keys(this.groups))); this.renderer.shadowMap.needsUpdate = true; this.sun.shadow.needsUpdate = true; const rt = this._srt ||= new THREE.WebGLRenderTarget(4, 4); const l = this.camera.clone(); l.layers.enable(31); l.far = .07; l.updateProjectionMatrix(); this.renderer.setRenderTarget(rt); this.renderer.render(this.scene, l); this.renderer.setRenderTarget(null); this._restoreVis(v); }
    this._probeStep(1); this._updateMirror(); this._updatePlanar(); if (this.reflector.visible) this._drawMirror(); this.composer.render(dt);
  }
  /** how far the camera stands under a low deck or porch roof, 0..1 (the eye adapts to the shade there) */
  _cover() {
    const c = this.camera.position, at = this._coverAt ||= V3(1e9, 0, 0); if (!this.collider) return 0; if (c.distanceToSquared(at) < .04) return this._coverN; at.copy(c);
    const T = this.collider.geometry.boundsTree, R = this._coverRay ||= new THREE.Ray(V3(), V3(0, 1, 0)); let n = 0; for (const [x, z] of [[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9]]) { R.origin.set(c.x + x, c.y, c.z + z); if (T.raycastFirst(R, THREE.DoubleSide, 0, 2.1)) n++; }
    return this._coverN = n / 5;
  }
  /** by day a window seen from outside is a dark mirror, from inside it is clear */
  _tintGlass(k) { this._paneK = k; for (const m of this._matCache.values()) if (/(^|[^a-z])glass$/.test(m.name)) { const o = m.userData.clear ||= { o: m.opacity, c: m.color.clone() }; m.opacity = o.o + (.66 - o.o) * k; m.color.copy(o.c).lerp(new THREE.Color(.045, .06, .066), k); } }
  _light(dt) { const p = this.preset, room = this.room, inside = !!room && this.mode !== 'orbit'; const pk = inside || !p.pane ? 0 : Math.min(1, p.pane[1] / 4); if (this._paneK !== pk) { const o = this._paneK, n = o === undefined || this._snapExp ? pk : o + (pk - o) * (1 - Math.exp(-dt * 2.2)); this._tintGlass(Math.abs(n - pk) < .01 ? pk : n); } if (p.sunAt && !this._sunFixed && this._sunIn !== (inside ? p.sunAt[room] ? room : 'in' : 'out')) { const to = inside ? p.sunAt[room] ? room : 'in' : 'out'; if (this._sunTo(...p.sunAt[to], inside && p.sunIndoors || p.sun, !this._snapExp && this._sunIn !== undefined && this.mode !== 'orbit')) this._sunIn = to; } if (this._sunK < 1) { this._sunK = this._snapExp ? 1 : Math.min(1, this._sunK + dt / SUN_FADE); this._sunMix(); } if (this._sunK < 1 || this._shadowDirty) this._sunRest = 0; else if ((this._sunRest += dt) > 10) { const o = this._suns[+(this.sun === this._suns[0])]; if (o.shadow.map.width > 1) { o.shadow.map.dispose(); this._shadowMap(o.shadow, 1); o.shadow.needsUpdate = false; } } let e = inside ? p.exp[0] : p.exp[1] + ((p.exp[2] ?? p.exp[1]) - p.exp[1]) * clamp((8 - this.camera.position.x) / 14, 0, 1); if (this.mode === 'orbit' && this.cutaway != null) e = p.exp[1] * .6 + p.exp[0] * .4; if (!inside && this.mode !== 'orbit') e *= 1 + (p.cover ?? 0) * this._cover(); e *= this.exposureBias; this.exposure = this._snapExp ? e : this.exposure + (e - this.exposure) * (1 - Math.exp(-dt * 2.2)); const k = this._snapExp ? 1 : 1 - Math.exp(-dt * 2.2), seen = inside ? 1 : this.mode === 'orbit' && this.cutaway != null ? 1 : p.room.seen; this.u.uSeen.value += (seen - this.u.uSeen.value) * k; this._gainRoom = room; { const D = this.u.uDOut.value, S = p.shade || p.dOut, f = inside ? 0 : clamp((8 - this.camera.position.x) / 14, 0, 1); D.set(...[0, 1, 2].map(i => { const t = (p.dOut[i] + (S[i] - p.dOut[i]) * f) * (inside ? (p.view ?? 1) * (LOOKS[this.lookName].view ?? 1) : 1), a = D.getComponent(i); return a + (t - a) * k; })); } this.u.uOutK.value += ((inside ? (p.view ?? 1) * (LOOKS[this.lookName].view ?? 1) : 1 + (p.street ?? 0) * clamp((8 - this.camera.position.x) / 14, 0, 1)) - this.u.uOutK.value) * k; this.u.uSat.value += ((inside ? 1.05 : 1.08) - this.u.uSat.value) * k; this._applyGains(room, k); this._snapExp = false; this.renderer.toneMappingExposure = this.exposure; }
  get _waters() { return this._waterList ||= (() => { const a = []; this.root.traverse(o => o.material?.name === 'poolwater' && a.push(o)); return a; })(); }
  _probeStep(n) {
    if (n === 1 && this._job) { if (this._job.next().done) this._job = null; return; }
    const s = this._probesStale; if (!s?.size && !this._job) return; const want = []; if (n > 1 && this._job) { for (const _ of this._job); this._job = null; }
    if (n > 1 && s.has('EXT')) want.push('EXT'); if (this.room && s.has(this.room)) want.push(this.room); if (n === 1 && s.has('EXT')) want.push('EXT'); for (const r of this.visibleRooms) if (r !== this.room && s.has(r) && this.rooms[r]) want.push(r);
    if (!want.length && (this._idle = (this._idle ?? 0) + 1) > 20) { this._idle = 0; const near = this.room && this.rooms[this.room].visible.find(r => s.has(r)); if (near) want.push(near); }
    if (n > 1) for (const r of want.slice(0, n)) { this._captureProbe(r); s.delete(r); } else if (want.length) { s.delete(want[0]); this._job = this._probeSlices(want[0]); this._job.next(); }
  }
  /** finish all pending work for the current view (used for screenshots) */
  settle(k = 4) { for (let i = 0; i < k; i++) { this.frame(.016); this._probeStep(99); } this._snapExp = true; this.frame(.016); }
}
export { THREE };
