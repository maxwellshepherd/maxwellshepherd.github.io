// the steps of a frame: the scene into a multisampled picture, then full-screen steps between two plain ones (three.js would multisample all of them)
import * as THREE from 'three';
export class FrameSteps {
  constructor(renderer, target) { this.renderer = renderer; this.passes = []; this.renderTarget1 = target; this.plain = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: target.texture.type, depthBuffer: false })); this._pr = 1; this._w = this._h = 4; }
  addPass(p) { this.passes.push(p); p.setSize(this._w * this._pr, this._h * this._pr); }
  setPixelRatio(r) { this._pr = r; this.setSize(this._w, this._h); }
  setSize(w, h) { this._w = w; this._h = h; const W = w * this._pr, H = h * this._pr; for (const t of [this.renderTarget1, ...this.plain]) t.setSize(W, H); for (const p of this.passes) p.setSize(W, H); }
  render(dt) { const r = this.renderer, old = r.getRenderTarget(), P = this.passes.filter(p => p.enabled); let read = this.renderTarget1, [write, spare] = this.plain; P.forEach((p, i) => { p.renderToScreen = i === P.length - 1; p.render(r, write, read, dt, false); if (p.needsSwap) { read = write; [write, spare] = [spare, write]; } }); r.setRenderTarget(old); }
}
