/**
 * Guided tour: the camera flies once round the deck, in below the roof and over it, and starts over at the end; the deck roof comes and goes on the way. The path is made by site/tourplan.py.
 *   const tour = attachTour(house, controls, { onChange: active => {} });
 *   await tour.start();  tour.stop();  tour.toggle();  tour.active;  tour.time = 57;  tour.length
 * It ends by itself when the visitor presses a walking key or Esc, clicks or touches the picture, or picks another mode; the visitor then flies on from that spot (or stands there, if walking was chosen before).
 */
import { TOUR, FT } from './config.js';
const KEYS = /^(Key[WASDQFE]|Arrow(Up|Down|Left|Right)|Space|Escape|Shift(Left|Right)|Control(Left|Right))$/;
export function attachTour(house, controls, { onChange = () => {} } = {}) {
  const canvas = house.renderer.domElement, ac = new AbortController(), on = (t, e, f, o = {}) => t.addEventListener(e, f, { signal: ac.signal, ...o }), K = TOUR.path, n = K.length, L = TOUR.length, at = new Float64Array(6); let busy = false, awake = null, last = 0;
  /** closed cubic Hermite spline through the points at their times: camera (0..2) and the point looked at (3..5), feet, drawing axes */
  const T0 = i => K[((i % n) + n) % n][0] + Math.floor(i / n) * L, P = (i, k) => K[((i % n) + n) % n][k + 1], slope = (i, k) => { const a = (P(i, k) - P(i - 1, k)) / (T0(i) - T0(i - 1)), b = (P(i + 1, k) - P(i, k)) / (T0(i + 1) - T0(i)), ha = T0(i) - T0(i - 1), hb = T0(i + 1) - T0(i); return (a * hb + b * ha) / (ha + hb); };
  function sample(t, o = at) { let i = 0; while (i < n - 1 && K[i + 1][0] <= t) i++; const h = T0(i + 1) - T0(i), u = (t - T0(i)) / h, u2 = u * u, u3 = u2 * u; for (let k = 0; k < 6; k++) o[k] = (2 * u3 - 3 * u2 + 1) * P(i, k) + (u3 - 2 * u2 + u) * h * slope(i, k) + (3 * u2 - 2 * u3) * P(i + 1, k) + (u3 - u2) * h * slope(i + 1, k); return o; }
  const stateAt = t => { let s = TOUR.states[TOUR.states.length - 1][1]; for (const [a, v] of TOUR.states) if (t >= a) s = v; return s; };
  function put() { const [x, y, z, a, b, c] = sample(T.time), p = house.player, dx = a - x, dy = b - y, dz = c - z; p.pos.set(x * FT, z * FT, -y * FT); p.vel.set(0, 0, 0); p.yaw = Math.atan2(-dx, dy); p.pitch = Math.atan2(dz, Math.hypot(dx, dy)); }
  const T = {
    active: false, time: 0, length: L, sample, stateAt,
    async start(time = 0) { if (T.active) return; controls.unlock(); controls.enabled = false; busy = true; T.time = last = time; T.active = house.onRails = true; house.setMode('fly'); house.fov = 64; house._roll = 0; house._slide = null; put(); house.setState(stateAt(time)); busy = false; onChange(true); navigator.wakeLock?.request('screen').then(l => { if (T.active) awake = l; else l.release(); }).catch(() => {}); },
    stop() { if (!T.active) return; const p = house.player, z = p.pos.y; end(); if (house.roam === 'fly') return; const g = house._ground(p.pos.x, z + .3, p.pos.z); if (z - g < 3.2) { house.setMode('walk'); p.pos.y = g; p.eyeY = z; house._unstick(); } },
    toggle() { return T.active ? T.stop() : T.start(); }, dispose() { T.stop(); ac.abort(); off(); }
  };
  function end() { T.active = house.onRails = false; house.fov = 68; controls.enabled = true; awake?.release().catch(() => {}); awake = null; onChange(false); }
  const off = house.onUpdate(dt => { if (!T.active) return; T.time = (T.time + dt) % L; put(); const s = stateAt(T.time); if (s !== stateAt(last)) house.setState(s); last = T.time; });
  on(house, 'teleport', () => { if (T.active && !busy) end(); }); on(house, 'modechange', () => { if (T.active && !busy && house.mode !== 'fly') end(); });
  on(window, 'keydown', e => { if (T.active && KEYS.test(e.code) && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !(e.target.tagName === 'BUTTON' && e.code === 'Space')) { T.stop(); if (e.code === 'KeyF') e.stopImmediatePropagation(); } }, { capture: true });      // the same key press already walks
  on(window, 'pointerdown', e => { if (T.active && e.target === canvas) { e.preventDefault(); e.stopImmediatePropagation(); T.stop(); } }, { capture: true });      // this touch only ends the tour
  on(document, 'visibilitychange', () => { if (T.active && !document.hidden) navigator.wakeLock?.request('screen').then(l => { if (T.active) awake = l; else l.release(); }).catch(() => {}); });
  return T;
}
