// The forest of 樹王の森 (floor 3, v0.18). The roots of its great trees lie across the ways: over the road each of them dips low enough
// to leap over, or arches so high that one walks beneath, or it ends close by and one goes round it; everywhere else it is a wall that
// stops a stride and a look alike. Further in stand trees that are awake: near the kingdom they only sway, then they lean after
// whoever passes, and in the depths they pull up their roots, step onto the road and strike with a bough. The lamps of the
// forest wardens (the main quest) calm them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, Noise2D, clamp, damp, smoothstep, wrapAngle, rand } from '../core/util.js';
import { toonMat, addOutline, inkFor } from '../render/toon.js';
import { barkTex, leafTex, sprayTex, stumpTex } from '../render/textures.js';
import { limb, bough, cushion, sprays, merge } from './flora.js';

const V3 = THREE.Vector3, STEP = 1.0; // metres between two rings of a root
export const LAMP_R = 150; // how far the light of a warden's lamp calms the trees
export const LOW = 0.74; // how high a root lies where one may leap over it

// ------------------------------------------------------------------ the plan of the roots
// paths: the roads and trails; at(x, z): how far the nearest of them is; free(x, z, pad): nothing else stands there
// zones: the hunting grounds. Each root = { pts: [[x, z, lift (its middle above the ground), r]], kind }
export function planGrove({ seed, paths, zones, at, free, area }) {
  const rng = new RNG(seed * 13 + 59), roots = [], cross = [];
  const lay = (x, z, ang, back, fore, kind, r0) => {
    const n = Math.round((back + fore) / STEP), nz = new Noise2D(Math.floor(rng.next() * 9999)), bend = rng.range(-0.012, 0.012), pts = [];
    for (const s of [-1, 1]) { // from the crossing outwards both ways, so it lies square across the road
      let a = ang + (s < 0 ? Math.PI : 0), px = x, pz = z; const m = Math.round((s < 0 ? back : fore) / STEP), half = [];
      for (let i = 1; i <= m; i++) { a += (bend * s + nz.noise(i * 0.09 + s * 7, 3) * 0.055) * STEP; px += Math.sin(a) * STEP; pz += Math.cos(a) * STEP; half.push([px, pz]); }
      if (s < 0) pts.push(...half.reverse(), [x, z]); else pts.push(...half);
    }
    const N = pts.length, c0 = Math.round(back / STEP), way = pts.map((p) => at(p[0], p[1]));
    for (let i = 0; i < N; i++) {
      const p = pts[i], end = Math.min(i, N - 1 - i) * STEP, k = smoothstep(0, 9, end), wob = nz.noise(i * 0.14, 9), d = Math.abs(i - c0) * STEP;
      let r = r0 * (0.34 + 0.66 * k) * (1 + wob * 0.12), lift = r * (0.42 + 0.3 * wob) + 0.5 * Math.max(0, nz.noise(i * 0.05, 21)) * k; // half sunk into the ground, here and there heaving out of it
      const w = 1 - smoothstep(kind === 'arch' ? 3.4 : 2.5, kind === 'arch' ? 8.6 : 5.6, way[i]), here = d < 15;
      if (w > 0 && kind === 'arch' && here) { r = r * (1 - w * 0.26); lift = lift * (1 - w) + (2.75 + r) * w; } // high over the road
      else if (w > 0 && kind !== 'end') { r = r * (1 - w * 0.5); lift = lift * (1 - w) + (LOW - r) * w; } // low across it
      if (end < 6) lift -= (1 - smoothstep(0, 6, end)) * (r + 0.7); // both ends go down into the earth
      p.push(lift, Math.max(0.16, r));
    }
    // nothing may stand in its way; at an end to be walked round there must be room
    for (let i = 0; i < N; i += 2) if (!free(pts[i][0], pts[i][1], pts[i][3] + 0.9)) return false;
    if (kind === 'end') { const [q, o] = [pts[0], pts[3]], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; for (const t of [1.5, 3.5, 6]) if (!free(q[0] + (q[0] - o[0]) / l * t, q[1] + (q[1] - o[1]) / l * t, 1.3)) return false; }
    if (roots.some((R) => R.pts.some((p, i) => i % 5 === 0 && Math.hypot(p[0] - x, p[1] - z) < 24))) return false;
    roots.push({ pts, kind, c: [x, z], ang }); return true;
  };
  for (const p of paths) { // across the roads and trails
    let run = rng.range(30, 60);
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az); let u = run;
      while (u < L) {
        const t = u / L, x = ax + (bx - ax) * t, z = az + (bz - az) * t, dir = Math.atan2(bx - ax, bz - az), kind = rng.pick(['low', 'low', 'arch', 'end']); let ok = false;
        for (let k = 0; k < 6 && !ok; k++) { const a = dir + Math.PI / 2 + rng.range(-0.35, 0.35) + (rng.chance(0.5) ? Math.PI : 0); ok = lay(x, z, a, kind === 'end' ? rng.range(6.4, 9) : rng.range(14, 24), rng.range(16, 30), k > 3 ? 'low' : kind, rng.range(1.15, 1.75)); }
        if (ok) cross.push({ x, z, dir, kind: roots[roots.length - 1].kind }); u += ok ? rng.range(58, 92) : 14;
      }
      run = u - L;
    }
  }
  for (const zn of zones) for (let k = 0, got = 0; k < 24 && got < 2; k++) { const a = rng.range(0, 6.283), d = rng.range(zn.r * 0.25, zn.r * 1.0); if (lay(zn.c[0] + Math.cos(a) * d, zn.c[1] + Math.sin(a) * d, rng.range(0, 6.283), rng.range(9, 14), rng.range(9, 15), 'low', rng.range(1.0, 1.5))) got++; }
  for (let k = 0, got = 0; k < 700 && got < 60; k++) if (lay(rng.range(area.x0, area.x1), rng.range(area.z0, area.z1), rng.range(0, 6.283), rng.range(12, 22), rng.range(12, 22), 'low', rng.range(1.1, 1.9))) got++; // and all through the forest
  return new Grove(roots, cross, seed);
}

export class Grove {
  constructor(roots, cross, seed) {
    this.roots = roots; this.cross = cross; this.seed = seed; this.CELL = 24; this.grid = new Map(); this.points = [];
    for (const R of roots) R.pts.forEach((p, i) => {
      const a = R.pts[Math.max(0, i - 1)], b = R.pts[Math.min(R.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = [p[0], p[1], -(b[1] - a[1]) / l, (b[0] - a[0]) / l, p[2] + p[3], p[2] - p[3], p[3]], k = Math.floor(p[0] / this.CELL) + ',' + Math.floor(p[1] / this.CELL);
      if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(q); this.points.push(q);
    });
  }
  _cells(x, z, r, fn) { const S = this.CELL; for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) for (const p of this.grid.get(i + ',' + j) || []) fn(p); }
  // the places behind which something may hide: [x, z, nx, nz] where the root stands high enough
  around(x, z, r) { const out = []; this._cells(x, z, r, (p) => { if (p[4] > 1.15 && p[5] < 0.5 && Math.hypot(p[0] - x, p[1] - z) <= r) out.push([p[0], p[1], p[2], p[3], p[6]]); }); return out; }
  near(x, z, r) { let hit = false; this._cells(x, z, r + 3, (p) => { if (!hit && p[4] > 0.05 && Math.hypot(p[0] - x, p[1] - z) < r + p[6]) hit = true; }); return hit; }
  // the roots themselves and their colliders
  build({ H, col, theme, quality }) {
    const group = new THREE.Group(), lod = [], M = toonMat({ color: 0xffffff, map: barkTex(theme.trunk), vertexColors: true, noCache: true }), FM = toonMat({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, noCache: true }), cast = quality !== 'low', ink = 0x40302a; group.name = 'grove';
    const moss = new THREE.Color('#9bc45c'), moss2 = new THREE.Color('#6d9a48'), bare = new THREE.Color(1.02, 0.98, 0.94), low = new THREE.Color(0.7, 0.66, 0.68), c = new THREE.Color();
    const long = (g, k = 0.36) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * k); return g; }; // the plates of the bark run along a root
    const paint = (g, gy, nz, k = 1) => { const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = n.getY(i), m = k * smoothstep(0.3, 0.72, up + nz.noise(x * 0.6, z * 0.6) * 0.55), f = smoothstep(-0.2, 0.9, y - gy(x, z)); c.copy(low).lerp(bare, f); if (m > 0) c.lerp(nz.noise(x * 2.1, z * 2.1) > 0 ? moss : moss2, m * 0.86); a[i * 3] = c.r * (m > 0 ? 1.25 : 1); a[i * 3 + 1] = c.g * (m > 0 ? 1.25 : 1); a[i * 3 + 2] = c.b * (m > 0 ? 1.15 : 1); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    this.roots.forEach((R, ri) => {
      const rng = new RNG(this.seed + ri * 31), nz = new Noise2D(this.seed + ri), P = R.pts, N = P.length, big = [], small = [], sk = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; };
      const Y = P.map((p) => H(p[0], p[1])); for (let q = 0; q < 2; q++) for (let i = 1; i < N - 1; i++) Y[i] = (Y[i - 1] + Y[i] * 2 + Y[i + 1]) / 4; // a stiff thing does not follow every bump
      big.push(paint(sk(long(limb(P.map((p, i) => [p[0], Y[i] + p[2], p[1]]), P.map((p) => p[3]), 10, 1.5, 0.34, ri + 3))), H, nz));
      { const k0 = Math.floor(N * 0.18), k1 = Math.ceil(N * 0.8), s = rng.sign(), g = limb(P.slice(k0, k1).map((p, i) => { const o = p[3] * (0.72 + 0.16 * Math.sin(i * 0.3)), a = this._n(R, k0 + i); return [p[0] + a[0] * o * s, Y[k0 + i] + p[2] + p[3] * 0.32 * Math.cos(i * 0.23), p[1] + a[1] * o * s]; }), P.slice(k0, k1).map((p, i) => p[3] * 0.4 * smoothstep(0, 5, Math.min(i, k1 - k0 - 1 - i)) + 0.05), 6, 1.2, 0.2, ri + 5); big.push(paint(sk(long(g)), H, nz)); } // a second strand twines along it
      for (let i = 4; i < N - 4; i += rng.int(5, 9)) { const p = P[i], a = this._n(R, i), s = rng.sign(), L = rng.range(1.4, 3.4), y = Y[i] + p[2]; if (p[2] - p[3] > 0.6) continue; const e = [p[0] + a[0] * s * (p[3] + L), 0, p[1] + a[1] * s * (p[3] + L)], ey = H(e[0], e[2]) - 0.25; small.push(paint(sk(bough([p[0] + a[0] * s * p[3] * 0.6, y, p[1] + a[1] * s * p[3] * 0.6], [e[0], ey, e[2]], p[3] * 0.34, 0.06, { n: 5, seg: 6, arch: 0.3, wander: 0.18, seed: ri * 7 + i, tile: 1.1 })), H, nz)); } // side roots
      const x0 = Math.min(...P.map((p) => p[0])) - 3, x1 = Math.max(...P.map((p) => p[0])) + 3, z0 = Math.min(...P.map((p) => p[1])) - 3, z1 = Math.max(...P.map((p) => p[1])) + 3, box = { x0, x1, z0, z1 };
      const m = new THREE.Mesh(merge(big), M); m.castShadow = cast; m.receiveShadow = true; group.add(m); lod.push({ g: m, ...box, d: quality === 'low' ? 170 : 250 });
      const near = new THREE.Group(), rim = new THREE.Mesh(m.geometry, M); near.add(addOutline(rim, 0.045, ink)); // (drawn round with ink only close by)
      if (small.length) { const q = new THREE.Mesh(merge(small), M); q.castShadow = cast; q.receiveShadow = true; near.add(q, addOutline(q, 0.03, ink)); }
      // mushrooms, ferns and hanging moss
      const f = []; for (let i = 3; i < N - 3; i += rng.int(2, 5)) { const p = P[i], a = this._n(R, i), s = rng.sign(); if (p[2] + p[3] < 0.5) continue; const y = Y[i] + p[2]; if (rng.chance(0.4)) { const h = rng.range(-0.1, 0.5) * p[3]; for (let k = 0; k < 3; k++) f.push(bracket(p[0] + a[0] * s * (p[3] * 0.95) + rng.range(-0.3, 0.3), y + h + k * 0.2, p[1] + a[1] * s * (p[3] * 0.95) + rng.range(-0.3, 0.3), Math.atan2(a[0] * s, a[1] * s), rng.range(0.12, 0.26))); } else f.push(fern(p[0] + rng.range(-0.3, 0.3), y + p[3] * 0.9, p[1] + rng.range(-0.3, 0.3), rng.range(0.5, 0.95), rng)); }
      for (let i = 2; i < N - 2; i++) { const p = P[i]; if (p[2] - p[3] < 1.4) continue; for (let k = 0; k < 2; k++) f.push(beard(p[0] + rng.range(-0.5, 0.5) * p[3], Y[i] + p[2] - p[3] * 0.8, p[1] + rng.range(-0.5, 0.5) * p[3], rng.range(0.3, 0.85), rng.range(0, 3))); }
      if (f.length) { const q = new THREE.Mesh(mergeGeometries(f), FM); q.receiveShadow = true; near.add(q); }
      m.still = near.still = true; group.add(near); lod.push({ g: near, ...box, d: 55, detail: true });
      // what it stops: nothing under an arch, a leap where it is low, everything else is a wall
      for (let i = 0; i < N - 1;) {
        const kind = (j) => { const p = P[j], top = p[2] + p[3], bot = p[2] - p[3]; return bot > 1.95 ? 0 : top < 0.3 ? 0 : top <= 1.02 ? 1 : 2; }, k = kind(i); if (!k) { i++; continue; }
        let j = i + 1; while (j < N - 1 && j - i < 3 && kind(j) === k) j++; const [a, b] = [P[i], P[Math.min(N - 1, j)]], r = Math.max(...P.slice(i, j + 1).map((p) => p[3])), top = Math.max(...P.slice(i, j).map((p) => p[2] + p[3])), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = Math.min(...Y.slice(i, j + 1)), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        col.addBox(x, z, L / 2 + 0.12, r * (k === 1 ? 0.8 : 0.9), Math.atan2(b[1] - a[1], b[0] - a[0]), k === 1 ? { h: top + 0.5, y0: y - 0.5, camera: false, low: Math.min(top, LOW + 0.1), tag: 'root' } : { h: top + 0.35, y0: y - 0.5, tag: 'root' }); i = j;
      }
    });
    return { group, lod };
  }
  _n(R, i) { const a = R.pts[Math.max(0, i - 1)], b = R.pts[Math.min(R.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }
  // on the map: brown strokes, thin where one may leap over, broken where one walks beneath
  draw(g, t, tz, u) {
    g.lineCap = 'round'; for (const R of this.roots) for (let i = 0; i < R.pts.length - 1; i++) { const p = R.pts[i], q = R.pts[i + 1], top = p[2] + p[3], arch = p[2] - p[3] > 1.95; if (top < 0.25) continue; g.strokeStyle = arch ? 'rgba(104,74,52,0.35)' : top <= 1.02 ? 'rgba(150,112,74,0.95)' : 'rgba(92,62,44,0.95)'; g.lineWidth = u(p[3] * (top <= 1.02 ? 1.0 : 1.9)); g.beginPath(); g.moveTo(t(p[0]), tz(p[1])); g.lineTo(t(q[0]), tz(q[1])); g.stroke(); }
    g.lineCap = 'butt';
  }
}
const C1 = new THREE.Color(), painted = (g, fn) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { C1.set(fn(p.getX(i), p.getY(i), p.getZ(i))); a.set([C1.r, C1.g, C1.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
function bracket(x, y, z, a, r) { const g = new THREE.SphereGeometry(r, 10, 4, 0, Math.PI, 0, Math.PI / 2); g.scale(1, 0.34, 1); const q = painted(g, (px, py, pz) => (Math.hypot(px, pz) > r * 0.84 ? '#fff0d0' : py > r * 0.2 ? '#d98a4c' : '#e8ab66')); q.rotateY(a); return q.translate(x, y, z); }
function fern(x, y, z, s, rng) { const l = []; for (let i = 0; i < 6; i++) { const a = i * 1.05 + rng.range(-0.2, 0.2), L = s * rng.range(0.8, 1.2); for (let k = 0; k < 5; k++) { const u = (k + 0.6) / 5, q = new THREE.OctahedronGeometry(0.15 * s * (1 - u * 0.7), 0); q.scale(1.6, 0.1, 0.5); q.translate(0, Math.sin(u * 2.3) * 0.34 * L, u * 0.6 * L); q.rotateY(a); l.push(painted(q, () => (k % 2 ? '#74b04c' : '#8cc85c'))); } } return mergeGeometries(l).translate(x, y - 0.04, z); }
function beard(x, y, z, L, a) { const g = new THREE.BufferGeometry(), w = 0.07, s = Math.sin(a) * w, c = Math.cos(a) * w, P = [[-s, 0, -c], [s, 0, c], [s * 0.7, -L * 0.6, c * 0.7], [-s * 0.7, -L * 0.6, -c * 0.7], [0, -L, 0]], v = []; for (const k of [0, 1, 2, 0, 2, 3, 3, 2, 4]) v.push(...P[k]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 0.4 : i % 3 ? Math.cos(a + 1.57) : Math.sin(a + 1.57))), 3)); return painted(g, (px, py) => (py < -L * 0.5 ? '#6f9a52' : '#a2c874')).translate(x, y, z); }

// ------------------------------------------------------------------ a lamp of the forest wardens (v0.18): mossy stone held by roots
let _lamp = null, _halo = null;
export function wardenLamp(i = 0) {
  const g = new THREE.Group(); g.name = 'wardenLamp';
  if (!_lamp) {
    const nz = new Noise2D(77), st = (q, y0 = 0, y1 = 2.6) => painted(q, (x, y, z) => { const m = nz.noise(x * 2.6 + 3, z * 2.6 + y * 1.3); return '#' + new THREE.Color('#77766f').lerp(new THREE.Color('#c3beab'), clamp((y - y0) / (y1 - y0), 0, 1) * 0.7 + 0.3 + m * 0.2).getHexString(); }), put = (q, x, y, z) => q.translate(x, y, z), of = (c) => (q) => painted(q, () => c), wood = of('#7a5638'), moss = (q) => painted(q, (x, y, z) => (nz.noise(x * 4, z * 4 + y) > 0 ? '#8fbb55' : '#74a044')), iron = of('#4a4650');
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n), L = [];
    L.push(st(put(cyl(0.72, 0.9, 0.3, 8), 0, 0.12, 0)), st(put(cyl(0.5, 0.64, 0.18, 8), 0, 0.36, 0)), st(put(cyl(0.25, 0.36, 0.95, 8), 0, 0.92, 0)), st(put(cyl(0.29, 0.29, 0.09, 8), 0, 0.98, 0)), st(put(cyl(0.6, 0.3, 0.22, 6), 0, 1.5, 0)), st(put(cyl(0.6, 0.6, 0.07, 6), 0, 1.64, 0)));
    for (let k = 0; k < 6; k++) { const a = (k + 0.5) * Math.PI / 3; L.push(wood(put(box(0.075, 0.62, 0.075).rotateY(a), Math.sin(a) * 0.43, 1.97, Math.cos(a) * 0.43))); L.push(iron(put(box(0.44, 0.03, 0.03).rotateY(k * Math.PI / 3), Math.sin(k * Math.PI / 3) * 0.38, 1.78, Math.cos(k * Math.PI / 3) * 0.38))); }
    L.push(st(put(cyl(0.34, 0.84, 0.3, 6), 0, 2.42, 0), 2, 2.7), st(put(cyl(0.12, 0.36, 0.2, 6), 0, 2.66, 0), 2, 2.8), wood(put(new THREE.SphereGeometry(0.115, 10, 8), 0, 2.83, 0)), wood(put(new THREE.ConeGeometry(0.045, 0.16, 6), 0, 2.98, 0)));
    for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 0.3 + 0.36 * ((k * 0.618) % 1); L.push(moss(put(new THREE.SphereGeometry(0.13 + 0.05 * Math.sin(k * 3), 8, 6).scale(1.3, 0.42, 1.3), Math.sin(a) * r, 2.67 - r * 0.42, Math.cos(a) * r))); } for (let k = 0; k < 8; k++) { const a = k * 2.1 + 0.6; L.push(moss(put(new THREE.SphereGeometry(0.15, 8, 6).scale(1.5, 0.4, 1.2), Math.sin(a) * 0.7, 0.24, Math.cos(a) * 0.7))); }
    const plain = (q) => { q = q.index ? q.toNonIndexed() : q; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(n)) q.deleteAttribute(n); return q; }, root = (q) => plain(painted(q, (x, y, z) => (nz.noise(x * 3, y * 3 + z) > 0.15 ? '#9a744c' : '#7f5c3c')));
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + 0.3, P = [[1.8, -0.5, -0.12], [1.5, -0.1, 0], [0.98, 0.2, 0.25], [0.6, 0.5, 0.55], [0.4, 0.9, 1.0], [0.34, 1.28, 1.6], [0.44, 1.46, 2.0]].map(([r, y, t]) => [Math.sin(a + t) * r, y, Math.cos(a + t) * r]); L.push(root(limb(P, [0.13, 0.13, 0.12, 0.095, 0.075, 0.055, 0.025], 7, 1, 0.12, k + 3))); }
    _lamp = mergeGeometries(L.map(plain));
  }
  const m = new THREE.Mesh(_lamp, toonMat({ color: 0xffffff, vertexColors: true })); m.castShadow = m.receiveShadow = true; g.add(m, addOutline(m, 0.022, 0x3c3230)); g.rotation.y = i * 1.3;
  // the light in it: panes that glow and a wide soft shine around it
  const pane = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.6, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })); pane.position.y = 1.97; pane.visible = false; g.add(pane);
  if (!_halo) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,130,0.85)'); r.addColorStop(0.35, 'rgba(255,196,96,0.28)'); r.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); _halo = new THREE.CanvasTexture(c); _halo.colorSpace = THREE.SRGBColorSpace; }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: _halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.y = 1.95; halo.scale.setScalar(5.2); halo.visible = false; g.add(halo); g.userData.lit = (on) => { pane.visible = halo.visible = on; }; return g;
}

// ------------------------------------------------------------------ the trees that are awake
let _kit = null;
function walkerKit(theme) {
  if (_kit && _kit.theme === theme.trunk) return _kit; const S = { y0: 4.4, y1: 8.6, rad: 3.3, up: [0, 6, 0] };
  const bole = merge([limb([[0, -0.1, 0], [0.03, 0.6, 0.02], [0.12, 1.7, 0.06], [-0.04, 3.1, 0.02], [0, 4.5, 0]], [0.62, 0.5, 0.42, 0.38, 0.4], 12, 0.95, 0.24, 9), ...[[1.5, 5.8, -0.5, 0.2], [-1.4, 5.9, 0.5, 0.2], [0.1, 6.9, -0.2, 0.22]].map((f, i) => bough([0, 4.2, 0], f, f[3], 0.07, { seed: i + 21, n: 5, arch: 0.1 })),
    bough([-0.3, 2.62, 0.36], [0.3, 2.58, 0.4], 0.09, 0.07, { seed: 5, n: 3 }), bough([-0.14, 2.35, 0.42], [0.02, 1.98, 0.53], 0.1, 0.07, { seed: 6, n: 3 })]); // (a brow and a nose of knots)
  const cl = [[0, 7.0, 0, 2.1, 0.8], [1.8, 6.0, 0.5, 1.5, 0.76], [-1.7, 6.1, -0.4, 1.5, 0.76], [0.2, 5.8, -1.7, 1.4, 0.74], [-0.4, 6.0, 1.6, 1.3, 0.74], [1.0, 7.7, -0.5, 1.2, 0.84], [-0.9, 7.8, 0.6, 1.2, 0.84]];
  const arm = merge([bough([0, 0, 0], [2.1, -0.5, 0.5], 0.23, 0.12, { seed: 31, n: 6, arch: 0.3, seg: 8 }), bough([2.0, -0.45, 0.48], [3.1, -1.1, 0.9], 0.12, 0.05, { seed: 32, n: 4 }), bough([2.0, -0.45, 0.48], [3.2, -0.6, 0.2], 0.1, 0.04, { seed: 33, n: 4 }), bough([1.9, -0.4, 0.45], [2.7, 0.2, 1.1], 0.09, 0.04, { seed: 34, n: 4 })]);
  const acl = [[2.9, -0.4, 0.35, 0.62, 0.8], [3.15, -0.95, 0.85, 0.5, 0.8], [2.6, 0.2, 1.0, 0.5, 0.8]], AS = { y0: -1.4, y1: 0.7, rad: 3.4, up: [2.6, -0.5, 0.6] };
  const foot = merge([limb([[0, 0.75, 0], [0, 0.55, 0.55], [0.05, 0.16, 1.15], [-0.05, 0.02, 1.7], [0.1, -0.04, 2.2]], [0.3, 0.26, 0.19, 0.12, 0.04], 8, 0.9, 0.12, 4)]);
  const turned = (g, m) => g.clone().applyMatrix4(m), M4 = () => new THREE.Matrix4(), flip = (g) => { const q = g.clone(), a = ['position', 'normal']; for (const k of a) for (let i = 0; i < q.attributes[k].count; i++) q.attributes[k].setX(i, -q.attributes[k].getX(i)); for (const k of Object.keys(q.attributes)) { const t = q.attributes[k], w = t.itemSize, v = t.array; for (let i = 0; i < t.count; i += 3) for (let c = 0; c < w; c++) { const x = v[(i + 1) * w + c]; v[(i + 1) * w + c] = v[(i + 2) * w + c]; v[(i + 2) * w + c] = x; } } return q; };
  const hang = M4().makeRotationZ(-0.5).setPosition(0.3, 3.7, 0.05), far = merge([bole.clone(), turned(arm, hang), flip(turned(arm, hang)), ...[0, 1, 2, 3, 4, 5].map((i) => turned(foot, M4().makeRotationY(i * 1.047 + 0.3)))]);
  return (_kit = { theme: theme.trunk, far, bole, foot, arm, crown: merge(cl.map((c, i) => cushion(c, 2, { ...S, seed: i + 1 }))), cards: sprays(cl, 380, 0.98, S), leaf: merge(acl.map((c, i) => cushion(c, 2, { ...AS, seed: i + 11 }))), leafCards: sprays(acl, 90, 0.7, AS), farLeaf: (() => { const L = merge(acl.map((c, i) => cushion(c, 1, { ...AS, seed: i + 11 }))); return merge([...cl.map((c, i) => cushion(c, 1, { ...S, seed: i + 1 })), turned(L, hang), flip(turned(L, hang))]); })() });
}
const WALKER_HP = 100, WALKER_SLEEP = 180, WALKER_REST = 30; // blows it stands, seconds asleep after them, seconds left alone till it has mended
export class Walker {
  constructor(o, theme, M) {
    Object.assign(this, o); const K = walkerKit(theme); this.root = new THREE.Group(); this.s = o.s; this.root.scale.setScalar(o.s); this.x = o.x; this.z = o.z; this.face = o.face; this.wake = 0; this.gait = o.seed; this.lean = 0; this.turn = 0; this.swing = null; this.cd = 0; this.calm = 0; this.hp = this.maxHp = WALKER_HP; this.hitT = 0; this.jolt = 0; this.radius = 0.62 * o.s;
    const add = (p, g, m, ot, ink, shadow = true) => { const q = new THREE.Mesh(g, m); q.castShadow = shadow; q.receiveShadow = true; p.add(q); if (ot) p.add(addOutline(q, ot, ink)); return q; };
    this.whole = new THREE.Group(); this.root.add(this.whole); add(this.whole, K.far, M.trunk); add(this.whole, K.farLeaf, M.canopy); this.whole.visible = false; // (two pieces from afar)
    this.fine = new THREE.Group(); this.root.add(this.fine); this.body = new THREE.Group(); this.fine.add(this.body); add(this.body, K.bole, M.trunk, 0.03, inkFor(M.trunk)); add(this.body, K.crown, M.canopy, 0.034, inkFor(M.canopy, theme.leaves[0])); add(this.body, K.cards, M.cards, 0, 0, false);
    this.eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), M.eye); e.scale.set(1.25, 0.75, 0.5); e.position.set(s * 0.17, 2.5, 0.41); this.body.add(e); return e; });
    this.arms = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.3, 3.7, 0.05); p.scale.x = s; const q = new THREE.Group(); p.add(q); add(q, K.arm, M.trunk2, 0.024, inkFor(M.trunk)); add(q, K.leaf, M.canopy2, 0.026, inkFor(M.canopy, theme.leaves[0])); add(q, K.leafCards, M.cards, 0, 0, false); this.body.add(p); return q; });
    this.feet = [0, 1, 2, 3, 4, 5].map((i) => { const p = new THREE.Group(); p.rotation.y = i * 1.047 + 0.3; const q = new THREE.Group(); p.add(q); add(q, K.foot, M.trunk, 0.024, inkFor(M.trunk)); this.fine.add(p); return q; });
    this.pose(0, 0);
  }
  get y() { return this.root.position.y; }
  pose(t, move) {
    const w = this.wake, sw = Math.sin(t * 0.8 + this.gait), b = this.body; b.rotation.set(this.lean * 0.16 + Math.sin(t * 1.1 + this.gait) * 0.012 + move * Math.sin(this.gait * 3) * 0.05, this.turn, sw * (0.014 + w * 0.012) + move * Math.sin(this.gait * 6.4) * 0.07 + this.jolt * Math.sin(t * 42) * 0.04); b.position.y = move * Math.abs(Math.sin(this.gait * 6.4)) * 0.22;
    const S = this.swing, k = S ? S.k : 0; this.arms.forEach((a, i) => { const on = S && S.arm === i; a.rotation.set(0, on ? -1.25 + k * 2.3 : -0.15 * w + Math.sin(t * 0.9 + i * 2 + this.gait) * 0.05, on ? 0.12 - Math.sin(k * 3.14) * 0.2 : -0.42 * (1 - w) - 0.1 + Math.sin(t * 1.3 + i) * 0.04); });
    this.feet.forEach((f, i) => { const u = this.gait * 6.4 + i * 1.7; f.rotation.set(move * Math.max(0, Math.sin(u)) * -0.5, move * Math.cos(u) * 0.3, 0); f.position.y = -0.04 + move * Math.max(0, Math.sin(u)) * 0.12; });
  }
}

// all of them: where they stand, how deep in the forest that is, and what they do about whoever passes
export class Walkers {
  constructor(list, { H, col, theme }) {
    const leaf = toonMat({ color: theme.leaves[0], map: leafTex('round'), vertexColors: true, noCache: true }), bark = toonMat({ color: 0xffffff, map: barkTex(theme.trunk), noCache: true });
    const M = { trunk: bark, trunk2: toonMat({ color: 0xffffff, map: barkTex(theme.trunk), noCache: true, side: THREE.DoubleSide }), canopy: leaf, canopy2: toonMat({ color: theme.leaves[1], map: leafTex('round'), vertexColors: true, noCache: true, side: THREE.DoubleSide }), cards: toonMat({ color: theme.leaves[0], map: sprayTex('round'), alphaTest: 0.42, vertexColors: true, noCache: true, side: THREE.DoubleSide }), eye: new THREE.MeshBasicMaterial({ color: 0xffd34a }) };
    this.H = H; this.col = col; this.group = new THREE.Group(); this.group.name = 'walkers'; this.t = 0; this.lod = [];
    this.list = list.map((o) => { const w = new Walker(o, theme, M); w.box = col.addCircle(o.x, o.z, 0.62 * o.s, 'walker'); w.root.position.set(o.x, H(o.x, o.z), o.z); w.root.rotation.y = o.face; this.group.add(w.root); w.lod = { g: w.root, x0: o.x - 4, x1: o.x + 4, z0: o.z - 4, z1: o.z + 4, d: 220 }; this.lod.push(w.lod); return w; });
  }
  // lamps: [[x, z]] where a lamp of the wardens burns (the trees round it only sway any more)
  update(dt, g, lamps = []) {
    const p = g.player; this.t += dt; if (!p) return;
    for (const w of this.list) {
      const d = Math.hypot(p.x - w.x, p.z - w.z); w.fine.visible = d < 48; w.whole.visible = !w.fine.visible; if (d > 100) { this.halt(w, g); w.hp = w.maxHp; if (w.away && d > 130) { w.x = w.hx; w.z = w.hz; w.away = false; this.put(w); } continue; }
      const near = d < 34 && !p.dead && !g.cutscene && Math.abs(p.y - w.root.position.y) < 8, hush = w.calm > 0 || lamps.some((q) => Math.hypot(q[0] - w.hx, q[1] - w.hz) < LAMP_R); w.calm = Math.max(0, w.calm - dt); w.cd = Math.max(0, w.cd - dt); w.jolt = damp(w.jolt, 0, 7, dt); if (w.hp < w.maxHp && (w.hitT += dt) > WALKER_REST) w.hp = w.maxHp;
      w.wake = damp(w.wake, near && !hush ? clamp(w.k * 1.3, 0.12, 1) : 0, 1.6, dt); for (const e of w.eyes) e.visible = w.wake > 0.3;
      const to = Math.atan2(p.x - w.x, p.z - w.z), look = wrapAngle(to - w.face), stir = w.wake > 0.2 && w.k > 0.28; let move = 0;
      w.turn = damp(w.turn, stir ? clamp(look, -0.9, 0.9) : 0, 2.2, dt); w.lean = damp(w.lean, stir && d < 16 ? w.wake : 0, 2, dt);
      // in the depths it comes out onto the road, and goes home once nobody is about
      if (w.k > 0.56 && !w.swing) { const out = near && d < 26 && !hush, gx = out ? w.wx : w.hx, gz = out ? w.wz : w.hz, l = Math.hypot(gx - w.x, gz - w.z), close = Math.hypot(p.x - gx, p.z - gz) < 2.6 && out; if (l > 0.15 && !close) { const s = Math.min(l, (0.75 + w.k * 0.5) * dt); w.x += (gx - w.x) / l * s; w.z += (gz - w.z) / l * s; w.away = true; move = 1; this.put(w); if (Math.random() < dt * 5) g.fx.dust(new V3(w.x + rand(-1, 1), w.root.position.y + 0.2, w.z + rand(-1, 1)), 2); w.creak = (w.creak || 0) - dt; if (w.creak <= 0) { w.creak = rand(1.1, 1.8); g.audio.play('creak', { vol: clamp(0.6 - d / 60, 0.08, 0.5), rate: rand(0.7, 0.95) }); } if (out && !this.told) { this.told = true; g.onTreeWakes && g.onTreeWakes(w); } } else if (l <= 0.15 && !out) w.away = false; }
      if (move) w.gait += dt * 0.9; w.move = damp(w.move || 0, move, 5, dt);
      const df = Math.abs(look) > 0.9 && stir && !w.swing ? Math.sign(look) * Math.min(Math.abs(look) - 0.9, 0.7 * dt) : 0; if (df) { w.face = wrapAngle(w.face + df); w.root.rotation.y = w.face; w.gait += dt * 0.4; w.move = Math.max(w.move, 0.5); }
      this.strike(w, dt, g, p, d, look, hush); w.pose(this.t, w.move);
    }
  }
  // those that can be struck (v0.18.1.1): the ones that are awake; one that only sways, or has been calmed, is a tree like any other
  awake(g) { return g.inTower ? [] : this.list.filter((w) => w.swing || (w.wake > 0.2 && w.k > 0.28)); }
  // a blow, however strong, takes 1 off it. With nothing left it falls asleep for a while and goes home; left alone it mends. q: who struck
  chop(w, g, q) {
    const dx = q.x - w.x, dz = q.z - w.z, l = Math.hypot(dx, dz) || 1, y = clamp(q.y + 1.2, w.y + 0.6, w.y + 3 * w.s), at = new V3(w.x + dx / l * w.radius, y, w.z + dz / l * w.radius); w.hp--; w.hitT = 0; w.jolt = 1;
    g.ui.overlay.pop(at.x + dx / l * 0.3, y + 0.5, at.z + dz / l * 0.3, '1', 'dmg'); g.fx.hitSpark(at, '#ffe0a0', false); g.fx.burst(at, { n: 7, color: '#8a6546', speed: 4, size: 0.18, frame: 7, gravity: 11, vy: 2.5, life: 0.6, alpha: true }); g.fx.leaves(new V3(w.x, w.y + 4.2 * w.s, w.z), 3, 1.2); g.audio.play('hit', { vol: 0.8, rate: rand(0.62, 0.72) });
    if (w.hp > 0) return; this.halt(w, g); w.hp = w.maxHp; w.calm = Math.max(w.calm, WALKER_SLEEP); g.ui.overlay.pop(w.x, w.y + 3.4 * w.s, w.z, '眠りについた', 'art'); g.fx.leaves(new V3(w.x, w.y + 4.2 * w.s, w.z), 40, 2.2); g.audio.play('creak', { vol: 0.8, rate: 0.5 });
  }
  // a swing broken off (or over): its mark goes from the ground with it
  halt(w, g) { if (w.swing) { g.fx.removeTelegraph(w.swing.tel); w.swing = null; } }
  // the bough: it draws back (the ground shows how far it reaches), sweeps across, and is slow to rise again
  strike(w, dt, g, p, d, look, hush) {
    const R = 3.9 * w.s, S = w.swing; if (!S) { if (w.k < 0.5 || hush || w.cd > 0 || w.wake < 0.5 || d > R + 0.4 || Math.abs(look) > 1.5 || p.dead || g.cutscene || g.duel) return; const a = w.face + w.turn, y = w.root.position.y; w.swing = { t: 0, k: 0, a, arm: look > 0 ? 0 : 1, hit: false, tel: g.fx.telegraph({ kind: 'arc', r: R, arc: 120, x: w.x, y: y + 0.08, z: w.z, angle: a, dur: 1.15, color: 0xffa040 }) }; g.audio.play('creak', { vol: 0.6, rate: 0.6 }); return; }
    S.t += dt; S.k = S.t < 1.15 ? -0.12 * Math.sin(Math.min(1, S.t / 0.5) * 1.57) : S.t < 1.42 ? (S.t - 1.15) / 0.27 : S.t < 2.2 ? 1 : 1 - clamp((S.t - 2.2) / 0.7, 0, 1);
    if (!S.hit && S.t >= 1.22) { S.hit = true; g.fx.removeTelegraph(S.tel); g.audio.play('swing', { vol: 0.7, rate: 0.6 }); for (const q of [p, ...(g.party || [])]) { const dx = q.x - w.x, dz = q.z - w.z; if (q.dead || Math.hypot(dx, dz) > R + q.radius || Math.abs(wrapAngle(Math.atan2(dx, dz) - S.a)) > 1.05 || Math.abs(q.y - w.root.position.y) > 3) continue; q.takeHit({ dmg: Math.round(q.stats && q.stats.maxHp ? 18 + g.floorDef.lv[1] * 1.4 : 30), src: { x: w.x, z: w.z, y: w.root.position.y, lv: g.floorDef.lv[0] + 2, onParried() {} }, knock: 2.4, heavy: true, dir: [dx, dz] }); } g.fx.leaves(new V3(w.x + Math.sin(S.a) * 2.5, w.root.position.y + 2, w.z + Math.cos(S.a) * 2.5), 12, 1.4); }
    if (S.t > 2.9) { this.halt(w, g); w.cd = rand(2.2, 3.6); }
  }
  put(w) { w.root.position.set(w.x, this.H(w.x, w.z), w.z); this.col.moveCircle(w.box, w.x, w.z); Object.assign(w.lod, { x0: w.x - 4, x1: w.x + 4, z0: w.z - 4, z1: w.z + 4 }); }
  // fire near them: they shrink back for a while
  scare(x, z, r, sec = 14) { let n = 0; for (const w of this.list) if (Math.hypot(w.x - x, w.z - z) < r) { w.calm = Math.max(w.calm, sec); n++; } return n; }
  draw(g, t, tz, u) { g.fillStyle = 'rgba(214,150,52,0.95)'; for (const w of this.list) if (w.k > 0.28) { g.beginPath(); g.arc(t(w.hx), tz(w.hz), u(2.6), 0, 7); g.fill(); } }
}
// where they stand: beside the roads, the more of them the further in
export function planWalkers({ seed, paths, gate, far, free, at, grove }) {
  const rng = new RNG(seed * 17 + 5), out = []; for (const p of paths) { let run = rng.range(20, 60); for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az); let u = run; while (u < L) {
    const x = ax + (bx - ax) * u / L, z = az + (bz - az) * u / L, k = clamp((Math.hypot(x - gate[0], z - gate[1]) - 90) / far, 0, 1), nx = -(bz - az) / L, nz = (bx - ax) / L; let ok = false;
    for (const s of rng.chance(0.5) ? [1, -1] : [-1, 1]) { const o = rng.range(6.6, 8.2), hx = x + nx * s * o, hz = z + nz * s * o, wx = x + nx * s * 1.3, wz = z + nz * s * 1.3; if (ok || at(hx, hz) < 5.6 || !free(hx, hz, 2.6) || !free(wx, wz, 2.2) || grove.near(hx, hz, 2.6) || grove.near(wx, wz, 2.4) || out.some((q) => Math.hypot(q.x - hx, q.z - hz) < 26)) continue; out.push({ x: hx, z: hz, hx, hz, wx, wz, k, s: rng.range(0.92, 1.18), face: Math.atan2(x - hx, z - hz), seed: rng.range(0, 6) }); ok = true; }
    u += ok ? rng.range(70, 110) * (1.35 - k * 0.7) : 12; } run = u - L; } } return out;
}

// the three lamps of the wardens: beside the roads of the deep forest, each where it calms the most trees, far from one another
export function planLamps({ paths, at, free, grove, trees }) {
  const C = [], out = []; for (const p of paths) for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az); for (let u = 8; u < L; u += 16) for (const s of [1, -1]) {
    const x = ax + (bx - ax) * u / L - (bz - az) / L * s * 5.6, z = az + (bz - az) * u / L + (bx - ax) / L * s * 5.6; if (at(x, z) < 4.6 || !free(x, z, 1.8) || grove.near(x, z, 2.2) || trees.some((q) => Math.hypot(q.hx - x, q.hz - z) < 8 || Math.hypot(q.wx - x, q.wz - z) < 7)) continue;
    C.push({ x, z, n: trees.reduce((n, q) => n + (q.k > 0.5 && Math.hypot(q.hx - x, q.hz - z) < LAMP_R * 0.92 ? 1 : 0), 0) }); } }
  for (const gap of [520, 380, 240, 0]) while (out.length < 3) { const b = C.filter((c) => out.every((o) => Math.hypot(o[0] - c.x, o[1] - c.z) >= Math.max(gap, 12))).sort((a, c) => c.n - a.n)[0]; if (!b || (gap && b.n < 2)) break; out.push([b.x, b.z]); }
  return out;
}

// ------------------------------------------------------------------ shafts of light between the crowns (木漏れ日), round the player
export class Shafts {
  constructor(theme, H, ok) {
    const g = new THREE.BufferGeometry(), q = [], uv = []; for (const a of [0, 1.047, 2.094]) { const c = Math.cos(a), s = Math.sin(a), P = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]; for (const k of [0, 1, 2, 0, 2, 3]) { q.push(P[k][0] * c, P[k][1], P[k][0] * s); uv.push(P[k][0] + 0.5, P[k][1]); } } g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, col: { value: new THREE.Color(theme.sunLight) }, at: { value: new V3() }, a: { value: 1 } },
      vertexShader: 'uniform vec3 at; varying vec2 v; varying float f, id; void main() { v = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vec3 o = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float d = distance(o.xz, at.xz); f = smoothstep(46.0, 30.0, d) * smoothstep(4.0, 11.0, distance(w.xz, cameraPosition.xz)); id = o.x * 0.37 + o.z * 0.23; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform float t, a; uniform vec3 col; varying vec2 v; varying float f, id; void main() { float e = 1.0 - abs(v.x - 0.5) * 2.0, k = e * e * (3.0 - 2.0 * e) * smoothstep(0.0, 0.2, v.y) * smoothstep(1.0, 0.3, v.y) * f * (0.7 + 0.3 * sin(t * 0.5 + id)); gl_FragColor = vec4(col * k * 0.085 * a, 1.0); }' });
    this.N = 7; this.S = 13; this.mesh = new THREE.InstancedMesh(g, this.m, this.N * this.N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.H = H; this.ok = ok; this.c = null; this.group = this.mesh;
  }
  update(dt, x, z, a) {
    const u = this.m.uniforms; u.t.value += dt; u.at.value.set(x, 0, z); u.a.value = damp(u.a.value, a, 2, dt); this.mesh.visible = u.a.value > 0.02; const ci = Math.round(x / this.S), cj = Math.round(z / this.S); if (this.c && this.c[0] === ci && this.c[1] === cj) return; this.c = [ci, cj];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, -0.34)), h = this.N >> 1; let n = 0;
    for (let i = -h; i <= h; i++) for (let j = -h; j <= h; j++) { const s = Math.sin((ci + i) * 127.1 + (cj + j) * 311.7) * 43758.5453, r = s - Math.floor(s), r2 = (r * 97.3) % 1, px = (ci + i + r - 0.5) * this.S, pz = (cj + j + r2 - 0.5) * this.S, on = r2 > 0.36 && this.ok(px, pz); m.compose(new V3(px, on ? this.H(px, pz) - 0.4 : -500, pz), q, new V3(1.6 + r * 3.2, on ? 9.5 : 0.001, 1.6 + r * 3.2)); this.mesh.setMatrixAt(n++, m); } this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ the hall of the tree king: three hard stumps and the roots over its floor
// at: [[x, z]] the middles, r, h; put(mesh): into the level's group
export function hallOfRoots({ theme, x, z, y, R, stumps, door, put, seed }) {
  const rng = new RNG(seed * 3 + 7), nz = new Noise2D(seed), M = toonMat({ color: 0xffffff, map: barkTex(theme.trunk), vertexColors: true, noCache: true }), ringM = toonMat({ color: 0xffffff, map: stumpTex(), noCache: true }), ink = 0x40302a, G = new THREE.Group(), P = [], moss = new THREE.Color('#93bd58'), c = new THREE.Color();
  const paint = (g, k = 1) => { const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const m = k * smoothstep(0.35, 0.8, n.getY(i) + nz.noise(p.getX(i) * 0.7, p.getZ(i) * 0.7) * 0.6); c.setRGB(0.94, 0.9, 0.88).lerp(moss, m * 0.8); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  for (let i = 0; i < 26; i++) { // from the middle out to the walls and up them
    const a0 = i / 26 * 6.283 + rng.range(-0.1, 0.1), pts = [], rad = []; let a = a0; const bend = rng.range(-0.02, 0.02), up = rng.range(3, 11), r0 = rng.range(0.22, 0.52); if (Math.abs(wrapAngle(a0 - door)) < 0.27) continue;
    for (let q = 2.4; q < R - 0.7; q += 1.1) { a += bend + nz.noise(q * 0.2, i) * 0.03; let px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q; for (const s of stumps) { const dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz) || 1, m = s.r + 0.7; if (d < m) { px = s.x + dx / d * m; pz = s.z + dz / d * m; } } const h = 0.03 + 0.09 * nz.noise(q * 0.5, i + 40); pts.push([px, y + h, pz]); rad.push(r0 * (1 - 0.45 * q / R) * (1 + 0.2 * nz.noise(q, i + 9))); }
    const e = pts[pts.length - 1]; for (let k = 1; k <= 6; k++) { a += rng.range(-0.02, 0.02); pts.push([x + Math.sin(a) * (R - 0.35), y + up * k / 6, z + Math.cos(a) * (R - 0.35)]); rad.push(0.24 * (1 - k / 7)); } void e; { const g = limb(pts, rad, 8, 1.1, 0.2, i + 3), u = g.attributes.uv; for (let q = 0; q < u.count; q++) u.setY(q, u.getY(q) * 0.4); P.push(paint(g)); }
    for (let q = 4; q < 16; q += rng.int(3, 6)) { const b = pts[q], s = rng.sign(), L = rng.range(1.6, 3.6), w = a0 + s * 0.8, e = [b[0] + Math.sin(w) * L, y - 0.06, b[2] + Math.cos(w) * L]; if (stumps.some((t) => Math.hypot(e[0] - t.x, e[2] - t.z) < t.r + 0.4) || Math.hypot(e[0] - x, e[2] - z) > R - 0.8) continue; P.push(paint(bough([b[0], b[1], b[2]], e, rad[q] * 0.6, 0.04, { seed: i * 9 + q, n: 5, seg: 6, wander: 0.22 }))); }
  }
  for (const s of stumps) { // broad, hard, a step high
    const n = 26, prof = [[1.16, -0.05], [1.07, 0.12], [1.01, 0.3], [1.0, s.h - 0.03], [0.97, s.h]], pos = [], uv = [], id = [], q = new RNG(s.x * 7 + s.z), nn = new Noise2D(Math.round(s.x * 13)); void q;
    prof.forEach(([k, h], j) => { for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, w = 1 + nn.noise(Math.cos(a) * 1.3, Math.sin(a) * 1.3) * 0.1 + Math.max(0, Math.sin(a * 5 + s.x)) * 0.1 * (k - 0.97) * 5; pos.push(s.x + Math.sin(a) * s.r * k * w, y + h, s.z + Math.cos(a) * s.r * k * w); uv.push(i / n * 9, j * 0.2); } });
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; id.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); P.push(paint(g.toNonIndexed(), 0.5));
    const top = [s.x, y + s.h, s.z], tp = [...top], tu = [0.5, 0.5], ti = [], j0 = (prof.length - 1) * (n + 1); for (let i = 0; i <= n; i++) { tp.push(pos[(j0 + i) * 3], y + s.h, pos[(j0 + i) * 3 + 2]); tu.push(0.5 + Math.sin(i / n * 6.2832) * 0.485, 0.5 + Math.cos(i / n * 6.2832) * 0.485); if (i < n) ti.push(0, i + 1, i + 2); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); tg.setIndex(ti); tg.computeVertexNormals(); const tm = new THREE.Mesh(tg, ringM); tm.receiveShadow = true; G.add(tm);
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + s.x, e = [s.x + Math.sin(a) * (s.r + 1.3), y - 0.05, s.z + Math.cos(a) * (s.r + 1.3)]; P.push(paint(bough([s.x + Math.sin(a) * s.r * 0.86, y + 0.3, s.z + Math.cos(a) * s.r * 0.86], e, 0.24, 0.05, { seed: i + 5, n: 4, arch: 0.05 }))); }
  }
  const m = new THREE.Mesh(merge(P), M); m.receiveShadow = true; m.castShadow = true; G.add(m, addOutline(m, 0.03, ink)); G.still = true; put(G); return G;
}
