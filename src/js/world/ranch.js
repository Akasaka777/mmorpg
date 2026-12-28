// The ranch ruins of 荒角の牧草地 (floor 2, v0.15): old paddocks laid out over the hills, parted by wooden fences and dry-stone
// walls. Every side has its gateway and has fallen in here and there, so there is always a way through; what still stands is low:
// one can look, strike and jump over it, the beasts leap it as they come (actor.js: vault), and only a headlong charge ends on it.
// Also the round bales of hay left behind, the shells of the old barns, and (lair.js) the walls in an area boss's ground.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG } from '../core/util.js';
import { toonMat, addOutline } from '../render/toon.js';
import { box } from './buildings.js';
import * as T from '../render/textures.js';

const PIECE = 2.4; // metres of fence or wall per piece
export const LOW = { wood: 0.68, stone: 0.8 }; // how high one has to be off the ground to clear it

// ------------------------------------------------------------------ geometry (vertex colours)
const C = new THREE.Color();
function tint(g, hex, k0 = 1, k1 = 1) { // darker at the foot (k0) than at the top (k1)
  if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, c = new Float32Array(p.count * 3); g.computeBoundingBox(); const { min, max } = g.boundingBox, h = Math.max(1e-3, max.y - min.y); C.set(hex);
  for (let i = 0; i < p.count; i++) { const k = k0 + (k1 - k0) * (p.getY(i) - min.y) / h; c[i * 3] = C.r * k; c[i * 3 + 1] = C.g * k; c[i * 3 + 2] = C.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n); return g;
}
const mv = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
// a stone with its corners knocked off
function stone(rng, w, h, d, hi) { const g = new THREE.BoxGeometry(w, h, d, hi ? 2 : 1, 1, hi ? 2 : 1), p = g.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!m.has(k)) { const cx = Math.abs(p.getX(i)) > w * 0.4 && Math.abs(p.getZ(i)) > d * 0.4 ? (hi ? 0.8 : 0.93) : 1; m.set(k, [cx + rng.range(-0.07, 0.07), 1 + rng.range(-0.1, 0.1), cx + rng.range(-0.07, 0.07)]); } const j = m.get(k); p.setXYZ(i, p.getX(i) * j[0], p.getY(i) * j[1], p.getZ(i) * j[2]); } return g; }
const WOOD = ['#a47a4e', '#94693f', '#b18a5c'], STONE = ['#b9b0a2', '#a89f94', '#c9c0ae', '#9c958f'], MOSS = '#86a054';

// v: 0-2 whole, 3 a post with its rails down, 4 a post alone (the end of a run). Along +x from 0 to PIECE
function fenceGeo(v) {
  const rng = new RNG(71 + v * 13), P = [], w = () => WOOD[Math.floor(rng.next() * 3)];
  P.push(tint(mv(new THREE.CylinderGeometry(0.1, 0.13, 1.42, 7), 0, 0.58, 0, 0, rng.range(0, 3), rng.range(-0.05, 0.05)), w(), 0.72, 1.05), tint(mv(new THREE.ConeGeometry(0.105, 0.12, 7), 0, 1.34, 0), '#c6a074'));
  const rail = (y0, y1, z, l = PIECE + 0.26) => { const a = Math.atan2(y1 - y0, PIECE), g = new THREE.CylinderGeometry(0.052, 0.066, l, 6); g.rotateZ(Math.PI / 2 + a); P.push(tint(g.translate(PIECE / 2, (y0 + y1) / 2, z), w(), 0.9, 1.06)); };
  const rope = (y) => P.push(tint(mv(new THREE.TorusGeometry(0.125, 0.026, 5, 9), 0, y, 0.01, Math.PI / 2), '#d8c290'));
  if (v < 3) { rail(0.46 + rng.range(-0.04, 0.04), 0.46 + rng.range(-0.04, 0.04), 0.11); rail(0.94 + rng.range(-0.05, 0.05), 0.94 + rng.range(-0.05, 0.05), 0.11); rope(0.46); rope(0.94); if (v === 2) { const g = new THREE.CylinderGeometry(0.045, 0.055, 2.5, 6); g.rotateZ(1.2); P.push(tint(g.translate(PIECE / 2, 0.7, 0.2), w(), 0.9, 1.05)); } }
  if (v === 3) { const g = new THREE.CylinderGeometry(0.052, 0.066, 2.2, 6); g.rotateZ(Math.PI / 2 - 0.42); P.push(tint(g.translate(1.0, 0.5, 0.11), w(), 0.85, 1.05)); const q = new THREE.CylinderGeometry(0.05, 0.06, 1.7, 6); q.rotateZ(Math.PI / 2); q.rotateY(0.5); P.push(tint(q.translate(1.3, 0.07, 0.35), w(), 0.85, 1)); rope(0.94); }
  for (let i = 0; i < 5; i++) { const a = rng.range(0, 6.28), g = new THREE.ConeGeometry(0.03, rng.range(0.22, 0.4), 3); g.rotateZ(rng.range(-0.4, 0.4)); P.push(tint(g.translate(Math.cos(a) * 0.18, 0.13, Math.sin(a) * 0.18), '#8fc05c', 0.8, 1.15)); } // grass about its foot
  return mergeGeometries(P);
}
// the same from a distance: a post and two plain rails
function fenceFar(v) { const P = [tint(new THREE.BoxGeometry(0.16, 1.36, 0.16).translate(0, 0.58, 0), WOOD[0], 0.75, 1.05)]; if (v < 3) for (const y of [0.46, 0.94]) P.push(tint(new THREE.BoxGeometry(PIECE, 0.09, 0.09).translate(PIECE / 2, y, 0.11), WOOD[1])); if (v === 3) P.push(tint(new THREE.BoxGeometry(2, 0.09, 0.09).rotateZ(-0.42).translate(1.0, 0.5, 0.11), WOOD[1])); return mergeGeometries(P); }
// a run of dry-stone wall: three courses, two stones deep, and coping stones set on edge; v 3: half of it fallen
function wallGeo(v, hi) {
  const rng = new RNG(310 + v * 17), P = [], put = (g, x, y, z, ry = 0, rz = 0, c = null) => P.push(tint(mv(g, x, y, z, 0, ry, rz), c || STONE[Math.floor(rng.next() * 4)], 0.8, 1.05)), H = 0.29;
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) for (let x = r % 2 ? -0.06 : 0.0; x < PIECE - 0.12;) { const w = Math.min(rng.range(0.42, 0.72), PIECE + 0.06 - x); if (!(v === 3 && r > 0 && x > 0.5 + r * 0.05 && x < 2.0 - r * 0.05)) put(stone(rng, w * 1.02, H * rng.range(0.98, 1.1), 0.36 - r * 0.02, hi), x + w / 2, H * (r + 0.44), s * (0.17 - r * 0.02), rng.range(-0.05, 0.05), 0, rng.chance(0.14) ? MOSS : null); x += w; }
  if (v < 3) for (let x = 0.12; x < PIECE; x += 0.24) put(stone(rng, 0.2, rng.range(0.24, 0.34), 0.5, hi), x, H * 3 + 0.1, 0, rng.range(-0.12, 0.12), rng.range(-0.2, 0.2), rng.chance(0.2) ? MOSS : null);
  else for (let i = 0; i < 9; i++) put(stone(rng, rng.range(0.24, 0.46), 0.24, rng.range(0.22, 0.4), hi), rng.range(0.5, 2.0), 0.1, rng.range(0.4, 1.0) * (i % 2 ? 1 : -1), rng.range(0, 3), rng.range(-0.3, 0.3));
  return mergeGeometries(P);
}
// far off only its bulk is drawn (it lies inside the stones)
const coreGeo = () => tint(new THREE.BoxGeometry(PIECE, 1.04, 0.5).translate(PIECE / 2, 0.42, 0), '#a59c90', 0.86, 1.05);
// a round bale of hay, lying on its side: axis along z
let _bale = null;
export function baleGeo() {
  if (_bale) return _bale; const rng = new RNG(5), P = [], R = 0.8, W = 1.2, sh = ['#e2c069', '#d6b058', '#ecd084', '#cda54e'];
  { const g = new THREE.CylinderGeometry(R, R, W, 26, 3, true); g.rotateX(Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + Math.sin(a * 9 + p.getZ(i) * 3) * 0.014; p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } P.push(tint(g, sh[0], 0.86, 1.06)); }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const r0 = R * i / 7, r1 = R * (i + 1) / 7, c = new THREE.RingGeometry(r0, r1 * 1.002, 22, 1); if (s < 0) c.rotateY(Math.PI); P.push(tint(c.translate(0, 0, s * (W / 2 + 0.05 - i * 0.007)), sh[i % 2 ? 3 : 2], 0.9, 1.06)); } // its rolled-up layers
  for (const z of [-0.36, 0, 0.36]) P.push(tint(new THREE.TorusGeometry(R + 0.012, 0.016, 4, 28).translate(0, 0, z), '#a07840')); // twine
  for (let i = 0; i < 30; i++) { const a = rng.range(0, 6.283), z = rng.range(-W / 2, W / 2), l = rng.range(0.1, 0.24), g = new THREE.ConeGeometry(0.014, l, 3); g.rotateZ(rng.range(-1.2, 1.2)); g.translate(0, R + l * 0.25, 0); g.rotateZ(a); P.push(tint(g.translate(0, 0, z), sh[i % 4], 0.95, 1.1)); } // straws standing off
  return (_bale = mergeGeometries(P));
}
export const hayMat = () => toonMat({ vertexColors: true, side: THREE.DoubleSide });

// ------------------------------------------------------------------ the plan
// zones: the hunting grounds; free(x, z): nothing built, no road, no water there. Returns { runs, bales, barns }:
// a run = { kind, x0, z0, ux, uz, n, skip: Set of missing pieces, down: Set of fallen ones }
export function planRanch({ seed, zones, free, area }) {
  const rng = new RNG(seed * 11 + 41), runs = [], bales = [], barns = [], spots = [];
  const lay = (x0, z0, x1, z1, kind, gates = 1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / PIECE)), ux = (x1 - x0) / n, uz = (z1 - z0) / n, r = { kind, x0, z0, ux, uz, n, skip: new Set(), down: new Set() };
    for (let g = 0; g < gates; g++) { const a = rng.int(2, Math.max(2, n - 5)); for (let i = 0; i < 3; i++) r.skip.add(a + i); }
    for (let i = 0; i < n; i++) { const ok = [0, 0.5, 1].every((t) => free(x0 + ux * (i + t), z0 + uz * (i + t))); if (!ok || (kind === 'wood' && rng.chance(0.07))) r.skip.add(i); else if (rng.chance(0.09)) r.down.add(i); }
    if (r.skip.size < n) runs.push(r);
  };
  // cols x rows paddocks, w x d metres each, turned by ang about c; neighbours share their sides
  const yard = (c, ang, cols, rows, w, d, gates) => {
    const cs = Math.cos(ang), sn = Math.sin(ang), at = (u, v) => [c[0] + (u - cols / 2) * w * cs - (v - rows / 2) * d * sn, c[1] + (u - cols / 2) * w * sn + (v - rows / 2) * d * cs];
    const ku = rng.chance(0.5) ? 'stone' : 'wood', kv = rng.chance(0.4) ? ku : ku === 'stone' ? 'wood' : 'stone';
    for (let v = 0; v <= rows; v++) for (let u = 0; u < cols; u++) lay(...at(u, v), ...at(u + 1, v), rng.chance(0.85) ? ku : kv, gates);
    for (let u = 0; u <= cols; u++) for (let v = 0; v < rows; v++) lay(...at(u, v), ...at(u, v + 1), rng.chance(0.85) ? kv : ku, gates);
    for (let i = 0; i < cols * rows; i++) { const m = rng.int(1, 4), [bx, bz] = at(rng.range(0.15, 0.85) + (i % cols), rng.range(0.15, 0.85) + Math.floor(i / cols)); for (let k = 0; k < m; k++) { const x = bx + rng.range(-5, 5), z = bz + rng.range(-5, 5); if (free(x, z) && !bales.some((b) => Math.hypot(b.x - x, b.z - z) < 2.4)) bales.push({ x, z, a: rng.range(0, 3.14), s: rng.range(0.92, 1.12) }); } }
    return at;
  };
  zones.forEach((zn, i) => { // the hunting grounds lie in old paddocks, their walls running through the middle of them
    const r = zn.r + 7, ang = rng.range(0, 1.57), one = zn.def === 0; spots.push({ c: zn.c, r: r * 1.35 }); void i;
    yard(zn.c, ang, one ? 1 : 2, one ? 1 : rng.chance(0.6) ? 2 : 1, one ? r * 1.8 : r, one ? r * 1.8 : r * 1.2, 2);
  });
  for (let k = 0, got = 0; k < 900 && got < 64; k++) { // and more of them all over the hills
    const c = [rng.range(area.x0, area.x1), rng.range(area.z0, area.z1)], cols = rng.int(1, 3), rows = rng.int(1, 2), w = rng.range(26, 46), d = rng.range(24, 40), r = Math.hypot(cols * w, rows * d) / 2;
    if (!free(c[0], c[1]) || spots.some((q) => Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) < q.r + r * 0.8)) continue; got++; spots.push({ c, r });
    const ang = rng.range(0, 1.57); yard(c, ang, cols, rows, w, d, 1);
    if (got % 4 === 0) for (let t = 0; t < 8; t++) { // a barn, square to its paddock, where the whole of its floor is free
      const x = c[0] + rng.range(-5 - t, 5 + t), z = c[1] + rng.range(-5 - t, 5 + t), a = -ang + (rng.chance(0.5) ? Math.PI / 2 : 0), cs = Math.cos(a), sn = Math.sin(a); if (bales.some((b) => Math.hypot(b.x - x, b.z - z) < 8.5)) continue;
      let ok = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].every(([p, q]) => free(x + p, z + q)); for (let u = -5.4; ok && u < 5.5; u += 1.35) for (let v = -4.2; ok && v < 4.3; v += 1.4) ok = free(x + u * cs + v * sn, z - u * sn + v * cs); if (ok) { barns.push({ x, z, a }); break; }
    }
  }
  // no fence and no wall runs across the floor of a barn
  for (const b of barns) { const c = Math.cos(b.a), s = Math.sin(b.a), on = (x, z) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * s) < 5.5 && Math.abs(dx * s + dz * c) < 4.2; }; for (const r of runs) for (let i = 0; i < r.n; i++) if ([0, 0.5, 1].some((t) => on(r.x0 + r.ux * (i + t), r.z0 + r.uz * (i + t)))) r.skip.add(i); }
  return new Ranch(runs, bales, barns);
}

class Ranch {
  constructor(runs, bales, barns) { this.runs = runs; this.bales = bales; this.barns = barns; this.CELL = 24; this.grid = new Map(); this.points = [];
    for (const r of runs) for (let i = 0; i < r.n; i++) if (!r.skip.has(i)) { const p = [r.x0 + r.ux * (i + 0.5), r.z0 + r.uz * (i + 0.5), -r.uz / Math.hypot(r.ux, r.uz), r.ux / Math.hypot(r.ux, r.uz)], k = Math.floor(p[0] / this.CELL) + ',' + Math.floor(p[1] / this.CELL); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(p); this.points.push(p); } }
  around(x, z, r) { const S = this.CELL, out = []; for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) for (const p of this.grid.get(i + ',' + j) || []) if (Math.hypot(p[0] - x, p[1] - z) <= r) out.push(p); return out; }
  near(x, z, r) { return this.around(x, z, r + 1.2).length > 0 || this.bales.some((b) => Math.hypot(b.x - x, b.z - z) < r + 1) || this.barns.some((b) => Math.hypot(b.x - x, b.z - z) < r + 7); }
  // the colliders, the meshes (in tiles, with their distances for the level of detail) and the barns (into Builder B)
  build({ H, col, barnB, quality, seed }) {
    const group = new THREE.Group(), lod = [], TILE = 80, tiles = new Map(), rng = new RNG(seed * 7 + 3), cast = quality !== 'low'; group.name = 'ranch';
    const tile = (x, z) => { const i = Math.floor(x / TILE), j = Math.floor(z / TILE), k = i + ',' + j; if (!tiles.has(k)) tiles.set(k, { x0: i * TILE, z0: j * TILE, wood: [[], [], [], [], []], stone: [[], [], [], []], bales: [] }); return tiles.get(k); };
    for (const r of this.runs) {
      const L = Math.hypot(r.ux, r.uz), yaw = Math.atan2(-r.uz, r.ux), on = (i) => i >= 0 && i < r.n && !r.skip.has(i);
      const mat = (i) => { const x = r.x0 + r.ux * i, z = r.z0 + r.uz * i, y = H(x, z), dy = H(x + r.ux, z + r.uz) - y, k = 1 / PIECE; return [new THREE.Matrix4().set(r.ux * k, 0, -r.uz / L, x, dy * k, 1, 0, y - 0.03, r.uz * k, 0, r.ux / L, z, 0, 0, 0, 1), x, z]; }; // sheared along the slope; posts and stones stay upright
      for (let i = 0; i < r.n; i++) { if (!on(i)) continue; const [m, x, z] = mat(i), t = tile(x, z), v = r.down.has(i) ? 3 : Math.floor(rng.next() * 3); t[r.kind][v].push(m); if (r.kind === 'wood' && !on(i + 1)) t.wood[4].push(mat(i + 1)[0]); }
      // one box for up to five pieces in a row (fallen ones stand open)
      for (let i = 0; i < r.n; i++) { if (!on(i) || r.down.has(i)) continue; let j = i; while (j - i < 5 && on(j) && !r.down.has(j)) j++; const mid = (i + j) / 2, x = r.x0 + r.ux * mid, z = r.z0 + r.uz * mid; col.addBox(x, z, (j - i) * L / 2 + 0.08, r.kind === 'wood' ? 0.1 : 0.32, -yaw, { h: 1.2, y0: H(x, z) - 0.6, camera: false, low: LOW[r.kind], tag: r.kind === 'wood' ? 'fence' : 'wall' }); i = j - 1; }
    }
    for (const b of this.bales) { const t = tile(b.x, b.z), e = new THREE.Matrix4().makeRotationY(b.a), y = H(b.x, b.z); e.scale(new THREE.Vector3(b.s, b.s, b.s)); e.setPosition(b.x, y + 0.72 * b.s, b.z); t.bales.push(e); col.addCircle(b.x, b.z, 0.85 * b.s); }
    const WM = toonMat({ vertexColors: true, side: THREE.DoubleSide }), fence = [0, 1, 2, 3, 4].map(fenceGeo), wall = [0, 1, 2, 3].map((v) => wallGeo(v)), far0 = [0, 1, 2, 3, 4].map(fenceFar), core = coreGeo(), ink = 0x4a3426, ink2 = 0x4c4650;
    const mk = (geo, list, g, ot, c) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, WM, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); if (ot) g.add(addOutline(m, ot, c)); };
    for (const t of tiles.values()) { // whole stretches from afar; close by every rail, rope and stone, with outlines
      const far = new THREE.Group(), near = new THREE.Group(), box4 = { x0: t.x0 - 3, x1: t.x0 + TILE + 3, z0: t.z0 - 3, z1: t.z0 + TILE + 3 };
      t.wood.forEach((l, v) => { mk(far0[v], l, far); mk(fence[v], l, near, 0.022, ink); }); mk(core, [...t.stone[0], ...t.stone[1], ...t.stone[2]], far); t.stone.forEach((l, v) => mk(wall[v], l, near, 0.026, ink2)); mk(baleGeo(), t.bales, far, 0.03, ink);
      group.add(far, near); lod.push({ g: far, ...box4, d: quality === 'low' ? 170 : 300 }, { g: near, ...box4, d: 46, detail: true });
    }
    for (const b of this.barns) barn(barnB(b), b.x, H(b.x, b.z), b.z, b.a, new RNG(Math.round(b.x * 3 + b.z)));
    return { group, lod };
  }
  // on the map: walls in grey, fences in brown, bales as dots, barns as frames
  draw(g, t, tz, u) {
    for (const r of this.runs) { g.strokeStyle = r.kind === 'wood' ? 'rgba(122,82,44,0.9)' : 'rgba(104,98,104,0.95)'; g.lineWidth = r.kind === 'wood' ? 1.5 : 2.6; g.lineCap = 'butt';
      for (let i = 0; i < r.n; i++) { if (r.skip.has(i)) continue; let j = i; while (j < r.n && !r.skip.has(j)) j++; g.beginPath(); g.moveTo(t(r.x0 + r.ux * i), tz(r.z0 + r.uz * i)); g.lineTo(t(r.x0 + r.ux * j), tz(r.z0 + r.uz * j)); g.stroke(); i = j; } }
    g.fillStyle = '#d8b455'; for (const b of this.bales) { g.beginPath(); g.arc(t(b.x), tz(b.z), u(1.2), 0, 7); g.fill(); }
    for (const b of this.barns) { g.save(); g.translate(t(b.x), tz(b.z)); g.rotate(-b.a); g.fillStyle = 'rgba(150,84,58,0.9)'; g.fillRect(-u(5), -u(3.6), u(10), u(7.2)); g.restore(); }
  }
}

// the shell of a barn: posts and beams, some of its red boards, bare rafters over half of it
function barn(B, x, y, z, ry, rng) {
  const g = new THREE.Group(), W = 9.6, D = 7, h = 3.4, rh = 2.3, wood = toonMat({ map: T.woodPlanks('#8a6442') }), red = toonMat({ map: T.boardTex('#b4553f') }), old = toonMat({ map: T.boardTex('#9c7a5c') }), pale = toonMat({ map: T.stoneBlocks('#bdb3a4', 'ranch') });
  const P = (geo, m, px, py, pz, r = 0, op = {}) => B.piece(g, geo, m, px, py, pz, r, op), hit = (lx, lz, hx, hz, o) => { const [cx, cz] = B.lw(x, z, ry, lx, lz); B.collideBox(cx, cz, hx, hz, ry, o); };
  P(box(W + 0.5, 2.4, D + 0.5, 2), pale, 0, -1.0, 0, 0, { ot: 0.03 }); // (its footing reaches down the slope)
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) { P(box(0.3, h, 0.3, 1), wood, sx * W / 2, h / 2, sz * D / 2, 0, { ot: 0.03 }); hit(sx * W / 2, sz * D / 2, 0.2, 0.2, { h: h + 5 }); }
  for (const sz of [-1, 1]) P(box(W + 0.4, 0.26, 0.26, 1), wood, 0, h, sz * D / 2, 0, { ot: 0.03 }); for (const sx of [-1, 0, 1]) P(box(0.24, 0.24, D, 1), wood, sx * W / 2, h, 0, 0, { ot: 0.03 });
  P(box(W * 0.62, 0.24, 0.24, 1), wood, -W * 0.19, h + rh, 0, 0, { ot: 0.03 });
  const L = Math.hypot(D / 2 + 0.4, rh), a = Math.atan2(rh, D / 2); for (let i = 0; i < 7; i++) { const px = -W / 2 + i * W / 9.2; if (i > 5 && rng.chance(0.6)) continue; for (const s of [-1, 1]) P(box(0.16, 0.18, L, 1), wood, px, h + rh / 2, s * D / 4, 0, { rx: s * a, ot: 0.024 }); }
  for (let i = 0; i < 9; i++) if (rng.chance(0.5)) P(box(1.4, 0.07, L * 0.46, 1), i % 2 ? old : red, -W / 2 + 0.7 + rng.int(0, 3) * 1.45, h + rh * (i % 3 ? 0.3 : 0.72) + 0.12, (i % 2 ? 1 : -1) * D * (i % 3 ? 0.35 : 0.14), 0, { rx: (i % 2 ? 1 : -1) * a, ot: 0.02 });
  // the boards that are left: the back wall, part of one side
  for (let i = 0; i < 12; i++) { if (rng.chance(0.16)) continue; const hh = h * (rng.chance(0.25) ? rng.range(0.35, 0.75) : 0.97); P(box(0.76, hh, 0.09, 1), i % 5 === 3 ? old : red, -W / 2 + 0.44 + i * 0.795, hh / 2 + 0.1, -D / 2 - 0.1, 0, { rz: rng.range(-0.02, 0.02), ot: 0.02 }); }
  hit(0, -D / 2 - 0.1, W / 2, 0.14, { h: h + 5 });
  for (let i = 0; i < 6; i++) { if (rng.chance(0.2)) continue; const hh = h * rng.range(0.5, 0.97); P(box(0.09, hh, 0.76, 1), i % 4 === 2 ? old : red, -W / 2 - 0.1, hh / 2 + 0.1, -D / 2 + 0.44 + i * 0.8, 0, { rx: rng.range(-0.02, 0.02), ot: 0.02 }); }
  hit(-W / 2 - 0.1, -D / 2 + 2.6, 0.14, 2.6, { h: h + 5 });
  { const m = hayMat(); for (const [bx, bz, by] of [[-3.4, -2.2, 0.98], [-1.6, -2.3, 0.98], [-2.5, -2.25, 2.4]]) P(baleGeo(), m, bx, by, bz, 0, { ot: 0.03 }); hit(-2.5, -2.25, 1.8, 0.7, { h: 3, camera: false }); }
  B.place(g, x, y, z, ry);
}

// ------------------------------------------------------------------ the walls inside an area boss's ground, which can be broken
// at: [[angle, radius, half length in pieces]] about c. Each: { x, z, nx, nz (towards the middle), hx, up, box, mesh }; smash(w) / mend()
export function lairWalls({ c, H, col, at }) {
  const group = new THREE.Group(), M4 = toonMat({ vertexColors: true, side: THREE.DoubleSide }), list = [], geos = [0, 1, 2].map((v) => wallGeo(v, true)), ruin = wallGeo(3, true); group.name = 'lairwalls';
  at.forEach(([a, r, n], k) => {
    const x = c[0] + Math.sin(a) * r, z = c[1] + Math.cos(a) * r, y = H(x, z), g = new THREE.Group(), g2 = new THREE.Group(), L = n * 2 * PIECE;
    for (let i = 0; i < n * 2; i++) { for (const [q, geo] of [[g, geos[(i + k) % 3]], [g2, ruin]]) { const m = new THREE.Mesh(geo, M4); m.position.set(-L / 2 + i * PIECE, -0.05, 0); m.scale.set(1, q === g ? 1.75 : 0.8, 1.35); m.castShadow = m.receiveShadow = true; addOutline(m, 0.03, 0x4c4650); q.add(m); } }
    for (const q of [g, g2]) { q.position.set(x, y, z); q.rotation.y = a; group.add(q); } g2.visible = false;
    const box1 = col.addBox(x, z, L / 2, 0.5, -a, { h: 2, y0: y - 0.5, camera: false, tag: 'lairwall' });
    list.push({ x, z, y, nx: -Math.sin(a), nz: -Math.cos(a), hx: L / 2, up: true, box: box1, whole: g, ruin: g2 });
  });
  const set = (w, up) => { w.up = up; w.box.off = !up; w.whole.visible = up; w.ruin.visible = !up; };
  return { group, list, smash: (w) => set(w, false), mend: () => list.forEach((w) => set(w, true)), at: (x, z, pad = 0) => list.find((w) => { if (!w.up) return false; const dx = x - w.x, dz = z - w.z, l = dx * w.nz - dz * w.nx, n = dx * w.nx + dz * w.nz; return Math.abs(l) < w.hx + pad && Math.abs(n) < 0.5 + pad; }) || null };
}
