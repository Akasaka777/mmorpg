// Trees, rocks and ground cover in detail (v0.7). Trees come in two builds of the same silhouette: a light one that fills the
// whole island and a rich one (leaf sprays, forked branches, roots) for the few dozen around the player. The ground cover is a
// patch of real blades, stones and small plants that travels with the player; every spot always grows the same thing.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, Noise2D, clamp, lerp, smoothstep, mixHex, lightOf, shadeOf } from '../core/util.js';
import { toonMat, outlineMat, hullGeometry, inkFor } from '../render/toon.js';
import * as T from '../render/textures.js';

const V3 = THREE.Vector3;
export const windU = { value: 0 }; // seconds; shared by everything that sways

// ---------------------------------------------------------------- geometry helpers (all return non-indexed position/normal/uv/color)
const flat = (g) => (g.index ? g.toNonIndexed() : g);
function paintV(g, fn) { const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); if (typeof c === 'number') a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = c; else { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
// texture coordinates from the side each face looks at (no seams, no poles)
function uvBox(g, tile) {
  g = flat(g); const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new V3(), b = new V3(), c = new V3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const n = b.clone().sub(a).cross(c.clone().sub(a)), x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z); [a, b, c].forEach((q, k) => { const u = y > x && y > z ? [q.x, q.z] : x > z ? [q.z, q.y] : [q.x, q.y]; uv[(i + k) * 2] = u[0] / tile; uv[(i + k) * 2 + 1] = u[1] / tile; }); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const smooth = (g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m; };
// a bent, tapering limb through the points (radii per point)
export function limb(pts, rad, seg = 7, tile = 1.1, wob = 0, seed = 1) {
  const n = pts.length, pos = [], uv = [], id = [], P = pts.map((p) => new V3(...p)), nz = new Noise2D(seed), ref = new V3(0.31, 0.12, 0.94).normalize(); let len = 0; const U = new V3(), W = new V3(), t = new V3();
  for (let i = 0; i < n; i++) { t.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); U.copy(ref).addScaledVector(t, -ref.dot(t)).normalize(); W.crossVectors(t, U); if (i) len += P[i].distanceTo(P[i - 1]); const ru = Math.max(1, Math.round(rad[0] * 6.28 / tile)); for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, r = rad[i] * (1 + (wob ? nz.noise(Math.cos(a) * 1.4 + i, Math.sin(a) * 1.4 + i * 0.6) * wob : 0)); pos.push(P[i].x + (U.x * Math.cos(a) + W.x * Math.sin(a)) * r, P[i].y + (U.y * Math.cos(a) + W.y * Math.sin(a)) * r, P[i].z + (U.z * Math.cos(a) + W.z * Math.sin(a)) * r); uv.push(k / seg * ru, len / tile); } }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; id.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals();
  const nn = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * (seg + 1), b = a + seg; const x = nn.getX(a) + nn.getX(b), y = nn.getY(a) + nn.getY(b), z = nn.getZ(a) + nn.getZ(b), l = Math.hypot(x, y, z) || 1; nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b, x / l, y / l, z / l); } // (one skin across the texture seam)
  return g.toNonIndexed();
}
// a limb from a to b with a sag/arch and a little wander
export function bough(a, b, r0, r1, o = {}) { const n = o.n || 5, rng = new RNG(o.seed || 1), pts = [], rad = []; for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(t * Math.PI) * (o.wander ?? 0.08); pts.push([lerp(a[0], b[0], t) + rng.range(-w, w), lerp(a[1], b[1], t) + Math.sin(t * Math.PI) * (o.arch || 0), lerp(a[2], b[2], t) + rng.range(-w, w)]); rad.push(lerp(r0, r1, Math.pow(t, o.pow || 0.85))); } return limb(pts, rad, o.seg || 6, o.tile || 0.9, o.wob || 0, o.seed); }
// a leafy cushion: lumpy, smooth shaded, dark below and towards the trunk
export function cushion(c, detail, o = {}) {
  const [x, y, z, r, sq = 0.86] = c, g = new THREE.IcosahedronGeometry(1, detail), nz = new Noise2D(o.seed || 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), d = p.getZ(i), k = 1 + (nz.noise(a * 1.5 + b * 0.8, d * 1.5 - b * 0.6) * 0.24 + (detail > 2 ? nz.noise(a * 3.6 + b * 2, d * 3.6 - b) * 0.1 : 0)); p.setXYZ(i, a * k * r, b * k * r * sq * (b < 0 ? 0.8 : 1), d * k * r); }
  const s = smooth(g), n = s.attributes.normal, q = s.attributes.position; if (o.up) for (let i = 0; i < n.count; i++) { const v = new V3(n.getX(i), n.getY(i), n.getZ(i)), w = new V3(q.getX(i) + x - o.up[0], (q.getY(i) + y - o.up[1]) * 1.1, q.getZ(i) + z - o.up[2]).normalize(); v.lerp(w, 0.42).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  s.translate(x, y, z); return uvBox(paintV(s, (px, py, pz, ny) => leafHue(o, tone(o, px, py, pz, ny))), 1.5);
}
const tone = (o, px, py, pz, ny) => { const y0 = o.y0 ?? 2, y1 = o.y1 ?? 5, v = smoothstep(y0, y1, py), rr = Math.hypot(px, pz) / (o.rad || 2); return 0.6 + 0.34 * v + 0.14 * clamp(ny, -1, 1) + 0.12 * clamp(rr, 0, 1.2) + (o.lift || 0); };
// the tone as a colour: the foot of the crown is a cool blue-green, its top catches a warm light
const leafHue = (o, t) => { const k = clamp((t - 0.6) / 0.58, 0, 1.2), [a, b, c] = o.cool || [0.52, 0.72, 1.2], [d, e, f] = o.warm || [1.2, 1.12, 0.96]; return new THREE.Color(lerp(a, d, k), lerp(b, e, k), lerp(c, f, k)); };
// sprays of leaves standing off the cushions (alpha-cut cards; their normals follow the cushion, so they take its light)
export function sprays(cl, n, size, o = {}) {
  const pos = [], nor = [], uv = [], col = [], rng = new RNG(o.seed || 5), N = new V3(), X = new V3(), Y = new V3(), R = new V3(), q = new V3();
  const tot = cl.reduce((s, c) => s + c[3] * c[3], 0);
  cl.forEach((c, ci) => { const m = Math.round(n * c[3] * c[3] / tot); for (let i = 0; i < m; i++) {
    const v = 1 - 2 * (i + 0.5) / m, a = i * 2.39996 + ci, h = Math.sqrt(1 - v * v); if (v < (o.low ?? -0.55)) continue; N.set(Math.cos(a) * h, v, Math.sin(a) * h); const sq = c[4] ?? 0.86; q.set(c[0] + N.x * c[3] * 0.9, c[1] + N.y * c[3] * sq * 0.9 * (v < 0 ? 0.8 : 1), c[2] + N.z * c[3] * 0.9);
    if (cl.some((d, di) => di !== ci && Math.hypot(q.x - d[0], (q.y - d[1]) / (d[4] ?? 0.86), q.z - d[2]) < d[3] * 0.84)) continue; // swallowed by a neighbour
    R.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(); Y.copy(N).lerp(R, 0.42).normalize(); X.crossVectors(R, Y).normalize(); const sz = size * rng.range(0.75, 1.25), t = tone(o, q.x, q.y, q.z, N.y) + rng.range(-0.06, 0.1);
    const A = [[-0.5, -0.32], [0.5, -0.32], [0.5, 0.68], [-0.5, 0.68]]; for (const k of [0, 1, 2, 0, 2, 3]) { const [ax, ay] = A[k]; pos.push(q.x + (X.x * ax + Y.x * ay) * sz, q.y + (X.y * ax + Y.y * ay) * sz, q.z + (X.z * ax + Y.z * ay) * sz); nor.push(N.x, N.y, N.z); uv.push(ax + 0.5, ay + 0.32); const w = leafHue(o, t + (ay > 0 ? 0.09 : -0.05)); col.push(w.r, w.g, w.b); }
  } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
// one tier of a conifer: drooping boughs around the stem
function tier(y, r, h, n, turn, o = {}) {
  const pos = [], id = [], m = n * 2, rows = o.lite ? 3 : 5, rng = new RNG(o.seed || 3), len = [], dr = []; for (let k = 0; k < n; k++) { len.push(rng.range(0.86, 1.1)); dr.push(rng.range(0.85, 1.2)); }
  for (let j = 0; j < rows; j++) for (let k = 0; k < m; k++) { const tip = k % 2 === 0, b = k >> 1, L = tip ? len[b] : 0.62, D = tip ? dr[b] : 0.7, a = turn + k / m * Math.PI * 2; let rr, yy; if (o.lite) [rr, yy] = [[0.08, 0], [L, -h * D], [0.25, -h * 0.55]][j]; else [rr, yy] = [[0.07, 0.02], [0.45 * L, -h * 0.3 * D], [L, -h * D], [L * 0.72, -h * 0.86 * D], [0.14, -h * 0.42]][j]; pos.push(Math.cos(a) * rr * r, y + yy, Math.sin(a) * rr * r); }
  for (let j = 0; j < rows - 1; j++) for (let k = 0; k < m; k++) { const a = j * m + k, b = j * m + (k + 1) % m, c = a + m, d = b + m; id.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(id); g.computeVertexNormals(); return g;
}
export const merge = (l) => { const m = mergeGeometries(l.map((g) => { g = flat(g); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; })); return m; };
const roots = (r, n, seed, out = 0.62) => { const rng = new RNG(seed), l = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rng.range(-0.3, 0.3), L = out * rng.range(0.8, 1.35); l.push(limb([[Math.cos(a) * r * 0.45, 0.62, Math.sin(a) * r * 0.45], [Math.cos(a) * r * 0.95, 0.26, Math.sin(a) * r * 0.95], [Math.cos(a) * (r + L * 0.5), 0.1, Math.sin(a) * (r + L * 0.5)], [Math.cos(a + 0.2) * (r + L), -0.08, Math.sin(a + 0.2) * (r + L)]], [r * 0.5, r * 0.42, r * 0.3, 0.03], 6, 0.9)); } return l; };

// ---------------------------------------------------------------- trees: { trunk, canopy, near: { trunk, canopy, cards, extra } }
const kits = new Map();
export function treeKit(kind) {
  if (kits.has(kind)) return kits.get(kind);
  const kit = (BUILD[kind] || BUILD.round)(kind); kits.set(kind, kit); return kit;
}
// a broad-leaved tree from a plan of cushions [x, y, z, r, squash]
function leafy(o) {
  const { cl, trunk, forks, shade } = o, up = [0, o.mid, 0], S = { ...shade, up }, t0 = trunk[trunk.length - 1];
  const wood = (lite) => { const l = [limb(trunk.map((p) => p.slice(0, 3)), trunk.map((p) => p[3]), lite ? 6 : 10, 0.95, lite ? 0 : 0.2, 3)]; forks.forEach((f, i) => { if (lite && i > 1) return; l.push(bough([t0[0] * 0.9, t0[1] - (f[4] ?? 0.35), t0[2] * 0.9], f, f[3], 0.06, { seed: i + 2, seg: lite ? 4 : 6, n: lite ? 2 : 5, arch: 0.12 })); if (!lite && o.twigs) for (let k = 0; k < o.twigs; k++) { const u = 0.45 + k * 0.22, e = [f[0] * u + (k % 2 ? 0.42 : -0.4), lerp(t0[1], f[1], u) + 0.35, f[2] * u + (k % 2 ? -0.35 : 0.4)]; l.push(bough([lerp(t0[0], f[0], u - 0.1), lerp(t0[1], f[1], u - 0.1), lerp(t0[2], f[2], u - 0.1)], e, 0.05, 0.02, { seed: i * 7 + k, seg: 4, n: 2 })); } }); if (!lite) l.push(...roots(trunk[0][3] * 0.8, 6, 4)); return l; };
  return {
    trunk: merge(wood(true)), canopy: merge(cl.filter((c) => !c[5]).map((c, i) => cushion(c, 1, { ...S, seed: i + 1 }))),
    near: { trunk: merge(wood(false)), canopy: merge(cl.map((c, i) => cushion(c, 3, { ...S, seed: i + 1 }))), cards: sprays(cl, o.sprays || 300, o.spray || 0.62, S), extra: o.extra ? o.extra() : null },
  };
}
const BUILD = {
  round: () => leafy({
    mid: 3.3, trunk: [[0, -0.15, 0, 0.42], [0.02, 0.5, 0.01, 0.31], [0.07, 1.2, 0.04, 0.26], [0.02, 1.9, 0.02, 0.25], [0, 2.4, 0, 0.27]], forks: [[1.0, 3.1, 0.4, 0.15], [-0.95, 3.2, -0.3, 0.14], [0.1, 3.0, -1.0, 0.12], [0.1, 3.9, 0.1, 0.16], [-0.3, 3.0, 0.95, 0.11]], twigs: 1,
    cl: [[0, 3.85, 0, 1.5], [1.15, 3.15, 0.45, 1.12], [-1.05, 3.25, -0.35, 1.1], [0.15, 3.0, -1.15, 1.02], [-0.35, 3.0, 1.1, 1.0], [0.75, 4.3, -0.4, 0.92, 0.86, 1], [-0.62, 4.45, 0.42, 0.9, 0.86, 1], [1.0, 3.75, 1.0, 0.72, 0.86, 1], [-1.35, 2.75, 0.7, 0.66, 0.86, 1], [1.2, 2.85, -0.85, 0.7, 0.86, 1]], shade: { y0: 1.9, y1: 4.9, rad: 2.2 }, sprays: 620, spray: 0.74,
  }),
  // (v0.18) a tall broad-leaved tree: a clear bole and a wide crown one walks beneath
  broad: () => leafy({
    mid: 5.7, trunk: [[0, -0.15, 0, 0.56], [0.03, 0.55, 0.02, 0.4], [0.1, 1.6, 0.06, 0.33], [0.03, 3.0, 0.03, 0.3], [0, 4.2, 0, 0.32]], forks: [[1.7, 5.3, 0.6, 0.19, 0.8], [-1.55, 5.5, -0.5, 0.18, 0.6], [0.2, 5.2, -1.7, 0.16, 0.7], [0.1, 6.6, 0.1, 0.2], [-0.5, 5.1, 1.65, 0.15, 0.9]], twigs: 2,
    cl: [[0, 6.6, 0, 2.05, 0.8], [1.75, 5.55, 0.65, 1.55, 0.76], [-1.6, 5.75, -0.5, 1.5, 0.76], [0.2, 5.4, -1.75, 1.42, 0.74], [-0.55, 5.35, 1.7, 1.4, 0.74], [1.05, 7.2, -0.55, 1.2, 0.84, 1], [-0.85, 7.35, 0.6, 1.2, 0.84, 1], [1.5, 6.4, 1.45, 1.0, 0.8, 1], [-2.2, 5.0, 0.95, 0.9, 0.76, 1], [2.35, 5.05, -0.7, 0.92, 0.76, 1], [-1.2, 6.5, -1.5, 1.0, 0.8, 1]], shade: { y0: 4.0, y1: 8.2, rad: 3.3 }, sprays: 760, spray: 0.98,
  }),
  blossom: () => leafy({
    mid: 3.2, trunk: [[0, -0.15, 0, 0.44], [0.05, 0.5, 0.02, 0.32], [0.24, 1.1, 0.1, 0.27], [0.16, 1.75, 0.16, 0.25], [0, 2.3, 0.05, 0.27]], forks: [[1.35, 3.0, 0.5, 0.16, 0.6], [-1.3, 3.1, -0.3, 0.16, 0.5], [0.1, 3.0, -1.15, 0.13], [0.1, 3.9, 0.1, 0.15], [-0.4, 2.9, 1.15, 0.13]], twigs: 2,
    cl: [[0, 3.8, 0, 1.4, 0.78], [1.4, 3.1, 0.5, 1.05, 0.74], [-1.35, 3.2, -0.35, 1.05, 0.74], [0.15, 2.95, -1.3, 0.98, 0.74], [-0.4, 2.9, 1.3, 0.98, 0.74], [0.8, 4.2, -0.45, 0.82, 0.8, 1], [-0.7, 4.3, 0.45, 0.8, 0.8, 1], [1.9, 2.6, -0.35, 0.62, 0.74, 1], [-1.95, 2.65, 0.35, 0.62, 0.74, 1], [0.7, 2.55, 1.55, 0.6, 0.74, 1]], shade: { y0: 1.8, y1: 4.7, rad: 2.4, lift: 0.1, cool: [0.88, 0.76, 1.08], warm: [1.12, 1.14, 1.1] }, sprays: 640, spray: 0.66,
  }),
  dark: () => leafy({
    mid: 3.8, trunk: [[0, -0.15, 0, 0.5], [0.03, 0.5, 0.05, 0.37], [-0.13, 1.3, 0.12, 0.3], [0.1, 2.2, -0.05, 0.27], [0, 3.1, 0, 0.26]], forks: [[1.1, 3.6, 0.35, 0.16, 0.9], [-1.05, 3.7, -0.45, 0.16, 0.7], [0.1, 4.6, 0.1, 0.16], [0.35, 3.5, -1.1, 0.13], [-0.5, 3.5, 1.1, 0.12]], twigs: 2,
    cl: [[0, 4.5, 0, 1.6, 0.8], [1.15, 3.65, 0.35, 1.22, 0.78], [-1.05, 3.75, -0.45, 1.16, 0.78], [0.35, 3.5, -1.15, 1.0, 0.76], [-0.5, 3.5, 1.15, 1.0, 0.76], [0.7, 5.05, -0.35, 0.95, 0.85, 1], [-0.7, 4.95, 0.5, 0.95, 0.85, 1], [1.75, 3.2, -0.5, 0.65, 0.76, 1], [-1.7, 3.25, 0.5, 0.65, 0.76, 1]], shade: { y0: 2.4, y1: 5.5, rad: 2.4 }, sprays: 600, spray: 0.78,
    // beards of moss hanging from the boughs
    extra: () => { const rng = new RNG(31), pos = [], nor = [], col = [], uv = [], c0 = new THREE.Color('#7f9a86'), c1 = new THREE.Color('#4a6a5c'); for (let i = 0; i < 34; i++) { const a = rng.range(0, 6.283), r = rng.range(0.7, 1.9), x = Math.cos(a) * r, z = Math.sin(a) * r, y = 3.25 - r * 0.16, L = rng.range(0.45, 1.25), w = rng.range(0.05, 0.11), sx = Math.cos(a + 1.57) * w, sz = Math.sin(a + 1.57) * w; const P = [[x - sx, y, z - sz], [x + sx, y, z + sz], [x + sx * 0.8, y - L * 0.55, z + sz * 0.8], [x - sx * 0.8, y - L * 0.55, z - sz * 0.8], [x, y - L, z]]; for (const k of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { pos.push(...P[k]); nor.push(Math.cos(a), 0.2, Math.sin(a)); uv.push(0, 0); const c = k > 1 ? c1 : c0; col.push(c.r, c.g, c.b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; },
  }),
  dry: () => leafy({
    mid: 2.7, trunk: [[0, -0.15, 0, 0.38], [0.04, 0.4, 0.02, 0.27], [0.16, 0.95, 0.06, 0.22], [0.05, 1.5, 0, 0.21]], forks: [[1.15, 2.6, 0.3, 0.15, 0.2], [-0.95, 2.8, -0.2, 0.15, 0.25], [0.1, 2.9, 0.75, 0.12, 0.1], [0.15, 2.75, -0.9, 0.12, 0.2]], twigs: 2,
    cl: [[0, 3.1, 0, 1.25, 0.42], [1.2, 2.72, 0.3, 0.98, 0.42], [-1.0, 2.95, -0.2, 0.95, 0.42], [0.1, 2.95, 0.95, 0.8, 0.42, 1], [0.2, 2.82, -1.0, 0.82, 0.42, 1], [0.5, 3.45, -0.3, 0.7, 0.42, 1], [-0.45, 3.5, 0.3, 0.7, 0.42, 1]], shade: { y0: 1.9, y1: 3.8, rad: 2.0 }, sprays: 480, spray: 0.56,
  }),
  pine: () => {
    const T0 = [[2.35, 2.35, 1.6], [2.95, 2.2, 1.45], [3.55, 1.98, 1.35], [4.15, 1.74, 1.25], [4.75, 1.5, 1.15], [5.3, 1.24, 1.05], [5.85, 0.98, 0.95], [6.35, 0.72, 0.85], [6.85, 0.46, 0.75]], sh = (px, py, pz, ny) => 0.6 + 0.4 * smoothstep(0.3, 2.2, Math.hypot(px, pz) / (0.35 + (7.4 - py) * 0.42)) + 0.16 * ny + 0.1 * smoothstep(1, 7, py);
    const lite = [0, 2, 4, 6, 8].map((i, k) => tier(T0[i][0] + 0.35, T0[i][1], T0[i][2] + 0.45, 7, k * 0.7, { lite: true, seed: k + 2 })), full = T0.map((t, i) => tier(t[0], t[1], t[2], 9, i * 0.52, { seed: i + 3 })); const wrapT = (l) => uvBox(paintV(flat(merge(l.map((g) => { g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }))), sh), 1.0);
    // needle sprays on the bough tips, and the snow lying on the upper sides
    const pos = [], nor = [], uv = [], col = []; T0.forEach((t, i) => { const rng = new RNG(i + 3), len = []; for (let k = 0; k < 9; k++) { len.push(rng.range(0.86, 1.1)); rng.range(0, 1); } for (let k = 0; k < 9; k++) { const a = i * 0.52 + k / 9 * 6.283, c = Math.cos(a), s = Math.sin(a); for (const [f, z] of [[0.95, 1], [0.6, 0.8]]) { const R = t[1] * len[k] * f, y = t[0] - t[2] * (f > 0.9 ? 0.94 : 0.42), q = (0.42 + t[1] * 0.14) * z, A = [[-0.5, -0.45], [0.5, -0.45], [0.5, 0.55], [-0.5, 0.55]]; for (const m of [0, 1, 2, 0, 2, 3]) { const [u, v] = A[m]; pos.push(c * (R + v * q * 0.9) - s * u * q, y - v * q * 0.34 + 0.05, s * (R + v * q * 0.9) + c * u * q); nor.push(c * 0.6, 0.75, s * 0.6); uv.push(u + 0.5, v + 0.45); const w = 0.86 + v * 0.3; col.push(w, w, w); } } } });
    const cards = new THREE.BufferGeometry(); cards.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cards.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); cards.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cards.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const snow = (list, n, lift, k0) => { const l = []; list.forEach((t, i) => { const rng = new RNG(i * 5 + 9); for (let k = 0; k < n; k++) { if (rng.chance(0.18)) continue; const a = (k0 ? i * 0.7 : i * 0.52) + k / n * 6.283, L = t[1] * rng.range(0.5, 0.66), g = new THREE.IcosahedronGeometry(1, k0 ? 0 : 1); g.scale(L * 0.44, 0.09, t[1] * 0.17); g.rotateZ(-Math.atan2(t[2] * 0.62, t[1])); g.translate(L * 0.92, -t[2] * 0.36 + lift, 0); g.rotateY(-a); g.translate(0, t[0], 0); l.push(g); } }); const cap = new THREE.IcosahedronGeometry(0.16, 1); cap.scale(1, 1.3, 1); cap.translate(0, (k0 ? 7.2 : 6.86), 0); l.push(cap); const m = merge(l); return paintV(m, (x, y, z, ny) => new THREE.Color(ny > 0.1 ? '#f8fbff' : '#c4d4ea')); };
    return { trunk: merge([limb([[0, -0.1, 0], [0, 1.2, 0], [0, 6.4, 0]], [0.32, 0.24, 0.05], 6, 0.9)]), canopy: wrapT(lite), snow: snow([0, 2, 4, 6].map((i) => [T0[i][0] + 0.35, T0[i][1], T0[i][2] + 0.45]), 4, 0.12, true),
      near: { trunk: merge([limb([[0, -0.15, 0], [0.02, 0.5, 0], [0.03, 1.4, 0.02], [0, 3, 0], [0, 6.9, 0]], [0.4, 0.29, 0.25, 0.2, 0.03], 10, 0.9, 0.16, 5), ...roots(0.27, 5, 8, 0.5), ...[0.4, 2.2, 4.1].map((a, i) => bough([0, 1.5 + i * 0.22, 0], [Math.cos(a) * 0.9, 1.35 + i * 0.22, Math.sin(a) * 0.9], 0.05, 0.02, { seed: i, seg: 4, n: 2 }))]), canopy: wrapT(full), cards, extra: snow(T0, 9, 0.1, false) } };
  },
  dead: () => {
    const plan = (lite) => { const rng = new RNG(17), l = [limb([[0, -0.15, 0], [0.06, 0.6, 0.03], [-0.1, 1.5, 0.1], [0.12, 2.5, -0.04], [-0.04, 3.4, 0.05], [0.12, 4.3, 0.0]], lite ? [0.38, 0.3, 0.26, 0.2, 0.13, 0.04] : [0.48, 0.32, 0.27, 0.21, 0.14, 0.03], lite ? 5 : 10, 0.9, lite ? 0 : 0.26, 6)]; const n = lite ? 5 : 8; for (let i = 0; i < n; i++) { const y = 1.7 + i * (2.2 / n), a = i * 2.2 + 0.4, L = 1.9 - i * (1.1 / n), e = [Math.cos(a) * L, y + 0.75 + rng.range(-0.2, 0.4), Math.sin(a) * L]; l.push(bough([0, y, 0], e, 0.13 - i * 0.008, 0.025, { seed: i + 4, n: lite ? 2 : 5, seg: lite ? 4 : 6, arch: -0.16, wander: 0.14 })); if (!lite) for (let k = 0; k < 3; k++) { const u = 0.42 + k * 0.2, b = a + (k % 2 ? 0.7 : -0.8), s = [e[0] * u, lerp(y, e[1], u) - 0.06, e[2] * u], m = L * (0.5 - k * 0.08); l.push(bough(s, [s[0] + Math.cos(b) * m, s[1] + 0.35 + rng.range(-0.25, 0.25), s[2] + Math.sin(b) * m], 0.045, 0.012, { seed: i * 3 + k, n: 3, seg: 4, wander: 0.1 })); } } if (!lite) l.push(...roots(0.33, 7, 12, 0.85)); return merge(l); };
    return { trunk: plan(true), canopy: null, near: { trunk: plan(false), canopy: null, cards: null, extra: null } };
  },
};

// ---------------------------------------------------------------- rocks: chiselled boulders with smaller stones at the foot, moss or snow on top
export function rockKit(i, th) {
  const k = 'rock' + i + (th ? th.tree + th.ground[0] : ''); if (kits.has(k)) return kits.get(k);
  const rng = new RNG(20 + i * 7), stone1 = (r, detail, cx, cy, cz, cuts, sq) => { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, nz = new Noise2D(i * 5 + r * 10), pl = []; for (let c = 0; c < cuts; c++) { const a = rng.range(0, 6.283), y = rng.range(-0.35, 1); const h = Math.sqrt(Math.max(0.05, 1 - Math.min(1, y * y))); pl.push([Math.cos(a) * h, y, Math.sin(a) * h, rng.range(0.66, 0.9)]); } for (let v = 0; v < p.count; v++) { let x = p.getX(v), y = p.getY(v), z = p.getZ(v); for (const [a, b, c, d] of pl) { const e = x * a + y * b + z * c - d; if (e > 0) { x -= a * e; y -= b * e; z -= c * e; } } const w = 1 + nz.noise(x * 2.4 + y, z * 2.4 - y) * 0.07; p.setXYZ(v, x * w * r + cx, y * w * r * sq + cy, z * w * r + cz); } g.computeVertexNormals(); return flat(g); };
  const parts = [stone1(1, 4, 0, 0.35, 0, 11, 0.78)]; for (let s = 0; s < 3; s++) { const a = rng.range(0, 6.283), r = rng.range(0.16, 0.32); parts.push(stone1(r, 1, Math.cos(a) * (0.95 + r * 0.4), 0.18 + r * 0.3, Math.sin(a) * (0.95 + r * 0.4), 4, 0.8)); }
  const g = uvBox(merge(parts.map((q) => { if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; })), 1.7), cover = !th ? null : th.tree === 'pine' ? '#ffffff' : ['round', 'broad', 'blossom', 'dark'].includes(th.tree) ? mixHex(th.ground[1], '#5f8a48', 0.45) : null, cc = cover && new THREE.Color(cover), nz = new Noise2D(i + 60), w = new THREE.Color(1, 1, 1);
  if (cover && cover !== '#ffffff') { cc.multiplyScalar(1.5); } else if (cover) cc.multiplyScalar(1.75); // (it is multiplied with the grey rock texture)
  paintV(g, (x, y, z, ny) => { const m = cover ? smoothstep(0.42, 0.72, ny + nz.noise(x * 1.7, z * 1.7) * 0.5) * smoothstep(0.25, 0.6, y) : 0, s = 0.72 + 0.32 * smoothstep(-0.1, 0.7, y); return m > 0 ? new THREE.Color(s, s, s).lerp(cc, m) : new THREE.Color(s, s, s); }); void w;
  kits.set(k, g); return g;
}

// ---------------------------------------------------------------- materials that sway; the light on them follows their own normals on both sides
export function swayMat(m, amp, mode, soft = false) {
  m.alphaToCoverage = soft; // (smooth edges for leaves cut out of a card)
  m.side = THREE.DoubleSide; m.onBeforeCompile = (s) => {
    s.uniforms.uWind = windU; if (m.userData.u) Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uWind;${mode === 'ground' ? '\nuniform vec3 uCentre;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
        ${mode === 'ground' ? 'float far = 1.0 - smoothstep(uCentre.z * 0.72, uCentre.z, distance(ip.xz, uCentre.xy)); transformed *= vec3(0.35 + 0.65 * far, far, 0.35 + 0.65 * far); float hh = position.y;' : 'float hh = 0.6 + 0.4 * sin(position.x * 5.0 + position.z * 4.0);'}
        float ph = uWind * 1.7 + ip.x * 0.21 + ip.z * 0.17 ${mode === 'ground' ? '' : '+ position.x * 1.3 + position.y * 0.9'};
        transformed.xz += vec2(sin(ph) + 0.4 * sin(ph * 2.3), cos(ph * 0.83)) * ${amp.toFixed(3)} * hh;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
  }; m.customProgramCacheKey = () => 'sway' + mode + amp; return m;
}

// ---------------------------------------------------------------- the rich trees around the player
export class NearTrees {
  // sets: [{ trees, meshes: [InstancedMesh...] }] = the light trees per map tile, whose instances step aside for the rich ones
  constructor(group, theme, kit, M, o) {
    this.sets = o.sets; this.R = o.radius; this.max = o.max; this.kit = kit; this.on = new Map(); this.last = null; const n = kit.near, mk = (g, m, shadow) => { const q = new THREE.InstancedMesh(g, m, this.max); q.count = 0; q.frustumCulled = false; q.castShadow = shadow; q.receiveShadow = true; group.add(q); return q; };
    const hull = (g, ot, ink) => { const q = new THREE.InstancedMesh(hullGeometry(g), outlineMat(ink, ot), this.max); q.count = 0; q.frustumCulled = false; group.add(q); return q; };
    this.m = [mk(n.trunk, M.trunk, true), hull(n.trunk, 0.02, inkFor(M.trunk))]; this.tint = []; if (n.canopy) { const c = mk(n.canopy, M.canopy, true); this.tint.push(c); this.m.push(c, hull(n.canopy, 0.014, inkFor(M.canopy, theme.leaves[0]))); } if (n.cards) { const c = mk(n.cards, M.cards, false); this.tint.push(c); this.m.push(c); } if (n.extra) this.m.push(mk(n.extra, M.extra, false));
    this.list = []; this.sets.forEach((s, si) => s.trees.forEach((t, i) => this.list.push({ t, si, i }))); this.zero = new THREE.Matrix4().makeScale(0, 0, 0); this.group = group;
  }
  update(x, z) {
    if (this.last && Math.hypot(x - this.last[0], z - this.last[1]) < 2.5) return; this.last = [x, z];
    const R = this.R, near = []; for (const e of this.list) { const d = Math.hypot(e.t.x - x, e.t.z - z) - (e.t.s > 2 ? 20 : 0); if (d < R || (d < R + 5 && this.on.has(e))) { e.d = d; near.push(e); } } near.sort((a, b) => a.d - b.d); if (near.length > this.max) near.length = this.max;
    const now = new Set(near), touched = new Set(); let changed = near.length !== this.on.size;
    for (const [e, m] of this.on) if (!now.has(e)) { for (const q of this.sets[e.si].meshes) q.setMatrixAt(e.i, m); touched.add(e.si); this.on.delete(e); changed = true; }
    for (const e of near) if (!this.on.has(e)) { const m = new THREE.Matrix4(); this.sets[e.si].meshes[0].getMatrixAt(e.i, m); this.on.set(e, m); for (const q of this.sets[e.si].meshes) q.setMatrixAt(e.i, this.zero); touched.add(e.si); changed = true; }
    for (const si of touched) for (const q of this.sets[si].meshes) q.instanceMatrix.needsUpdate = true; if (!changed) return;
    const c = new THREE.Color(); let k = 0; for (const [e, m] of this.on) { for (const q of this.m) q.setMatrixAt(k, m); if (this.tint.length) { this.sets[e.si].meshes[1].getColorAt(e.i, c); for (const q of this.tint) q.setColorAt(k, c); } k++; }
    for (const q of this.m) { q.count = k; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
  }
}

// ---------------------------------------------------------------- ground cover: a square of cells that wraps around as the player walks
const LUSH = { round: 1, broad: 1, blossom: 0.95, dark: 0.9, dry: 0.42, pine: 0.34, dead: 0.22 };
function bladesGeo(seed, o) {
  const rng = new RNG(seed), pos = [], nor = [], uv = [], col = []; for (let i = 0; i < o.n; i++) { const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * o.spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = rng.range(0.55, 1) * o.h, w = rng.range(0.8, 1.2) * o.w, d = rng.range(0, 6.283), lx = Math.cos(d) * h * o.lean * rng.range(0.4, 1.2), lz = Math.sin(d) * h * o.lean * rng.range(0.4, 1.2), sx = -Math.sin(d + 0.5) * w, sz = Math.cos(d + 0.5) * w, tn = rng.range(0.9, 1.12); const P = [0, 0.45, 0.8, 1].map((t) => [x + lx * t * t, h * t * (1 - 0.12 * t), z + lz * t * t, [1, 0.85, 0.5, 0][Math.round(t * 3)], [0.84, 0.95, 1.09, 1.24][Math.round(t * 3)] * tn]);
    const V = (p, s) => { pos.push(p[0] + sx * p[3] * s, p[1], p[2] + sz * p[3] * s); nor.push(0, 1, 0); uv.push(0, 0); col.push(p[4], p[4], p[4] * (o.warm ?? 0.94)); }; for (let k = 0; k < 2; k++) { V(P[k], -1); V(P[k], 1); V(P[k + 1], 1); V(P[k], -1); V(P[k + 1], 1); V(P[k + 1], -1); } V(P[2], -1); V(P[2], 1); V(P[3], 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const solid = (g, c, shade = 0.25) => { g = flat(g); const a = new THREE.Color(c), b = new THREE.Color(shadeOf(c, shade)); g.computeBoundingBox(); const { min, max } = g.boundingBox; if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return paintV(g, (x, y) => b.clone().lerp(a, smoothstep(min.y, max.y, y))); };
// the small things that lie or grow between the blades, by theme
function clutter(th) {
  const L = [], rng = new RNG(77), J = (l) => merge(l), pebble = (r, x, z, c) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(rng.range(0.9, 1.4), 0.6, rng.range(0.8, 1.1)); g.rotateY(rng.range(0, 3)); g.translate(x, r * 0.25, z); return solid(g, c, 0.3); };
  const flower = (x, z, h, c, r) => { const l = []; const st = new THREE.CylinderGeometry(0.008, 0.012, h, 3, 1, true); st.translate(x, h / 2, z); l.push(solid(st, '#74b454')); for (let k = 0; k < 5; k++) { const p = new THREE.OctahedronGeometry(r, 0); p.scale(0.66, 0.22, 1.05); p.translate(0, 0, r * 0.95); p.rotateX(-0.35); p.rotateY(k * 1.2566); p.translate(x, h, z); l.push(solid(p, c, 0.1)); } const m = new THREE.OctahedronGeometry(r * 0.52, 0); m.translate(x, h + r * 0.1, z); l.push(solid(m, '#ffd24a', 0.15)); for (const s of [0, 2.4]) { const q = new THREE.OctahedronGeometry(0.055, 0); q.scale(0.4, 0.14, 1.2); q.translate(0, 0, 0.05); q.rotateY(s + x * 9); q.translate(x, h * 0.35, z); l.push(solid(q, '#86c25e')); } return l; };
  const F = th.flowers, clump = (n, cs, h, r) => { const l = []; for (let i = 0; i < n; i++) l.push(...flower(rng.range(-0.32, 0.32), rng.range(-0.32, 0.32), h * rng.range(0.75, 1.2), cs[i % cs.length], r)); return J(l); };
  L.push({ g: J([pebble(0.09, 0, 0, th.rock), pebble(0.055, 0.17, 0.06, lightOf(th.rock, 0.08)), pebble(0.06, -0.11, 0.14, shadeOf(th.rock, 0.06)), pebble(0.035, 0.05, -0.17, th.rock)]), p: 0.3 });
  if (th.tree === 'round' || th.tree === 'broad' || th.tree === 'blossom') { L.push({ g: clump(5, F, 0.27, 0.042), p: 0.26, sway: 1 }, { g: clump(7, [F[0], F[2] || F[0]], 0.16, 0.03), p: 0.18, sway: 1 }); const cl = []; for (let i = 0; i < 9; i++) { const x = rng.range(-0.26, 0.26), z = rng.range(-0.26, 0.26); for (let k = 0; k < 3; k++) { const q = new THREE.OctahedronGeometry(0.036, 0); q.scale(1, 0.18, 1); q.translate(0, 0, 0.03); q.rotateY(k * 2.094 + i); q.translate(x, 0.09 + (i % 3) * 0.025, z); cl.push(solid(q, i % 2 ? '#86c460' : '#74b254', 0.12)); } } L.push({ g: J(cl), p: 0.26, sway: 1 }); }
  if (th.tree === 'broad') { // (v0.18) brown mushrooms with pale spots, fallen leaves and ferns
    const m = []; for (const [x, z, h, r] of [[0, 0, 0.15, 0.09], [0.13, 0.06, 0.1, 0.062], [-0.1, 0.09, 0.07, 0.05]]) { const s = new THREE.CylinderGeometry(r * 0.3, r * 0.4, h, 6); s.translate(x, h / 2, z); m.push(solid(s, '#f2e8d2')); const c = new THREE.SphereGeometry(r, 10, 5, 0, 6.283, 0, 1.6); c.scale(1, 0.7, 1); c.translate(x, h - 0.01, z); m.push(solid(c, '#c8784a', 0.2)); for (let k = 0; k < 4; k++) { const d = new THREE.SphereGeometry(r * 0.13, 4, 3), a = k * 1.57 + x * 9; d.translate(x + Math.cos(a) * r * 0.6, h + r * 0.42, z + Math.sin(a) * r * 0.6); m.push(solid(d, '#fff2dc', 0.05)); } } L.push({ g: J(m), p: 0.17 });
    const lf = []; for (let k = 0; k < 11; k++) { const q = new THREE.CircleGeometry(0.052, 5); q.scale(1, 0.58, 1); q.rotateX(-Math.PI / 2 + rng.range(-0.35, 0.35)); q.rotateY(rng.range(0, 6)); q.translate(rng.range(-0.5, 0.5), 0.026, rng.range(-0.5, 0.5)); lf.push(solid(q, ['#d9b05a', '#c88a48', '#b8c45e'][k % 3], 0)); } L.push({ g: J(lf), p: 0.3 });
    const fr = []; for (let i = 0; i < 7; i++) { const a = i * 0.9; for (let k = 0; k < 6; k++) { const t = (k + 0.6) / 6, q = new THREE.OctahedronGeometry(0.095 * (1 - t * 0.72), 0); q.scale(1.7, 0.12, 0.42); q.translate(0, 0.05 + Math.sin(t * 2.2) * 0.27, t * 0.55); q.rotateY(a); fr.push(solid(q, k % 2 ? '#6aa84a' : '#7cbc56', 0.12)); } } L.push({ g: J(fr), p: 0.24, sway: 1 }); }
  if (th.tree === 'dark') { const m = []; for (const [x, z, h, r] of [[0, 0, 0.17, 0.085], [0.13, 0.05, 0.11, 0.06], [-0.09, 0.1, 0.08, 0.045]]) { const s = new THREE.CylinderGeometry(r * 0.28, r * 0.36, h, 6); s.translate(x, h / 2, z); m.push(solid(s, '#e8e0d4')); const c = new THREE.SphereGeometry(r, 9, 5, 0, 6.283, 0, 1.6); c.scale(1, 0.72, 1); c.translate(x, h - 0.01, z); m.push(solid(c, '#6a6ab4', 0.2)); for (let k = 0; k < 5; k++) { const d = new THREE.SphereGeometry(r * 0.13, 4, 3); const a = k * 1.3 + x * 9; d.translate(x + Math.cos(a) * r * 0.6, h + r * 0.44, z + Math.sin(a) * r * 0.6); m.push(solid(d, '#d8e4ff', 0.05)); } } L.push({ g: J(m), p: 0.2 });
    const fr = []; for (let i = 0; i < 7; i++) { const a = i * 0.9, l = []; for (let k = 0; k < 6; k++) { const t = (k + 0.6) / 6, q = new THREE.OctahedronGeometry(0.085 * (1 - t * 0.72), 0); q.scale(1.7, 0.12, 0.42); q.translate(0, 0.05 + Math.sin(t * 2.2) * 0.24, t * 0.5); q.rotateY(a); l.push(solid(q, k % 2 ? '#4f7a5e' : '#5d8a6a', 0.12)); } fr.push(...l); } L.push({ g: J(fr), p: 0.34, sway: 1 }, { g: clump(5, F, 0.24, 0.04), p: 0.16, sway: 1 }); }
  if (th.tree === 'dry' || th.tree === 'dead' || th.tree === 'pine') { const tw = []; for (const [x, z, a, l] of [[0, 0, 0.4, 0.5], [0.1, 0.12, 1.5, 0.3], [-0.12, 0.05, 2.5, 0.26]]) { const q = new THREE.CylinderGeometry(0.011, 0.018, l, 5); q.rotateZ(Math.PI / 2 - 0.09); q.rotateY(a); q.translate(x, 0.035, z); tw.push(solid(q, th.trunk, 0.1)); } L.push({ g: J(tw), p: 0.2 }); }
  if (th.tree === 'dry') { const s = []; for (let k = 0; k < 7; k++) { const q = new THREE.ConeGeometry(0.045, 0.26, 5); q.scale(1, 1, 0.5); q.translate(0, 0.13, 0); q.rotateX(0.55 + (k % 2) * 0.25); q.rotateY(k * 0.9); s.push(solid(q, k % 2 ? '#8aa06a' : '#7a9460', 0.24)); } L.push({ g: J(s), p: 0.2 }, { g: clump(3, F, 0.2, 0.036), p: 0.1, sway: 1 }); }
  if (th.tree === 'pine') { const s = []; for (const [x, z, r] of [[0, 0, 0.3], [0.26, 0.1, 0.17], [-0.2, 0.16, 0.14]]) { const q = new THREE.SphereGeometry(r, 9, 5, 0, 6.283, 0, 1.6); q.scale(1.25, 0.32, 1); q.translate(x, -0.01, z); s.push(paintV(flat(q), (a, b, c, ny) => new THREE.Color(ny > 0.55 ? lightOf(th.ground[2], 0.3) : '#c8d8ec'))); } L.push({ g: J(s), p: 0.42 }, { g: clump(4, F, 0.16, 0.034), p: 0.08, sway: 1 }); }
  if (th.tree === 'dead') { const s = []; for (const [x, z, h, a] of [[0, 0, 0.3, 0.15], [0.1, 0.05, 0.19, -0.4], [-0.08, 0.08, 0.15, 0.5]]) { const q = new THREE.CylinderGeometry(0.012, 0.055, h, 5); q.translate(0, h / 2, 0); q.rotateZ(a); q.translate(x, -0.01, z); s.push(solid(q, '#3a3036', 0.3)); } L.push({ g: J(s), p: 0.2 }); const e = [pebble(0.08, 0, 0, '#4a3a38'), pebble(0.05, 0.12, 0.08, '#3a2c2c')]; const h = new THREE.IcosahedronGeometry(0.045, 0); h.scale(1.3, 0.4, 1); h.translate(0.03, 0.05, 0.03); e.push(solid(h, '#ff9a4a', 0.05)); L.push({ g: J(e), p: 0.16 }); }
  if (th.tree === 'blossom') { const s = []; for (let k = 0; k < 14; k++) { const q = new THREE.CircleGeometry(0.03, 5); q.scale(1, 0.62, 1); q.rotateX(-Math.PI / 2 + rng.range(-0.3, 0.3)); q.rotateY(rng.range(0, 6)); q.translate(rng.range(-0.5, 0.5), 0.022, rng.range(-0.5, 0.5)); s.push(solid(q, k % 3 ? '#f8c4d6' : '#ffe6ee', 0)); } L.push({ g: J(s), p: 0.36 }); }
  return L;
}
export class GroundCover {
  // o: { theme, N (cells per side), allow(x, z) -> 0..1, height(x, z), colour(x, z, out), seed }
  constructor(o) {
    this.o = o; this.group = new THREE.Group(); this.group.name = 'cover'; const th = o.theme, lush = this.lush = LUSH[th.tree] ?? 0.7; this.u = { uCentre: { value: new V3(0, 0, 1) } };
    const mat = () => { const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonMat({}).gradientMap }); m.userData.u = this.u; return m; }; this.hue = new THREE.Color(th.grass); this.nz = new Noise2D((o.seed || 1) + 5);
    const cell = lush > 0.8 ? 0.62 : 0.85, dry = lush < 0.5; this.layers = [{ cell, N: o.N, geo: bladesGeo(3, { n: dry ? 9 : 11, spread: 0.44, h: dry ? 0.32 : 0.3, w: dry ? 0.013 : 0.021, lean: dry ? 0.75 : 0.55 }), mat: swayMat(mat(), 0.05, 'ground'), kind: 'grass' }];
    clutter(th).forEach((c, i) => this.layers.push({ cell: 1.9, N: Math.round(o.N * cell / 1.9), geo: c.g, mat: swayMat(mat(), c.sway ? 0.04 : 0, 'ground'), kind: 'bit', p: c.p, i }));
    // (v0.17.1: each kind lies in blocks, so what is behind the camera is not drawn)
    for (const l of this.layers) { const n = l.N * l.N, B = (l.B = l.kind === 'grass' ? 4 : 2), cap = (Math.ceil(l.N / B) + 2) ** 2; l.m = []; for (let i = 0; i < B * B; i++) { const m = new THREE.InstancedMesh(l.geo, l.mat, cap); m.count = 0; m.visible = false; m.receiveShadow = true; m.still = true; m.boundingSphere = new THREE.Sphere(); m.setColorAt(0, new THREE.Color(1, 1, 1)); this.group.add(m); l.m.push(m); } l.at = new Int32Array(n * 2).fill(-1e9); l.mat4 = new Float32Array(n * 16); l.rgb = new Float32Array(n * 3); l.live = new Uint8Array(n); }
    this.R = this.layers[0].cell * o.N / 2; this.last = null;
  }
  update(x, z) {
    this.u.uCentre.value.set(x, z, this.R); if (this.last && Math.hypot(x - this.last[0], z - this.last[1]) < 1.2) return; this.last = [x, z];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new V3(), s = new V3(), c = new THREE.Color(), o = this.o, rnd = (i, j, k) => { const h = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return h - Math.floor(h); };
    for (const l of this.layers) { const { N, cell } = l, ci = Math.floor(x / cell), cj = Math.floor(z / cell), h = N >> 1; let n = 0;
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { // slot (a, b) holds the one cell of the square with these remainders
        const i = ci - h + (((a - ci + h) % N) + N) % N, j = cj - h + (((b - cj + h) % N) + N) % N, k = a * N + b; if (l.at[k * 2] === i && l.at[k * 2 + 1] === j) continue; l.at[k * 2] = i; l.at[k * 2 + 1] = j; n++;
        const kk = l.kind === 'grass' ? 0 : 10 + l.i * 9, px = (i + rnd(i, j, kk + 1)) * cell, pz = (j + rnd(i, j, kk + 2)) * cell, al = o.allow(px, pz); let sc = 0; l.live[k] = 0;
        if (al > 0) { if (l.kind === 'grass') { const t = this.nz.noise(px * 0.09, pz * 0.09) * 0.8 + 0.5, w = this.lush * al * clamp(0.62 + t * 0.6, 0.3, 1.15); if (rnd(i, j, 3) < w) sc = (0.62 + 0.5 * clamp(t, 0, 1.2)) * (0.8 + rnd(i, j, 4) * 0.45) * (0.55 + 0.45 * al); } else if (rnd(i, j, kk + 3) < l.p * (0.35 + 0.65 * al)) sc = 0.75 + rnd(i, j, kk + 4) * 0.6; }
        if (sc > 0) { e.set(0, rnd(i, j, kk + 5) * 6.283, 0); q.setFromEuler(e); v.set(px, o.height(px, pz) - 0.015, pz); s.set(sc * (l.kind === 'grass' ? 1.15 : 1), sc, sc * (l.kind === 'grass' ? 1.15 : 1)); m4.compose(v, q, s); if (l.kind === 'grass') { o.colour(px, pz, c); c.lerp(this.hue, 0.3).multiplyScalar(0.94 + rnd(i, j, 6) * 0.16); } else c.setScalar(0.95 + rnd(i, j, kk + 6) * 0.1); l.live[k] = 1; m4.toArray(l.mat4, k * 16); c.toArray(l.rgb, k * 3); }
      }
      if (!n) continue; const B = l.B, x0 = (ci - h) * cell, z0 = (cj - h) * cell, side = N * cell / B, box = l.m.map(() => [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]); for (const m of l.m) m.count = 0;
      for (let k = 0; k < N * N; k++) if (l.live[k]) {
        const px = l.mat4[k * 16 + 12], py = l.mat4[k * 16 + 13], pz = l.mat4[k * 16 + 14], bi = clamp(Math.floor((px - x0) / side), 0, B - 1) * B + clamp(Math.floor((pz - z0) / side), 0, B - 1), m = l.m[bi], b = box[bi], w = m.count; if (w >= m.instanceMatrix.count) continue; m.count++;
        m.instanceMatrix.array.set(l.mat4.subarray(k * 16, k * 16 + 16), w * 16); m.instanceColor.array.set(l.rgb.subarray(k * 3, k * 3 + 3), w * 3); if (px < b[0]) b[0] = px; if (px > b[1]) b[1] = px; if (py < b[2]) b[2] = py; if (py > b[3]) b[3] = py; if (pz < b[4]) b[4] = pz; if (pz > b[5]) b[5] = pz;
      }
      l.m.forEach((m, i) => { const b = box[i], c = m.count; m.visible = c > 0; if (!c) return; m.boundingSphere.center.set((b[0] + b[1]) / 2, (b[2] + b[3]) / 2 + 0.2, (b[4] + b[5]) / 2); m.boundingSphere.radius = Math.hypot(b[1] - b[0], b[3] - b[2], b[5] - b[4]) / 2 + 0.9; for (const [q, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { q.clearUpdateRanges(); q.addUpdateRange(0, c * s); q.needsUpdate = true; } });
    }
  }
}
