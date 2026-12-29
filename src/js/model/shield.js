// Shields: round, kite, tower and the holy set's own.
import * as THREE from 'three';
import { cyl, cone, torus, lathe, at, slab, chamf, tube } from './shapes.js';
import { shadeOf, lightOf, mixHex } from '../core/util.js';
const PI = Math.PI, H = Math.PI / 2, M = { m: 'metal', ot: 0.75 }, MF = { m: 'metal', fine: true };
const dim = (c, k) => mixHex(c, '#2a2230', k * 1.15), stud = (r = 0.0055) => new THREE.OctahedronGeometry(r, 1), V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (p, q, t) => p + (q - p) * t, latheDown = (pts, seg) => lathe(pts.slice().reverse(), seg);

// a shield's board: half width hw(v) and height y(u, v) (u -1..1 across, v 0 bottom .. 1 top), bulging forward (+z) by k
function board(y0, y1, hw, k, th, o = {}) {
  const nu = o.nu || 12, nv = o.nv || 14, pos = [], idx = [], top = o.top || (() => 0), Z = (u, v) => k * (1 - u * u) + (o.kv || 0) * (1 - Math.pow(v * 2 - 1, 2));
  const P = (u, v, d) => { const w = hw(v); return [u * w, y0 + (y1 - y0) * v + top(u) * Math.max(0, (v - 0.8) / 0.2), Z(u, v) - d]; };
  for (const d of [0, th]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...P((i / nu) * 2 - 1, j / nv, d));
  const w = nu + 1, N = w * (nv + 1); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w, N + a, N + a + w, N + a + 1, N + a + 1, N + a + w, N + a + w + 1); }
  const e = (a, b) => idx.push(a, N + a, b, b, N + a, N + b); for (let i = 0; i < nu; i++) { e(i + 1, i); e(nv * w + i, nv * w + i + 1); } for (let j = 0; j < nv; j++) { e(j * w, (j + 1) * w); e((j + 1) * w + nu, j * w + nu); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.P = P; return g;
}
// seen from the outside, the face is towards +x of the bone; tier (0-4): the make
export function buildShield(B, bone, s) {
  const c = s.color || '#6a4a32', m = s.metal || '#a9b0bb', t = s.tier ?? (s.type === 'tower' ? 4 : s.type === 'kite' ? 2 : 0), md = dim(m, 0.24), ml = lightOf(m, 0.2);
  const S = (g, col, o) => B.add(bone, g.rotateY(H), col, o), nd = (x, y, z, r = 0.0062) => S(at(stud(r), x, y, z), ml, MF); // built facing +z
  const strap = (y0, y1, z) => { for (const y of [y0, y1]) { S(at(torus(0.036, 0.0075, 5, 14, PI), 0, y, z, 0, H, H).rotateX(0), '#4a3226', { m: 'leather', ot: 0.5 }); for (const k of [-1, 1]) S(at(stud(0.006), 0, y + k * 0.036, z - 0.002), m, MF); } };
  if (s.type === 'sunflower') { // サンフラワード (v0.11): two rings of golden petals round a seed-dark boss, green sepals behind
    const R = 0.118, pet = (n, l, w, col, z, off, bend) => { for (let i = 0; i < n; i++) { const a = (i + off) / n * PI * 2, L = l * (1 + 0.05 * Math.sin(i * 2.3)), pts = [[0, 0], [-w * 0.72, L * 0.3], [-w, L * 0.58], [-w * 0.6, L * 0.86], [0, L], [w * 0.6, L * 0.86], [w, L * 0.58], [w * 0.72, L * 0.3]], g = slab(pts, 0.008, 0.0028); g.rotateX(bend).translate(0, R * 0.78, z).rotateZ(a); S(g, i % 2 ? col : lightOf(col, 0.09), { m: 'metal', ot: 0.6 }); const v = tube([V(0, 0.012, 0.0062), V(0, L * 0.55, 0.0068), V(0, L * 0.84, 0.0056)], (t) => 0.0026 * (1 - t * 0.6), 4, { n: 5 }); v.rotateX(bend).translate(0, R * 0.78, z).rotateZ(a); S(v, shadeOf(col, 0.2), MF); } };
    pet(9, 0.135, 0.026, '#6a9a44', -0.012, 0.25, -0.1); pet(14, 0.12, 0.027, shadeOf(c, 0.1), -0.002, 0.5, 0.05); pet(14, 0.098, 0.024, c, 0.01, 0, 0.16);
    S(at(cyl(R * 0.98, R * 0.98, 0.014, 32), 0, 0, 0.004, H), '#6a4526', { m: 'wood', ot: 0.5 }); S(at(latheDown([[0.0, 0.032], [R * 0.4, 0.029], [R * 0.75, 0.018], [R * 0.9, 0.006], [R * 0.9, 0.0]], 34), 0, 0, 0.012, H), '#5a3a22', { m: 'leather', ot: 0.6 }); S(at(torus(R * 0.93, 0.0088, 7, 34), 0, 0, 0.013), '#d99a2e', { ...M, ot: 0.5 });
    for (let i = 1; i < 70; i++) { const a = i * 2.39996, r = R * 0.84 * Math.sqrt(i / 70), z = 0.012 + 0.032 - 0.026 * Math.pow(r / (R * 0.86), 2); S(at(stud(0.0052), Math.cos(a) * r, Math.sin(a) * r, z), i < 16 ? '#a8c25a' : i % 3 ? '#8a5c30' : '#c08a3c', { fine: true, m: 'leather', outline: false }); } // seeds, in the spiral a real one has
    S(at(chamf(0.026, R * 1.9, 0.01, 0.003), 0, 0, -0.012), '#4f7a34', { m: 'wood', ot: 0.5 }); strap(0.055, -0.055, -0.018); return;
  }
  if (s.type === 'oak') { // アイヒェンシルト (v0.15): a slice of an oak with its rings, bark all round, a branch with leaves and acorns across it
    const R = 0.176, rim = (a) => 1 + 0.035 * Math.sin(a * 3 + 1) + 0.018 * Math.sin(a * 7), pts = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * PI * 2; return [Math.cos(a) * R * rim(a), Math.sin(a) * R * rim(a)]; }); S(slab(pts, 0.022, 0.004), lightOf(c, 0.14), { m: 'wood', ot: 0.7 });
    for (let k = 1; k < 6; k++) S(tube(Array.from({ length: 41 }, (_, i) => { const a = i / 40 * PI * 2, r = R * k / 6.2 * (1 + (rim(a) - 1) * k / 5); return V(Math.cos(a) * r + 0.012, Math.sin(a) * r - 0.008, 0.0118); }), () => 0.0021, 4, { n: 60 }), shadeOf(c, k % 2 ? 0.1 : 0.2), { m: 'wood', fine: true, outline: false });
    S(tube(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * PI * 2; return V(Math.cos(a) * R * rim(a), Math.sin(a) * R * rim(a), 0); }), (t) => 0.0165 * (1 + 0.12 * Math.sin(t * 90)), 7, { n: 90 }), '#6a4a2c', { m: 'wood', ot: 0.7 });
    const br = [V(-0.12, -0.09, 0.018), V(-0.04, -0.03, 0.032), V(0.04, 0.025, 0.032), V(0.115, 0.1, 0.018)]; S(tube(br, (t) => 0.0088 * (1 - t * 0.5), 7, { n: 18 }), '#7a5632', { m: 'wood', ot: 0.5 });
    const leaf = (x, y, a, k, col) => { const o2 = [[0, 0], [0.3, 0.18], [0.24, 0.32], [0.42, 0.46], [0.3, 0.6], [0.36, 0.78], [0.16, 0.9], [0, 1.04]].map(([w, h]) => [w * k * 0.8, h * k]), L = [...o2, ...o2.slice(1, -1).reverse().map(([w, h]) => [-w, h])]; S(slab(L, 0.005, 0.0018).rotateX(0.18).rotateZ(a).translate(x, y, 0.034), col, { m: 'cloth', ot: 0.5 }); S(tube([V(0, 0.004, 0.0035), V(0, k * 0.95, 0.0035)], () => 0.0018, 4, { n: 2 }).rotateX(0.18).rotateZ(a).translate(x, y, 0.034), shadeOf(col, 0.22), { fine: true, outline: false }); };
    leaf(0.06, 0.045, -0.5, 0.085, '#7fb04a'); leaf(0.03, 0.02, 0.75, 0.085, '#93c65a'); leaf(-0.03, -0.022, -1.6, 0.08, '#6c9c3e'); leaf(-0.05, -0.036, 1.1, 0.082, '#86b850'); leaf(0.1, 0.082, 0.35, 0.07, '#a2d268');
    for (const [x, y] of [[0.012, -0.034], [0.044, -0.022]]) { S(at(new THREE.SphereGeometry(0.0145, 12, 9), x, y - 0.01, 0.038, 0, 0, 0, 0.85, 1.25, 0.85), '#d29a52', { m: 'leather', ot: 0.45 }); S(at(new THREE.SphereGeometry(0.0155, 12, 6, 0, PI * 2, 0, H), x, y - 0.004, 0.038), '#7d5630', { m: 'leather', ot: 0.35 }); }
    S(at(chamf(0.026, R * 1.7, 0.01, 0.003), 0, 0, -0.014), shadeOf(c, 0.3), { m: 'wood', ot: 0.5 }); strap(0.055, -0.055, -0.02); return;
  }
  if (s.type === 'rattan') { // 張角の藤牌: a dome of coiled cane bound with strips, red cords, a boss of iron
    const R = 0.182, dome = (r) => 0.05 * (1 - Math.pow(r / R, 2)); for (let k = 0; k < 11; k++) { const r = R * (k + 0.6) / 11; S(at(torus(r, R / 11 * 0.58, 6, 40), 0, 0, dome(r)), k % 2 ? c : lightOf(c, 0.1), { m: 'wood', ot: k === 10 ? 0.7 : 0.25 }); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; S(tube([0.2, 0.45, 0.7, 0.98].map((k) => V(Math.cos(a + k * 0.5) * R * k, Math.sin(a + k * 0.5) * R * k, dome(R * k) + 0.0095)), () => 0.0052, 5, { n: 10, flat: 0.5 }), i % 4 ? shadeOf(c, 0.2) : '#a8332c', { m: 'leather', ot: 0.3 }); }
    S(at(torus(R, 0.0125, 7, 40), 0, 0, -0.002), m, { m: 'wood', ot: 0.7 }); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; S(at(torus(0.0135, 0.0036, 5, 10), Math.cos(a) * R, Math.sin(a) * R, -0.002, H, 0, 0).rotateZ(0), lightOf(c, 0.2), { fine: true, m: 'leather' }); }
    S(at(latheDown([[0.0, 0.034], [0.02, 0.03], [0.034, 0.016], [0.04, 0.002], [0.054, -0.002]], 22), 0, 0, 0.054, H), '#d8b04a', M); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; nd(Math.cos(a) * 0.046, Math.sin(a) * 0.046, 0.056, 0.0044); }
    S(at(chamf(0.026, R * 1.7, 0.01, 0.003), 0, 0, -0.012), shadeOf(c, 0.34), { m: 'wood', ot: 0.5 }); strap(0.055, -0.055, -0.018); return;
  }
  if (s.type === 'round' || !s.type) {
    const R = 0.172, dome = (r) => 0.034 * (1 - Math.pow(r / R, 2)), n = 7, wood = (i) => (i % 3 === 0 ? shadeOf(c, 0.1) : i % 3 === 1 ? c : lightOf(c, 0.07));
    for (let i = 0; i < n; i++) { const x0 = -R + (2 * R * i) / n + 0.0012, x1 = -R + (2 * R * (i + 1)) / n - 0.0012, h = (x) => Math.sqrt(Math.max(0.0004, R * R - x * x)), xs = (u) => lerp(x0, x1, (u + 1) / 2); // planks
      const g = new THREE.BufferGeometry(), pos = [], idx = [], nu = 3, nv = 10; for (const d of [0, 0.016]) for (let j = 0; j <= nv; j++) for (let k = 0; k <= nu; k++) { const x = xs((k / nu) * 2 - 1), y = h(x) * ((j / nv) * 2 - 1); pos.push(x, y, dome(Math.hypot(x, y)) - d); } const w = nu + 1, N = w * (nv + 1); for (let j = 0; j < nv; j++) for (let k = 0; k < nu; k++) { const a = j * w + k; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w, N + a, N + a + w, N + a + 1, N + a + 1, N + a + w, N + a + w + 1); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); S(g, wood(i), { m: 'wood', outline: false }); }
    S(at(cyl(R * 0.985, R * 0.985, 0.012, 28), 0, 0, 0.004, H), shadeOf(c, 0.36), { m: 'wood', outline: false });
    S(at(torus(R, 0.0115, 7, 36), 0, 0, -0.002), m, M); S(at(latheDown([[R * 0.86, 0.0125], [R * 0.87, 0.016], [R * 1.0, 0.008], [R * 1.0, 0.0]], 36), 0, 0, 0, H), md, { ...M, ot: 0.4 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; nd(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, 0.0135); }
    if (t >= 1) for (let i = 0; i < 4; i++) { const a = i * H + PI / 4; S(at(chamf(0.02, R * 0.72, 0.006, 0.002), 0, R * 0.52, 0.026, -0.2).rotateZ(a), md, { ...M, ot: 0.4 }); for (const r of [0.42, 0.72]) nd(Math.cos(a + H) * R * r, Math.sin(a + H) * R * r, dome(R * r) + 0.0075, 0.005); }
    S(at(latheDown([[0.0, 0.034], [0.022, 0.03], [0.038, 0.018], [0.045, 0.002], [0.064, -0.001], [0.066, -0.005]], 24), 0, 0, 0.034, H), m, M); S(at(torus(0.0465, 0.004, 5, 24), 0, 0, 0.037), ml, MF); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; nd(Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0.0345, 0.0048); } S(at(cone(0.008, 0.022, 8), 0, 0, 0.074, H), ml, { ...M, ot: 0.4 });
    S(at(chamf(0.026, R * 1.7, 0.01, 0.003), 0, 0, -0.017), shadeOf(c, 0.28), { m: 'wood', ot: 0.5 }); strap(0.055, -0.055, -0.02); return;
  }
  if (s.type === 'holy') { // 神聖剣's shield (v0.6.1): white, edged in gold, a golden sun on its face. v0.16: as large as the body, from the chin to the shins
    const n = 2.15, gold = s.gem || '#ffd36b', hw = (v) => 0.355 * Math.pow(Math.min(1, v / 0.62), 0.62) * (1 - 0.06 * Math.max(0, (v - 0.62) / 0.38)), top = (u) => 0.065 * (1 - Math.abs(u)) - 0.026 * Math.sin(Math.abs(u) * PI), y0 = -0.76, y1 = 0.47, K = 0.095, Z = K - 0.034;
    const T = (g, col, o) => S(g.translate(0, 0, -Z), col, o), g = board(y0, y1, hw, K, 0.022, { top, nu: 22, nv: 26, kv: 0.016 }), P = g.userData.P; T(g, c, { m: 'metal' }); // (Z: bent round the arm that carries it)
    const edge = (e, d, k = 1) => { const pts = []; for (let i = 0; i <= 18; i++) pts.push(V(...P(-e, lerp(1 - (1 - e) * 0.6, 0.015 / e, i / 18), 0))); for (let i = 1; i <= 18; i++) pts.push(V(...P(e, lerp(0.015 / e, 1 - (1 - e) * 0.6, i / 18), 0))); for (let i = 1; i <= 16; i++) pts.push(V(...P(lerp(e, -e, i / 16), 1 - (1 - e) * 0.6, 0))); return tube(pts.map((p) => p.add(V(0, 0, d))), () => 0.0165 * k, 7, { n: 110, flat: 0.8 }); };
    T(edge(1, -0.008), m, { ...M, ot: 0.6 }); T(edge(0.86, 0.002, 0.36), m, MF); T(edge(0.81, 0.0015, 0.22), lightOf(m, 0.2), MF);
    const cy = 0.02, cz = P(0, (cy - y0) / (y1 - y0), 0)[2] + 0.01, big = (g2) => g2.scale(n, n, n * 0.72).translate(0, cy, cz); // the sun
    T(big(at(latheDown([[0.0, 0.02], [0.03, 0.016], [0.047, 0.006], [0.054, 0.0], [0.056, -0.006]], 34), 0, 0, 0, H)), gold, { glow: 0.25, m: 'metal' }); T(big(at(torus(0.06, 0.0065, 7, 38), 0, 0, -0.002)), m, { ...M, ot: 0.4 }); T(big(at(stud(0.018), 0, 0, 0.019, 0, 0, 0, 1, 1, 0.6)), '#fff6cf', { glow: 0.8, outline: false });
    for (let k = 0; k < 16; k++) { const a = k * PI / 8, l = k % 4 === 0 ? 0.075 : k % 2 ? 0.026 : 0.045, w2 = k % 2 ? 0.0055 : 0.0085; T(big(at(slab([[-w2, 0], [w2, 0], [0, l]], 0.004, 0.0015), 0, 0.068, 0).rotateZ(a).translate(0, 0, -0.006 - (k % 4 === 0 ? 0.0035 : 0))), gold, { glow: 0.2, m: 'metal', outline: false }); }
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const v = 0.87 - i * 0.04, p = P(k * (0.34 + i * 0.02), v, -0.004), q = P(k * (0.7 - i * 0.07), v + 0.05 - i * 0.02, -0.004); T(tube([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.012, (p[2] + q[2]) / 2 + 0.002], q], (r) => 0.0082 * (1 - r * 0.7), 6, { n: 8, flat: 0.5 }), m, MF); } // wings above the sun
    { const rib = []; for (let i = 0; i <= 10; i++) rib.push(V(...P(0, lerp(0.06, 0.4, i / 10), -0.004))); T(tube(rib, (r) => 0.006 + 0.007 * r, 6, { n: 14, flat: 0.5 }), m, MF); const p = P(0, 0.17, -0.004); T(at(new THREE.OctahedronGeometry(0.032, 1), p[0], p[1], p[2] + 0.006, 0, 0, 0, 0.9, 1.4, 0.6), '#8fd0ff', { glow: 0.6, m: 'crystal', outline: false }); T(at(torus(0.036, 0.0068, 5, 18), p[0], p[1], p[2] + 0.002, 0, 0, 0, 0.9, 1.35, 1), m, MF); }
    // the inside, which the player sees most: a lining of leather with a gold seam, two braces across it, the straps
    const inn = board(y0 + 0.075, y1 - 0.045, (v) => hw(v) * 0.86, K * 0.8, 0.006, { top: (u) => top(u) * 0.8, nu: 16, nv: 18, kv: 0.012 }), lz = -Z - 0.0, Q = inn.userData.P; S(inn.translate(0, 0, lz - 0.012), '#4a3a5e', { m: 'leather', outline: false });
    { const pts = []; for (let i = 0; i <= 18; i++) pts.push(V(...Q(-0.93, lerp(0.95, 0.05, i / 18), 0.006))); for (let i = 1; i <= 18; i++) pts.push(V(...Q(0.93, lerp(0.05, 0.95, i / 18), 0.006))); for (let i = 1; i <= 12; i++) pts.push(V(...Q(lerp(0.93, -0.93, i / 12), 0.95, 0.006))); S(tube(pts, () => 0.0042, 5, { n: 80 }).translate(0, 0, lz - 0.013), m, MF); }
    for (const y of [0.24, -0.27]) { const v = (y - y0 - 0.075) / (y1 - y0 - 0.12), br = []; for (let i = 0; i <= 10; i++) br.push(V(...Q(lerp(-0.86, 0.86, i / 10), v, 0.008))); S(tube(br, () => 0.012, 6, { n: 16, flat: 0.6 }).translate(0, 0, lz - 0.014), '#7a5632', { m: 'wood', ot: 0.4 }); for (const k of [-0.8, 0, 0.8]) { const q = Q(k, v, 0.008); S(at(stud(0.011), q[0], q[1], q[2] + lz - 0.026), m, MF); } }
    S(at(chamf(0.03, 0.56, 0.012, 0.003), 0, -0.015, 0.006), '#7a5632', { m: 'wood', ot: 0.5 }); strap(0.06, -0.06, -0.004); return;
  }
  // kite / tower
  const tower = s.type === 'tower', hw = tower ? (v) => 0.158 * Math.pow(Math.min(1, v / 0.3), 0.42) : (v) => 0.15 * Math.pow(Math.min(1, v / 0.66), 0.72) * (1 - 0.05 * Math.max(0, (v - 0.66) / 0.34)), y0 = tower ? -0.36 : -0.29, y1 = tower ? 0.25 : 0.18, K = tower ? 0.045 : 0.036, top = tower ? (u) => 0.022 * (1 - u * u) : (u) => 0.022 * Math.pow(1 - Math.abs(u), 0.8);
  const g = board(y0, y1, hw, K, 0.016, { top, nu: 16, nv: 18 }), P = g.userData.P; S(g, c, { m: tower ? 'metal' : 'leather' });
  const edge = (e, d, k, col, o) => { const pts = [], v1 = 1 - (1 - e) * 0.5; for (let i = 0; i <= 14; i++) pts.push(V(...P(-e, lerp(v1, 0.012 + (1 - e) * 0.35, i / 14), 0))); for (let i = 1; i <= 14; i++) pts.push(V(...P(e, lerp(0.012 + (1 - e) * 0.35, v1, i / 14), 0))); for (let i = 1; i <= 12; i++) pts.push(V(...P(lerp(e, -e, i / 12), v1, 0))); S(tube(pts.map((p) => p.add(V(0, 0, d))), () => 0.0092 * k, 6, { n: 74, flat: 0.85 }), col, o); };
  edge(1, -0.006, 1, m, { ...M, ot: 0.6 }); edge(0.85, 0.001, 0.36, t >= 3 ? ml : md, MF);
  for (const u of [-1, 1]) for (let i = 0; i < 6; i++) { const p = P(u * 0.925, 0.2 + i * 0.145, 0); nd(p[0], p[1], p[2] + 0.001, 0.0055); } for (const u of [-0.55, 0, 0.55]) { const p = P(u, 0.965, 0); nd(p[0], p[1], p[2] + 0.001, 0.0055); }
  // the bars: an upright rib and a cross bar following the curve, a boss (with a stone on the better makes) where they meet
  const rib = []; for (let i = 0; i <= 10; i++) rib.push(V(...P(0, lerp(0.05, 0.97, i / 10), -0.003))); S(tube(rib, () => 0.0135, 6, { n: 14, flat: 0.5 }), m, { ...M, ot: 0.4 }); const vb = tower ? 0.6 : 0.66, bar = []; for (let i = 0; i <= 10; i++) bar.push(V(...P(lerp(-0.96, 0.96, i / 10), vb, -0.003))); S(tube(bar, () => 0.0125, 6, { n: 14, flat: 0.5 }), m, { ...M, ot: 0.4 });
  const cp = P(0, vb, 0); S(at(latheDown([[0.0, 0.026], [0.02, 0.023], [0.034, 0.012], [0.04, 0.0], [0.042, -0.006]], 22), cp[0], cp[1], cp[2] + 0.003, H), t >= 3 ? ml : m, { ...M, ot: 0.55 }); S(at(torus(0.0415, 0.0045, 5, 22), cp[0], cp[1], cp[2] + 0.004), md, MF);
  if (s.gem) { S(at(new THREE.OctahedronGeometry(0.02, 1), cp[0], cp[1], cp[2] + 0.028, 0, 0, 0, 1, 1, 0.7), s.gem, { glow: 0.55, m: 'crystal', outline: false }); S(at(torus(0.0205, 0.004, 5, 18), cp[0], cp[1], cp[2] + 0.025), ml, MF); }
  const em = lightOf(c, t >= 4 ? -0.0 : 0.26), ec = t >= 4 ? m : em; // emblems in the quarters
  for (const k of [-1, 1]) {
    { const p = P(k * 0.5, tower ? 0.82 : 0.84, -0.001); S(at(slab([[0, 0.022], [0.008, 0.007], [0.022, 0], [0.008, -0.007], [0, -0.022], [-0.008, -0.007], [-0.022, 0], [-0.008, 0.007]], 0.003, 0.0012), 0, 0, 0, 0, k * 0.24).translate(...p), ec, { ...MF, m: t >= 3 ? 'metal' : 'leather' }); }
    for (let i = 0; i < 3; i++) { const v = (tower ? 0.42 : 0.5) - i * 0.085, p = P(k * 0.16, v - 0.05, -0.002), q = P(k * (0.72 - i * 0.1), v + 0.03, -0.002); S(tube([p, [(p[0] * 1.1 + q[0]) / 2, (p[1] + q[1]) / 2 - 0.007, (p[2] + q[2]) / 2 + 0.001], q], () => 0.0044, 5, { n: 5, flat: 0.45 }), ec, { ...MF, m: t >= 3 ? 'metal' : 'leather' }); }
  }
  if (tower) for (const v of [0.13, 0.86]) { const b2 = []; for (let i = 0; i <= 10; i++) b2.push(V(...P(lerp(-0.96, 0.96, i / 10), v, -0.002))); S(tube(b2, () => 0.0095, 5, { n: 12, flat: 0.5 }), md, { ...M, ot: 0.35 }); }
  for (const x of [-0.05, 0.05]) S(at(chamf(0.018, tower ? 0.4 : 0.28, 0.008, 0.002), x, tower ? -0.03 : 0.0, K * 0.86 - 0.021), shadeOf(tower ? '#6a5a4a' : c, 0.3), { m: 'wood', ot: 0.4 }); strap(0.06, -0.06, K * 0.8 - 0.022);
}
