// Accessories: what is worn over the clothes and cannot be swapped as armour: belts, pouches, capes, scarves, straps, glasses.
import * as THREE from 'three';
import { shadeOf, lightOf, smoothstep } from '../../core/util.js';
import { torus, at as put, tube, ellipsoid } from '../shapes.js';
import { inkC, star } from './atlas.js';
import { lerp } from './body.js';
import { tone, hang, panelCloth } from './upper.js';
import { skirtWeigh } from './lower.js';
const PI = Math.PI, H = PI / 2, P2 = PI * 2;

// a solid with rounded corners (pouch, plate, pad): x = angle round it (0 = front), y = 0 top .. 1 bottom. o: { w, h, d half sizes, n
// squareness, pos, ry, rz, prof(v) = how full it is on the way down }
export function block(o) {
  const { w, h, d } = o, n = 2 / (o.n || 4), prof = o.prof || ((v) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 7)), 0.28)), e = new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'), q = new THREE.Vector3(), P = o.pos || [0, 0, 0];
  const S = (a, v, off = 0) => { const s = Math.sin(a), c = Math.cos(a), k = prof(v); q.set(Math.sign(s) * Math.pow(Math.abs(s), n) * (w * k + off), h * (1 - 2 * v) + off * (1 - 2 * v), Math.sign(c) * Math.pow(Math.abs(c), n) * (d * k + off)); if (o.bend) q.z -= o.bend * q.x * q.x; q.applyEuler(e); return [q.x + P[0], q.y + P[1], q.z + P[2]]; };
  return { S, bone: o.bone, weigh: o.weigh, W: (w + d) * 3.4, H: h * 2.2 };
}
export function solid(F, key, o, c, paint, op = {}) {
  const at = block(o), r = F.region(key, { y0: 0, y1: 1, w: at.W, h: at.H + o.d, base: c, tone: tone(c), paint: (p) => { p.all(c); paint(p); } });
  F.piece(at, { r, closed: true, x0: -PI, x1: PI, y0: 0, y1: 1, xs: op.xs, nu: op.nu || 20, ys: op.ys || [0, 0.04, 0.12, 0.3, 0.5, 0.7, 0.88, 0.96, 1], off: 0, edges: '', c, m: op.m || 'leather', ot: op.ot || 0.6, weigh: o.weigh || null, fine: op.fine }); return at;
}
export const buckle = (F, bone, p, ry, s, c, o = {}) => F.add(bone, put(torus(s, s * 0.2, 4, 4), 0, 0, 0, 0, 0, PI / 4).scale(1.2, 0.95, 0.8).rotateZ(o.rz || 0).rotateY(ry).translate(...p), c, { m: 'metal', ot: 0.4 });

// a strap over one shoulder to the opposite hip, once round the body (k = 1: over the left shoulder)
export function strap(F, c, w, k, off, met) {
  const { M } = F, { q } = M, K = [[1.5, 0.968], [1.02, 0.925], [0.6, 0.79], [0.2, 0.58], [-0.3, 0.36], [-0.86, 0.17], [-H, 0.08], [-2.3, 0.17], [-2.86, 0.38], [-3.34, 0.58], [-3.75, 0.77], [-4.25, 0.915], [1.5 - P2, 0.968]].map(([a, h]) => new THREE.Vector3(a * M.sh, q(h), 0)), C = new THREE.CatmullRomCurve3(K, false, 'centripetal'), len = 1.36 * M.T * 2, t0 = new THREE.Vector3(), p0 = new THREE.Vector3();
  const at = { ...M.trunk, S: (x, y, d) => { const t = Math.min(1, Math.max(0, y)); C.getPoint(t, p0); C.getTangent(t, t0); const l = Math.hypot(t0.x, t0.y) || 1; return M.trunk.S(k * (p0.x - t0.y / l * x) / M.sh, p0.y + t0.x / l * x, d); } };
  const r = F.region('strap' + w, { x0: -w / 2, x1: w / 2, y0: 0, y1: 1, w, h: len * 0.5, base: c, tone: tone(c), wrap: false, paint: (p) => { p.all(c); for (const s of [1, -1]) { p.ink([[s * w * 0.46, 0], [s * w * 0.46, 1]], 1.6, { taper: '', smooth: false }); p.stitch([[s * w * 0.34, 0], [s * w * 0.34, 1]], lightOf(c, 0.36), 0.9); } for (let i = 0; i < 5; i++) p.dot([0, 0.2 + i * 0.012], 1.6, inkC(c), { ink: 0, shine: 0 }); } });
  F.piece(at, { r, x0: -w / 2, x1: w / 2, y0: 0, y1: 1, nu: 2, nv: 52, off, th: 0.005, c, m: 'leather', ot: 0.5 }); const b = at.S(0, 0.27, off + 0.004), n = at.S(0, 0.27, off + 0.02); buckle(F, 'hips', b, Math.atan2(n[0] - b[0], n[2] - b[2]), w * 0.62, met, { rz: -0.7 * k });
}
// a belt round the waist; slant: how far it drops to the right hip; h: height of its middle
export function belt(F, C, o = {}) {
  const { M } = F, c = o.c || C.lea, w = o.w || 0.034, h0 = o.h ?? 0.066, sl = o.slant || 0, off = o.off ?? 0.021, y = (x) => h0 - sl * (0.5 - 0.5 * Math.cos(x + H)), at = hang(M), S = (x, v, d) => at.S(x, y(x) + v, d);
  const r = F.region('belt' + (o.key || ''), { y0: w / 2, y1: -w / 2, w: M.trunk.W * 0.9, base: c, tone: tone(c), q: 1.25, paint: (p) => { p.all(c); for (const s of [1, -1]) { p.ink([[-PI, s * w * 0.44], [PI, s * w * 0.44]], 1.5, { taper: '', smooth: false }); p.stitch([[-PI, s * w * 0.3], [PI, s * w * 0.3]], lightOf(c, 0.34), 0.9); } for (let i = 0; i < 6; i++) p.dot([0.34 + i * 0.09, 0], 1.7, inkC(c), { ink: 0, shine: 0 }); p.tab([0.82, 0], 9, w * 1000 * 0.96, shadeOf(c, 0.16), { ink: 1.2 }); for (const x of [-1.2, 1.35, PI - 0.5, -PI + 0.5]) p.tab([x, 0], 9, w * 1000, o.loop || shadeOf(c, 0.2), { ink: 1.2 }); if (o.studs) for (let i = 0; i < 18; i++) p.dot([-PI + i * 0.35, 0], 2.4, C.met); } });
  F.piece({ ...at, S }, { r, closed: true, x0: -PI, x1: PI, y0: w / 2, y1: -w / 2, nu: 40, nv: 1, off, th: 0.006, c, m: 'leather', ot: 0.6, weigh: () => ['hips', 'hips', 0] });
  const z = S(0, 0, off + 0.005); buckle(F, 'hips', z, 0, w * 0.6, o.met || C.met); F.add('hips', new THREE.BoxGeometry(0.004, w * 0.9, 0.005).translate(z[0] + 0.002, z[1], z[2] + 0.001), lightOf(o.met || C.met, 0.2), { m: 'metal', fine: true });
}
export function pouch(F, C, o = {}) {
  const { M } = F, a = o.a ?? -1.25, h = o.h ?? 0.04, at = hang(M), off = (o.off ?? 0.026) + 0.014, p = at.S(a, h, off), n = at.S(a, h, off + 0.02), ry = Math.atan2(n[0] - p[0], n[2] - p[2]), c = o.c || C.lea, k = o.k || 1;
  solid(F, 'pouch', { w: 0.036 * k, h: 0.036 * k, d: 0.0175 * k, n: 5, pos: p, ry, bone: 'hips' }, c, (g) => { g.fill([[-PI, -0.02], [PI, -0.02], [PI, 0.4], [1.2, 0.42], [0.6, 0.55], [0, 0.6], [-0.6, 0.55], [-1.2, 0.42], [-PI, 0.4]], lightOf(c, 0.1), { ink: 1.8, smooth: false }); g.stitch([[-1.0, 0.4], [-0.55, 0.49], [0, 0.535], [0.55, 0.49], [1.0, 0.4]], lightOf(c, 0.42)); g.tab([0, 0.6], 11, 22, shadeOf(c, 0.2), { ink: 1.3 }); g.dot([0, 0.62], 3.2, C.met); g.fade(1, 0.72, 0.6); });
}
export const ACC = {
  belt(F, C, o) { const off = Math.max(0.0195, (o.up.off ?? 0.013) + 0.0055, (o.lo.band || 0) + 0.005); belt(F, C, { off, ...o }); if (o.pouch !== false && !o.parts.acc.some((a) => a.k === 'apron')) pouch(F, C, { off: off + 0.003, a: o.pa, c: o.pc }); },
  pouch,
  // an apron tied at the waist; o.bib: it covers the chest too, o.pocket
  apron(F, C, o) {
    const { M } = F, { q } = M, c = o.c, tr = o.trim || shadeOf(c, 0.2), off = (o.up.off ?? 0.012) + 0.007, w = 0.62, h1 = o.len ?? -(M.L1 * 0.78);
    panelCloth(F, c, null, { h0: 0.078, h1, w, wide: M.hipW / 0.115 * 1.12, off, back: false, key: 'apron', weigh: o.lo.skirt ? skirtWeigh(M) : undefined, paint: (p) => { p.band(-w, w, h1 + 0.012, h1 + 0.02, tr, { n: 2, ink: 0.9 }); if (o.pocket !== false) { p.fill([[-0.3, 0.0], [0.3, 0.0], [0.28, -0.085], [-0.28, -0.085]], shadeOf(c, 0.06), { smooth: false, ink: 1.6 }); p.stitch([[-0.28, -0.008], [0.28, -0.008]], lightOf(c, 0.3)); p.ink([[0, 0], [0, -0.085]], 1.3, { taper: '' }); } } });
    if (o.bib) { const y0 = q(0.72), y1 = 0.07, x = (h) => lerp(0.95, 0.62, smoothstep(0.08, y0, h)), hv = (v) => lerp(y0, y1, v), r = F.region('bib', { x0: -1, x1: 1, y0, y1, w: M.trunk.W * 0.32, base: c, tone: tone(c), wrap: false, paint: (p) => { p.all(c); p.band(-1, 1, y0, y0 - 0.014, tr, { n: 2 }); for (const s of [1, -1]) { p.fold([s * 0.75, q(0.3)], [s * 0.3, q(0.2)], 5 * s, 8); p.fold([s * 0.7, 0.13], [s * 0.25, 0.1], 4 * s, 7); } } });
      F.piece(M.trunk, { r, x0: (v) => -x(hv(v)), x1: (v) => x(hv(v)), y0, y1, nu: 14, nv: 10, off: off + 0.001, th: 0.005, c, ot: 0.7 });
      for (const s of [1, -1]) { const r2 = F.region('bibstrap', { x0: 0, x1: 0.16, y0: 0, y1: 1, w: 0.02, h: 0.3, base: tr, tone: tone(tr), wrap: false, paint: (p) => p.all(tr) }), at = { ...M.trunk, S: (u, v, d) => { const t = v * 2; return M.trunk.S(s * (t < 1 ? lerp(0.5, 1.02, t) : lerp(1.02, PI - 0.55, t - 1)) + s * (u - 0.08), t < 1 ? lerp(y0 - 0.008, q(0.955), Math.sin(t * H)) : lerp(q(0.955), q(0.45), 1 - Math.cos((t - 1) * H)), d); } }; F.piece(at, { r: r2, x0: 0, x1: 0.16, y0: 0, y1: 1, nu: 2, nv: 22, off: off + 0.002, th: 0.004, c: tr, ot: 0.4 }); } }
    const wb = F.region('apronband', { y0: 0.012, y1: -0.012, w: M.trunk.W * 0.5, base: tr, tone: tone(tr), paint: (p) => { p.all(tr); p.stitch([[-PI, 0.008], [PI, 0.008]], lightOf(tr, 0.3)); } }), hg = hang(M); F.piece({ ...hg, S: (a, v, d) => hg.S(a, 0.074 + v, d) }, { r: wb, closed: true, x0: -PI, x1: PI, y0: 0.012, y1: -0.012, nu: 34, nv: 1, off: off + 0.003, th: 0.005, c: tr, ot: 0.5, weigh: () => ['hips', 'hips', 0] });
  },
  sling(F, C, o) { strap(F, o.c || C.lea, o.w || 0.026, o.side || 1, (o.up.off ?? 0.013) + 0.009, C.met); },
  // a scarf wound round the neck, one end hanging in front or behind
  scarf(F, C, o) {
    const { M } = F, { nk, q } = M, c = o.c || '#c0453a', h0 = q(1.02), R = (v) => nk * (1.75 + 0.55 * Math.sin(PI * Math.min(1, v * 0.9 + 0.1))), S = (a, v, d = 0) => { const r = R(v) + d + 0.004 * Math.sin(v * 9 + a * 2); return [Math.sin(a) * r * 1.02, h0 + 0.03 - 0.075 * v - 0.012 * Math.cos(a), Math.cos(a) * r * 0.96 - 0.012]; }, at = { bone: 'hips', S, weigh: () => ['chest', 'neck', 0.15] };
    const r = F.region('scarf', { y0: 0, y1: 1, w: P2 * nk * 2, h: 0.09, base: c, tone: tone(c), paint: (p) => { p.all(c); for (const [a, b, y, d] of [[-2.8, -0.6, 0.25, 7], [-0.9, 1.4, 0.35, 8], [0.9, 2.9, 0.22, 6], [-2.4, 0.2, 0.62, 8], [0.1, 2.5, 0.7, 7], [2.0, 3.9, 0.5, 6]]) p.fold([a, y], [b, y + 0.12], d, 8); } });
    F.piece(at, { r, closed: true, x0: -PI, x1: PI, y0: 0, y1: 1, nu: 28, nv: 8, off: 0, th: 0.006, back: true, c, ot: 0.8 });
    const L = o.len || 0.3, w = 0.042, back = o.back !== false, E = { ...M.trunk, S: (x, v, d) => { const a = (back ? PI + 0.35 : 0.38) + x * 8 * (1 - 0.2 * v), h = q(0.96) - L * v; return hang(M).S(a, h, d + 0.024 + 0.01 * v + 0.005 * Math.sin(v * 7 + x * 60)); } }, r2 = F.region('scarfEnd', { x0: -w, x1: w, y0: 0, y1: 1, w: w * 2, h: L, base: c, wrap: false, tone: tone(c), paint: (p) => { p.all(c); p.fold([-0.02, 0.05], [-0.012, 0.7], 3, 7, { taper: 'end' }); p.fold([0.014, 0.1], [0.02, 0.8], -3, 6, { taper: 'end' }); p.band(-w, w, 0.93, 0.89, lightOf(c, 0.3), { n: 2 }); } });
    F.piece(E, { r: r2, x0: -w, x1: w, y0: 0, y1: 1, nu: 4, nv: 12, off: 0, th: 0.006, back: true, c, ot: 0.7, weigh: M.trunk.weigh });
  },
  glasses(F, C, o) { const { hc, hr } = F.M, c = o.c || '#3a3446'; for (const s of [-1, 1]) { F.add('head', put(torus(hr * 0.26, hr * 0.022, 5, 22), s * hr * 0.4, hc - hr * 0.13, hr * 0.955, 0, s * 0.36, 0, 1.08, 0.86, 1), c, { m: 'metal', ot: 0.2 }); F.add('head', tube([[s * hr * 0.66, hc - hr * 0.08, hr * 0.85], [s * hr * 0.93, hc - hr * 0.04, hr * 0.4], [s * hr * 0.99, hc - hr * 0.02, -hr * 0.02]], () => hr * 0.02, 5, { n: 6 }), c, { m: 'metal', ot: 0.2 }); } F.add('head', tube([[-hr * 0.14, hc - hr * 0.1, hr * 1.0], [0, hc - hr * 0.06, hr * 1.02], [hr * 0.14, hc - hr * 0.1, hr * 1.0]], () => hr * 0.02, 5, { n: 5 }), c, { m: 'metal', ot: 0.2 }); },
  // a cape from both shoulders, or over the left one only
  cape(F, C, o) {
    const { M, B } = F, { T, sh } = M, c = o.c, L = o.len || 0.8, Wd = (o.w || 0.15) * 2, half = !!o.half, tr = o.trim || C.met, tat = !!o.tattered;
    const S = (u, v, d = 0) => { if (half) { const q = smoothstep(0, 0.2, v), w = sh * 1.2, x = lerp(-0.002, w, u) * (1 + 0.32 * v), f = Math.sin(u * 14 + 0.6) * (0.012 * v + 0.001) * q, y0 = T * 0.085 - 0.022 * u * u; return [x, y0 - L * (1 + 0.14 * (1 - u)) * v + d * (1 - q), lerp(0.115 * M.W, 0.03 * u * u - 0.004 - 0.05 * v * v, Math.sin(q * H)) + f - d * q - 0.012]; }
      // from the neck over both shoulders, then straight down behind the arms
      const k = Math.min(1, v / 0.17), g = Math.max(0, (v - 0.17) / 0.83), sp = lerp(4.1, 2.35, smoothstep(0, 1, Math.min(1, v / 0.4))), a = (u - 0.5) * sp, R0 = M.nk * 1.75, R1 = sh + M.ar * 1.25, rx = lerp(R0, R1, Math.pow(k, 0.85)) + g * Math.max(0.02, Wd * 0.75 - R1), rz = lerp(R0 * 0.95, M.sh * 0.88, k) + 0.03 * k + g * 0.075, w = Math.cos(a * 5.5) * 0.016 * smoothstep(0.1, 0.7, v), jag = tat ? -0.05 * Math.abs(Math.sin(u * 31)) * Math.max(0, v - 0.9) * 10 * ((Math.floor(u * 9) % 3) + 1) * 0.5 : 0, y0 = T * 0.015, drop = (1 - Math.cos(k * H)) * T * 0.16 + k * T * 0.05;
      return [Math.sin(a) * (rx + w + d), y0 - drop - g * (L - T * 0.2) - jag, -Math.cos(a) * (rz + w + d) + 0.1 * M.W - 0.012]; };
    const at = { bone: 'cape', S, weigh: (x, y) => ['chest', 'cape', half ? smoothstep(0.02, -0.16, y) : smoothstep(-T * 0.12, -T * 0.5, y)] }, w0 = half ? sh * 1.4 : Wd * 1.5, r = F.region('cape', { x0: 0, x1: 1, y0: 0, y1: 1, w: w0, h: L, wrap: false, q: 0.8, base: c, tone: tone(c), paint: (p) => {
      p.all(c); const n = half ? 4 : 6; for (let i = 0; i < n; i++) { const u = (i + 0.6) / n; p.shade([[u, 0.04], [u + 0.012, 0.4], [u + 0.05, 1.0], [u - 0.055, 1.0], [u - 0.03, 0.5]], 0.85); p.ink([[u, 0.05], [u + 0.012, 0.42], [u + 0.045, 0.97]], 2, { taper: 'start' }); }
      if (!tat) { p.band(0, 1, 0.965, 0.915, o.border || tr, { n: 2 }); p.band(0, 1, 0.9, 0.89, tr, { n: 2, ink: 0.8 }); for (const x of [0, 1]) p.band(x ? 0.965 : 0, x ? 1 : 0.035, 1, 0, o.border || tr, { n: 2 }); if (o.mark) p.free([0.5, 0.42], (g) => star(g, tr, 40, inkC(c))); } else for (let i = 0; i < 7; i++) p.ink([[0.1 + i * 0.13, 0.86 + (i % 3) * 0.03], [0.11 + i * 0.13, 1]], 1.8, { taper: 'start' });
    } });
    F.piece(at, { r, x0: 0, x1: 1, y0: 0, y1: 1, nu: half ? 18 : 30, ys: half ? undefined : [0, 0.04, 0.08, 0.12, 0.16, 0.2, 0.26, 0.33, 0.42, 0.52, 0.62, 0.72, 0.82, 0.91, 1], nv: 14, off: 0, th: 0.007, inner: 0.55, back: true, c, ot: 0.9 });
    if (o.leaves) { // v0.18: a cloak of fallen leaves: rows of them from the hem up to the collar, each over the one below
      const rows = 11, n0 = 15; for (let j = rows; j >= 0; j--) { const v = 0.02 + j / rows * 0.96, n = Math.round(n0 * (0.62 + 0.45 * v)); for (let i = 0; i < n; i++) {
        const h = Math.sin(i * 91.7 + j * 37.3) * 9973, q = h - Math.floor(h), u = Math.min(0.99, Math.max(0.01, (i + (j % 2) * 0.5 + 0.25) / n)), a = S(u, v, 0.008 + 0.006 * q), b = S(u, Math.min(1, v + 0.05), 0.008), c2 = S(Math.min(1, u + 0.02), v, 0.008), dn = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), sd = new THREE.Vector3(c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]).normalize(), nn = sd.clone().cross(dn).normalize(); if (nn.z > 0 && Math.abs(u - 0.5) < 0.3) nn.negate();
        const l = 0.105 + 0.05 * q, w = l * 0.36, g = new THREE.BufferGeometry(), at2 = (x, y, z) => [a[0] + sd.x * x + dn.x * y + nn.x * z, a[1] + sd.y * x + dn.y * y + nn.y * z, a[2] + sd.z * x + dn.z * y + nn.z * z], tw = (q - 0.5) * 0.9, R = (x, y) => [x * Math.cos(tw) - y * Math.sin(tw), x * Math.sin(tw) + y * Math.cos(tw)], pt = (x, y, z) => at2(...R(x, y), z), rib = [[0, 0], [w * 0.75, l * 0.22], [w, l * 0.45], [w * 0.62, l * 0.75], [0, l * 1.05]], P = []; for (let k = 0; k < 4; k++) for (const s of [1, -1]) { const A = pt(0, rib[k][1], 0.012 + 0.012 * k / 4), B2 = pt(0, rib[k + 1][1], 0.012 + 0.012 * (k + 1) / 4), C1 = pt(s * rib[k][0], rib[k][1], 0.002 + 0.02 * k / 4), D1 = pt(s * rib[k + 1][0], rib[k + 1][1], 0.002 + 0.02 * (k + 1) / 4), T2 = s > 0 ? [[A, C1, D1], [A, D1, B2]] : [[A, D1, C1], [A, B2, D1]]; for (const t of T2) P.push(...t[0], ...t[1], ...t[2], ...t[0], ...t[2], ...t[1]); }
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const W = at.weigh(0, a[1]); B.add('cape', g, o.leaves[(i * 5 + j * 3 + (q > 0.5 ? 1 : 0)) % o.leaves.length], { m: 'plain', noAo: true, ot: 0.35, outline: (i + j) % 2 === 0, weigh: () => W });
      } }
    }
    if (!half) for (const u of [0.06, 0.94]) { const p = S(u, 0.07, 0.006); B.add('cape', put(ellipsoid(0.02, 0.02, 0.009, 14, 8), 0, 0, 0).rotateY((u - 0.5) * 0.9).translate(...p), tr, { m: 'metal', ot: 0.45, weigh: () => ['chest', 'cape', 0] }); }
  },
  hairpin(F, C, o) { const { hc, hr } = F.M, c = o.c || '#ffcf5a', x = -hr * 0.74, y = hc + hr * 0.42, z = hr * 0.88; for (let i = 0; i < 5; i++) { const a = i * PI * 0.4; F.add('head', put(ellipsoid(hr * 0.09, hr * 0.062, 0.008, 9, 6), Math.cos(a) * hr * 0.11, Math.sin(a) * hr * 0.11, 0.008, 0, 0, a).rotateY(-0.68).translate(x, y, z), c, { ot: 0.4 }); } F.add('head', put(ellipsoid(0.007, 0.007, 0.007, 8, 6), 0, 0, 0.014).rotateY(-0.68).translate(x, y, z), '#ff8a9a', { ot: 0.2 }); },
  earrings(F, C, o) { const { hc, hr } = F.M; for (const s of [-1, 1]) F.add('head', put(ellipsoid(0.0055, 0.0085, 0.0055, 8, 6), s * hr * 1.0, hc - hr * 0.36, -hr * 0.02), o.c || C.met, { m: 'metal', ot: 0.25 }); },
};
