/**
 * Guided tour: the camera rides on rails through the whole house and starts over at the end. The track (assets/tour.json) is made by source/tools/tour.py.
 *   const tour = attachTour(house, controls, { onChange: active => {} });
 *   await tour.start();  tour.stop();  tour.toggle();  tour.active;  tour.time = 57;  tour.length;  tour.chapters   // [[seconds, label], …]
 * It ends by itself as soon as the visitor presses a walking key or Esc, clicks or touches the picture, picks a room or another mode. The visitor then stands at that spot (or hovers there, high above ground).
 */
const KEYS = /^(Key[WASDQFET]|Arrow(Up|Down|Left|Right)|Space|Escape|Shift(Left|Right)|Control(Left|Right))$/, D2R = Math.PI / 180;
export function attachTour(house, controls, { url = 'assets/tour.json', onChange = () => {} } = {}) {
  const canvas = house.renderer.domElement, ac = new AbortController(), on = (t, e, f, o = {}) => t.addEventListener(e, f, { signal: ac.signal, ...o }), at = [0, 0, 0, 0, 0]; let K = null, want = [], awake = null, busy = false, wanted = false;
  const T = {
    active: false, time: 0, length: 0, chapters: [],
    async start(time = 0) {
      if (T.active) return; wanted = true; K ||= await load(); if (!wanted || T.active) return; house.stand(); controls.unlock(); controls.enabled = false; T.time = time; T.active = house.onRails = true;
      for (const d of house.doors.values()) if (d.elevator === undefined && !d.closet) { d.target = 0; d.pinned = false; } want = K.doors.map(() => false);
      busy = true; put(); house.setCamera({ position: at.slice(0, 3), yaw: at[3], pitch: at[4] }); busy = false; onChange(true);
      navigator.wakeLock?.request('screen').then(l => { if (T.active) awake = l; else l.release(); }).catch(() => {});
    },
    stop() { wanted = false; if (!T.active) return; const p = house.player, low = !flying() || p.pos.y < 4.5 && p.pos.x < -2; end(); if (low) house.setMode('walk'); },
    toggle() { return T.active || wanted ? T.stop() : T.start(); },
    dispose() { T.stop(); ac.abort(); off(); }
  };
  async function load() { const r = await fetch(new URL(url, document.baseURI)); if (!r.ok) throw new Error('tour ' + r.status); const j = await r.json(), n = j.d[0].length + 1, a = j.first.map((v, k) => { const o = new Float64Array(n); o[0] = v; for (let i = 1; i < n; i++) o[i] = o[i - 1] + j.d[k][i - 1]; return o; }); T.length = (n - 1) / j.hz; T.chapters = j.chapters; return { ...j, n, a, turn: Math.round((a[3][n - 1] - a[3][0]) / 7200) * 7200 }; }
  const flying = () => K.air.some(([a, b]) => T.time >= a && T.time <= b);
  /** uniform cubic B-spline through the samples: position, turning and tilting all start and stop softly. The last sample is the first one again, whole turns apart */
  function put() {
    const u = T.time * K.hz, i = Math.floor(u), f = u - i, m = K.n - 1, w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6];
    for (let k = 0; k < 5; k++) { let s = 0; for (let j = 0; j < 4; j++) { const q = i + j - 1, r = (q % m + m) % m; s += w[j] * (K.a[k][r] + (k === 3 ? Math.floor(q / m) * K.turn : 0)); } at[k] = s / (k < 3 ? 1000 : 20); } at[1] += house.player.eye;
  }
  function end() { T.active = house.onRails = wanted = false; controls.enabled = true; for (const d of house.doors.values()) if (d.elevator === undefined) d.pinned = false; awake?.release().catch(() => {}); awake = null; onChange(false); }
  const off = house.onUpdate(dt => {
    if (!T.active) return; T.time = (T.time + dt) % T.length; put(); const p = house.player; p.pos.set(at[0], at[1], at[2]); p.vel.set(0, 0, 0); p.yaw = at[3] * D2R; p.pitch = at[4] * D2R;
    const open = new Map(); K.doors.forEach(([name, a, b]) => open.set(name, open.get(name) || T.time >= a && T.time < b)); K.doors.forEach(([name], i) => { const o = open.get(name); if (want[i] !== o) { want[i] = o; if (house.doors.get(name).target !== +o) house.setDoor(name, o); } });
  });
  on(house, 'teleport', () => { if (T.active && !busy) { end(); house.setMode('walk'); } }); on(house, 'modechange', () => { if (T.active && !busy && house.mode !== 'fly') end(); });
  on(window, 'keydown', e => { if (T.active && KEYS.test(e.code) && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !(e.target.tagName === 'BUTTON' && e.code === 'Space')) { T.stop(); if (e.code === 'KeyF') e.stopImmediatePropagation(); } }, { capture: true });      // the same key press already walks
  on(window, 'pointerdown', e => { if (T.active && e.target === canvas) { e.preventDefault(); e.stopImmediatePropagation(); T.stop(); } }, { capture: true });      // this touch only ends the tour
  on(document, 'visibilitychange', () => { if (T.active && !document.hidden) navigator.wakeLock?.request('screen').then(l => { if (T.active) awake = l; else l.release(); }).catch(() => {}); });
  return T;
}
