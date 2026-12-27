// Gathers the pieces of an avatar: every piece names its surface and its place on the shared picture; flush() packs and draws the
// picture and turns the pieces into geometry (three steps of detail each).
import * as THREE from 'three';
import { Atlas } from './atlas.js';
import { sheet } from './body.js';

const PI2 = Math.PI / 2;
export class Figure {
  constructor(B, sp, M, size) { this.B = B; this.sp = sp; this.M = M; this.atlas = new Atlas(size); this.list = []; this.shapes = []; }
  // a piece of the picture that lies on a surface: x0..x1 (angle), y0..y1 (top to bottom), w: metres across, h: metres down
  region(key, o) {
    const x0 = o.x0 ?? -Math.PI, x1 = o.x1 ?? Math.PI, y0 = o.y0, y1 = o.y1;
    return this.atlas.region(key, { wrap: o.x0 === undefined && o.wrap !== false, w: o.w, h: o.h ?? Math.abs(y1 - y0), x: (x) => (x - x0) / (x1 - x0), y: (y) => (y - y0) / (y1 - y0), base: o.base, tone: o.tone, q: o.q, paint: o.paint || ((p) => p.all(o.base)) });
  }
  // o: see sheet(), and r = region, c = its colour (for the outline), m = material, ot = outline, otf = outline along the piece, fine
  piece(at, o) { this.list.push([at, { S: at.S, ...o }]); }
  // any shape: make(k) returns it at the detail k (0, 1, 2) with uv in the measures of the region r
  knob(p, r) { return new THREE.SphereGeometry(r, 10, 8).translate(...p); }
  spike(bone, a, b, r, c, w) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.ConeGeometry(r, d.length(), 8); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); const W = this.B.byName, o = W[w[0]].world, p = W[w[1]].world; g.translate(p[0] - o[0], p[1] - o[1], p[2] - o[2]); this.B.add(w[0], g, c, { m: 'metal', ot: 0.6, weigh: () => w }); }
  spike2(bone, a, b, r, c) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.ConeGeometry(r, d.length(), 12, 3); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); this.B.add(bone, g, c, { ot: 0.7, noAo: true }); }
  // a small drawn badge standing free: a round plate at p, leaning by rx, r metres across
  free(key, p, rx, r, draw, c) { const R = this.atlas.region(key, { w: r * 1.2, h: r * 1.2, q: 1.6, x: (x) => x, y: (y) => y, base: c, paint: (q) => { q.all(c); q.free([0.5, 0.5], (g) => draw(g)); } }); this.shapes.push(['head', () => new THREE.CylinderGeometry(r / 2, r / 2, 0.006, 18).rotateX(PI2).rotateX(rx).translate(...p), R, { m: 'metal', ot: 0.45 }]); }
  raw(bone, make, r, o) { this.shapes.push([bone, make, r, o]); }
  add(bone, g, c, o) { this.B.add(bone, g, c, o); return this; }
  flush() {
    const A = this.atlas; A.pack();
    for (const [at, o] of this.list) {
      const v0 = o.uv0 || 0, uv = (x, y) => A.uv(o.r, x, y - v0), make = (k) => { const g = sheet({ ...o, uv }, k); g.userData.painted = true; return g; };
      this.B.add(o.bone || at.bone, make(0), o.c || o.r.base, { m: o.m || 'cloth', ot: o.ot ?? 0.8, outline: o.outline, otf: o.otf, fine: o.fine, noAo: true, weigh: o.weigh === null ? undefined : o.weigh || at.weigh, bend: o.bend, lods: o.fine ? undefined : [make(1), make(2)] });
    }
    for (const [bone, make, r, o] of this.shapes) {
      const cut = (k) => { const g = make(k), u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const q = A.uv(r, u.getX(i), u.getY(i)); u.setXY(i, q[0], q[1]); } g.userData.painted = true; return g; };
      this.B.add(bone, cut(0), o.c || r.base, { noAo: true, ...o, lods: o.fine ? undefined : [cut(1), cut(2)] });
    }
    A.paint(); this.shapes.length = 0; this.B.map = A.texture; this.B.mapScale = A.scale; this.list.length = 0;
  }
}
