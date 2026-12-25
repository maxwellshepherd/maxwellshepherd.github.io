// which parts of the house can be seen from each half-metre cell a visitor can be in (made by tools/pvs_*.py). Outside those cells everything is drawn
const solid = h => { const L = new Map(), n = new Map(), nb = new Set(h.neighbours); for (const k of Object.keys(h.groups).sort()) for (const o of h.groups[k].children) { const m = o.material; if (!o.isMesh || o.matrixAutoUpdate || !m?.isMeshStandardMaterial || m.transparent || m.alphaTest || nb.has(o)) continue; const s = `${k}/${o.name}/${m.userData.atlas ?? -1}`, c = n.get(s) || 0; n.set(s, c + 1); L.set(s + '/' + c, o); } return L; };
/** a number for each mesh that changes when its shape or place does */
const mark = o => { const p = o.geometry.attributes.position.array; let h = o.geometry.index.count | 0; for (let i = 0; i < p.length; i += 17) h = Math.imul(h, 31) + Math.round(p[i] * 1000) | 0; return h; };
/** for the tool that makes the table: { key: number } */
export const signature = h => Object.fromEntries([...solid(h)].map(([k, o]) => [k, mark(o)]));
export class SeenTable {
  constructor(house, raw) {
    const n = new Uint32Array(raw, 0, 1)[0], J = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), M = solid(house); this.house = house; this.on = true; this.origin = J.origin; this.size = J.size; this.dim = J.dim; this.bytes = J.bytes; this.mesh = J.keys.map(k => M.get(k)); this.list = []; this.row = -2;
    if (M.size !== J.keys.length || this.mesh.includes(undefined) || this.mesh.some((o, i) => mark(o) !== J.marks?.[i])) { console.warn('visibility table belongs to another version of the house, everything is drawn'); this.on = false; return; }
    const id = new Uint32Array(raw, 4 + n, J.n), src = new Uint8Array(raw, 4 + n + J.n * 4), w = J.bytes, b = this.bits = new Uint8Array(J.n * w); for (let c = 0; c < w; c++) for (let r = 0, v = 0; r < J.n; r++) b[r * w + c] = v ^= src[c * J.n + r]; this.cells = new Map(); id.forEach((k, i) => this.cells.set(k, i));
  }
  /** meshes that cannot be seen from this place */
  hidden(p) {
    const h = this.house, room = h.room; if (!this.on || h.mode === 'orbit' || h.camera.fov < 50 || !h.onRails && (h.mode === 'fly' || !h.player.grounded)) return null;      // zoomed in, flying about or jumping: places and details the table was not made for
    const [ox, oy, oz] = this.origin, s = this.size, [X, Y, Z] = this.dim, x = Math.floor((p.x - ox) / s), y = Math.floor((p.y - oy) / s), z = Math.floor((p.z - oz) / s), r = x < 0 || y < 0 || z < 0 || x >= X || y >= Y || z >= Z ? -1 : this.cells.get(x + X * (z + Z * y)) ?? -1;
    if (r !== this.row || room !== this.room) { this.row = r; this.room = room; const L = this.list; L.length = 0; if (r >= 0) for (let i = 0, a = r * this.bytes; i < this.mesh.length; i++) if (!(this.bits[a + (i >> 3)] >> (i & 7) & 1) && this.mesh[i].userData.room !== room) L.push(this.mesh[i]); } return this.list;
  }
}
