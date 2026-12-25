// Decides how much detail this device can carry, from measured frame times only. Level 0 is the chosen quality; below it the picture gets coarser, above it (if allowed) sharper and richer.
// - odd slow frames (loading, a doorway) do not count: the slowest 15 % of each sample are left out
// - a step up is a trial: it stays only if nearly every frame is on time (and goes again when frames keep being late), otherwise the next try waits 10 s, then 20, 40 ... 160
// - a cut that brings nothing is taken back: a browser held at 30 pictures a second (Low Power Mode) does not get faster from a coarser picture
const FAST = 17.5, LATE = 18.5, SLOW_UP = 20, SLOW = 26, SETTLE = 400;
export class Pace {
  constructor(min, max) { this.level = 0; this.clock = 0; this.settle = 1500; this.w = []; this.sum = 0; this.fails = {}; this.wait = {}; this.since = {}; this.range(min, max); }
  range(min, max) { this.min = min; this.max = max; this.level = Math.min(max, Math.max(min, this.level)); }
  reset() { this.w.length = this.sum = 0; this.trial = null; this.settle = SETTLE; }
  /** one frame of ms milliseconds; returns true when the level has changed */
  tick(ms) {
    this.clock += ms; ms = Math.min(ms, 250); if (this.settle > 0) { this.settle -= ms; return false; }
    const w = this.w; w.push(ms); this.sum += ms; if (w.length < 45 && !(w.length >= 15 && this.sum >= 1500)) return false;
    w.sort((a, b) => a - b); const mean = k => { const n = Math.floor(w.length * k); let s = 0; for (let i = 0; i < n; i++) s += w[i]; return s / n; }, a = this.ms = mean(.85), all = mean(.96); w.length = this.sum = 0; const to = this._judge(a, all); if (to === this.level) return false;
    this.level = to; this.settle = SETTLE; return true;
  }
  _back(l) { const held = this.clock - (this.since[l] ?? -1e9) > 60000, f = held ? 0 : this.fails[l] || 0; this.fails[l] = f + 1; this.wait[l] = this.clock + 10000 * 2 ** Math.min(4, f); }
  _judge(a, all) {
    const l = this.level, t = this.trial; this.trial = null;
    this.late = l > 0 && !this.cap && all > LATE ? (this.late || 0) + 1 : 0; if (t && all > t || this.late > 1) { this.late = 0; this._back(l); return l - 1; }
    if (this.cap && (a < this.cap * .9 || a > this.cap * 1.15)) this.cap = 0;
    if (!this.cap && a > (l > 0 ? SLOW_UP : SLOW)) {
      const c = this.cut ||= { from: l, ms: a, step: 1 }; if (l > this.min) { if (c.from === l) this._back(l); const to = Math.max(this.min, l - c.step); c.step *= 2; return to; }
      this.cut = null; if (c.from > l && a > c.ms * .93) { this.cap = a; this.wait = {}; this.fails = {}; return c.from; } return l;
    }
    this.cut = null; const fast = this.cap && l < 0 ? this.cap * 1.04 : FAST;
    if (a <= fast && l < this.max && this.clock >= (this.wait[l + 1] || 0)) { this.trial = fast === FAST ? FAST : this.cap * 1.08; this.since[l + 1] = this.clock; return l + 1; }
    return l;
  }
}
