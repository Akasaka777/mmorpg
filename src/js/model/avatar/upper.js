// Upper bodies. Each garment builds itself on the trunk and the arms and says what it covers: { trunk: lowest covered height of the
// neckline, hem, arm: where the sleeve ends (metres down the arm) }.
import { shadeOf, lightOf, smoothstep } from '../../core/util.js';
import { curve } from '../shapes.js';
import { inkC, star } from './atlas.js';
import { rows, lerp, hipBend } from './body.js';
const PI = Math.PI, H = PI / 2, P2 = PI * 2;
export const tone = (c) => { const n = parseInt(c.slice(1), 16), l = (0.3 * (n >> 16) + 0.6 * ((n >> 8) & 255) + 0.1 * (n & 255)) / 255; return l > 0.7 ? '#bcbad6' : l > 0.35 ? '#a7a2c8' : '#9d99bd'; }; // the shade that suits a cloth: pale cloth takes a pale one

// the surface of a coat: the trunk down to the hips, from there it hangs free and widens (fl), in shallow folds
export function hang(M, o = {}) {
  const at = M.trunk, hk = o.from ?? 0.015, fl = o.flare ?? 0.36, n = o.folds ?? 7, wv = o.wave ?? 0.007;
  const S = (a, h, off = 0) => { if (h >= hk) return at.S(a, h, off); const d = hk - h, p = at.S(a, hk, off + 0.012 * smoothstep(0, 0.05, d)), k = 1, w = wv * Math.min(1, d / 0.12) * Math.cos(a * n), s = Math.sin(a), c = Math.cos(a), out = M.over && !o.free ? Math.max(fl * d + w, M.over(d + 0.012) + 0.004 + 0.017 * Math.min(1, d / 0.09)) : fl * d + w; return [p[0] * k + s * out, h, p[2] * k + c * out * (M.over && !o.free ? 0.93 : 0.85)]; };
  return { ...at, S };
}
// folds of a sleeve: from the armpit, in the bend of the elbow, above the cuff
export function sleeveFolds(p, M, o = {}) {
  const { U, F, ar: a } = M, k = o.k || 1; if (o.top !== false) { p.fold([2.5, a * 1.1], [1.1, a * 1.9], -5, 8 * k); p.fold([2.7, a * 1.9], [1.5, a * 2.9], -4, 6 * k); p.fold([-2.6, a * 1.2], [-1.2, a * 2.1], 5, 8 * k); }
  if (o.end > U) { for (const [x, y, b] of [[0.35, U - 0.036, 5], [0.1, U - 0.004, -3], [0.35, U + 0.032, -6]]) p.fold([1.85, U + (y - U) * 0.25], [x, y], b, 7 * k); for (const y of [-0.012, 0.016]) p.fold([-1.9, U + y], [-1.05, U + y * 1.6], y > 0 ? -4 : 4, 6 * k); }
  if (o.end > U + F * 0.4) { p.fold([1.6, o.end - 0.05], [0.2, o.end - 0.03], 4, 5 * k); p.fold([-0.4, o.end - 0.035], [-1.7, o.end - 0.055], 4, 5 * k); }
}
// a pair of sleeves. end = where they stop; off(t) = how loose
export function sleeves(F, o) {
  const { M } = F, y0 = M.arm.R.y0, a = M.ar, cap = [-1.1, -0.7, -0.35, 0, 0.25, 0.5, 0.75, 1, 1.35].map((k) => k * a), end = o.end, key = o.key || 'sleeve';
  for (const s of ['R', 'L']) { const A = M.arm[s], r = F.region(key, { y0, y1: end, w: A.W, base: o.c, tone: tone(o.c), paint: (p) => { p.all(o.c); if (o.under) o.under(p); if (o.folds !== false) sleeveFolds(p, M, { end, ...(o.fold || {}) }); if (o.paint) o.paint(p); if (!o.open) p.fade(end, end - 0.02, 0.35); } });
    F.piece(A, { r, closed: true, x0: -PI, x1: PI, y0, y1: end, nu: 20, ys: rows(y0, end, o.nv || 20, [...cap, ...(o.steps || [])]), off: o.off || 0.007, th: 0.005, edges: 'b', c: o.c, m: o.m || 'cloth', ot: 0.85, otf: A.seam }); }
}
// a cuff turned back over the arm between y0 (upper edge) and y1
export function cuffs(F, o) {
  const { M } = F; for (const s of o.only ? [o.only] : ['R', 'L']) { const A = M.arm[s], r = F.region(o.key || 'cuff', { y0: o.y0 - 0.02, y1: o.y1, w: A.W * 1.1, base: o.c, tone: tone(o.c), paint: (p) => { p.all(o.c); const top = o.top || (() => o.y0); if (o.trim) { p.band(-PI, PI, (x) => top(x) + 0.004, (x) => top(x) - 0.002, o.trim, { ink: 1.2 }); } p.ink([[-PI, o.y1 - 0.003], [PI, o.y1 - 0.003]], 1.8, { taper: '', smooth: false }); if (o.paint) o.paint(p); } });
    F.piece(A, { r, closed: true, x0: -PI, x1: PI, y0: o.top ? (u) => o.top(-PI + PI * 2 * u) : o.y0, y1: o.y1, nu: 24, nv: 4, off: (x, y) => o.off + (o.flare || 0) * (o.y1 - y), th: 0.005, back: true, c: o.c, m: o.m || 'cloth', ot: 0.8 }); }
}
// a collar standing round the neck; open: half the gap in front, h: height, w: how far it leans out
export function collar(F, o) {
  const { M } = F, { q, nk } = M, h0 = q(0.93), h1 = q(1.0) + o.h, R = (y) => nk * lerp(o.r0 ?? 1.95, o.r1 ?? 1.7, smoothstep(h0, q(1.0), y)) + Math.max(0, y - q(1.0)) * (o.w ?? 0.2), at = { bone: 'hips', weigh: () => ['chest', 'neck', 0.0], S: (a, y, off = 0) => { const r = R(y) + off; return [Math.sin(a) * r, y + (o.tilt ?? 0.1) * -Math.cos(a) * nk, Math.cos(a) * r * 0.94 - 0.014]; } };
  const top = (x) => h1 - (o.dip ?? 0.012) * Math.exp(-Math.pow((x < PI ? x - o.open : P2 - o.open - x) / 0.5, 2)), r = F.region(o.key || 'collar', { x0: 0, x1: P2, y0: h1 + 0.004, y1: h0, w: P2 * nk * 1.7, base: o.c, tone: tone(o.c), wrap: false, paint: (p) => { p.all(o.c); if (o.trim) p.band(0, P2, (x) => top(x) - (o.tw || 0.007), (x) => top(x) + 0.004, o.trim, { ink: 1.4 }); if (o.paint) o.paint(p, top); p.fade(h0, h0 + 0.03, 0.5); } });
  F.piece(at, { r, x0: o.open, x1: P2 - o.open, y0: (u) => top(o.open + (P2 - 2 * o.open) * u), y1: h0, nu: 26, nv: 5, off: 0.004, th: 0.006, back: true, inner: 0.3, c: o.c, m: o.m || 'cloth', ot: 0.75 });
}
// a high-necked shirt: what shows in the opening of a coat, and its collar
export function innerShirt(F, C, o = {}) {
  const { M } = F, { q } = M, c = o.c || C.in, w = o.w ?? 1.3, r = F.region('inner', { x0: -w, x1: w, y0: q(1.06), y1: o.low ?? 0.0, w: M.trunk.W * w / PI, base: c, tone: tone(c), wrap: false, paint: (p) => { p.all(c); for (const s of [1, -1]) { p.fold([s * 0.1, q(0.62)], [s * 0.7, q(0.7)], -6 * s, 7); p.fold([s * 0.08, q(0.35)], [s * 0.6, q(0.42)], -5 * s, 6); p.fold([s * 0.1, q(0.12)], [s * 0.6, q(0.16)], -4 * s, 6); } if (o.paint) o.paint(p); else { p.band(-0.05, 0.05, o.low ?? 0, q(1.06), shadeOf(c, 0.12), { n: 2, ink: 1.2 }); for (let i = 0; i < 5; i++) p.dot([0, q(0.9 - i * 0.2)], 2.6, C.met); } } });
  F.piece(M.trunk, { r, x0: -w, x1: w, y0: q(1.05), y1: o.low ?? 0.0, nu: 18, nv: 20, off: 0.0025, edges: '', c, ot: 0, outline: false });
  if (o.neck !== false) highNeck(F, c, o.neckH ?? 0.032, C.met, o.neckTrim);
}
// a shirt collar turned down: it leaves the neck and falls on the coat, its points in front
export function foldCollar(F, c, st) {
  const { M } = F, { q, nk } = M, S = (a, v, d = 0) => { const s = Math.sin(a), k = Math.cos(a), r = nk * 1.34 + 0.003, y0 = q(1.0) + 0.019 - 0.012 * (k > 0 ? k : 0), f = Math.exp(-Math.pow((a < PI ? a : P2 - a) / 0.62, 2)), e = M.trunk.S(a, q(0.945 - 0.055 * f), 0.016), t = smoothstep(0, 1, v), A = [s * r, y0, k * r * 0.94 - 0.014], b = 0.011 * Math.sin(PI * Math.min(1, v * 1.15)); return [lerp(A[0], e[0], v) + s * (b + d), lerp(A[1], e[1], 0.35 * v + 0.65 * t) + b * 0.6 + d * 0.4, lerp(A[2], e[2], v) + k * (b + d)]; };
  const gap = (v) => 0.1 + 0.2 * v, r = F.region('fold', { x0: 0, x1: P2, y0: 0, y1: 1, w: P2 * nk * 1.9, h: 0.05, base: c, tone: tone(c), wrap: false, paint: (p) => { p.all(c); p.fade(0, 0.3, 0.4); if (st) p.stitch([[0, 0.86], [P2, 0.86]], st); else p.ink([[0, 0.9], [P2, 0.9]], 1.2, { taper: '', a: 0.6 }); } });
  F.piece({ bone: 'hips', S, weigh: () => ['chest', 'neck', 0] }, { r, x0: gap, x1: (v) => P2 - gap(v), y0: 0, y1: 1, nu: 28, nv: 5, off: 0, th: 0.005, back: true, inner: 0.35, c, ot: 0.65 });
}
export function highNeck(F, c, h = 0.03, met = '#c8a45a', trim) {
  const r = F.region('highneck', { y0: h, y1: -0.035, w: P2 * F.M.nk * 1.1, base: c, tone: tone(c), paint: (p) => { p.all(c); p.band(-PI, PI, h - 0.006, h, trim || lightOf(c, 0.12), { ink: 1.2 }); p.shade([[-1.7, h - 0.006], [1.7, h - 0.006], [1.2, h * 0.3], [0, h * 0.05], [-1.2, h * 0.3]], 0.9); p.ink([[0, h], [0, -0.03]], 1.2, { taper: '' }); } });
  F.piece(F.M.neck, { r, closed: true, x0: -PI, x1: PI, y0: h, y1: -0.032, nu: 22, nv: 5, off: 0.0045, th: 0.004, edges: 't', c, ot: 0.6 });
}

// a coat that opens in front. L(h), R(h): the front edges (angles; L on the character's left, may cross the middle), hem(a): height of the
// hem, a = 0 .. 2 PI round from the front over the left side. Returns the brushes' helpers for its picture.
export function coat(F, o) {
  const { M } = F, { q } = M, at = hang(M, o.hang), top = q(1.02), X0 = -0.75, X1 = P2 + 0.75, low = o.low, r = F.region(o.key || 'coat', { x0: X0, x1: X1, y0: top, y1: low - 0.004, w: M.trunk.W * (X1 - X0) / P2, base: o.c, tone: tone(o.c), wrap: false, paint: (p) => { p.all(o.c); o.paint(p); } });
  const was = M.standsOut; M.standsOut = (h) => Math.max(was ? was(h) : 0, h > o.hem(H) ? at.S(H, h, (o.off ?? 0.0125) + 0.006)[0] : 0); // (the hanging arms keep clear of it)
  const eh = o.hem(0), hv = (v) => lerp(top, eh, v), x0 = (v) => o.L(hv(v)), x1 = (v) => P2 - o.R(hv(v)), split = (a) => smoothstep(PI - 0.7, PI + 0.7, a), tails = o.tail !== false && low < -0.16;
  F.piece(at, { r, x0, x1, y0: top, y1: (u) => o.hem(x0(1) + (x1(1) - x0(1)) * u), nu: 46, ys: rows(top, eh, 26), off: (a) => (o.off ?? 0.0125) - 0.004 * split(a), th: 0.006, back: true, inner: 0.42, c: o.c, m: o.m || 'cloth', ot: 0.9, otf: (x, y) => 1 - 0.55 * smoothstep(q(0.9), q(1.0), y),
    weigh: (x, y, z) => (y > 0.02 ? M.trunk.weigh(x, y) : tails ? (z < 0 ? ['hips', 'tail', smoothstep(-0.03, -0.2, y) * smoothstep(0, -0.06, z)] : ['hips', x > 0 ? 'thighL' : 'thighR', hipBend(-y - M.HJ) * smoothstep(0, 0.04, z)]) : ['hips', x > 0 ? 'thighL' : 'thighR', hipBend(-y - M.HJ) * smoothstep(0.0, 0.06, Math.abs(x)) * 0.86]) });
  return at;
}
// brushes for coats: a border along a front edge / the hem, w = its width in radians / metres
export const edgeBand = (p, e, h0, h1, w, c, o = {}) => { const A = [], B = [], n = 26; for (let i = 0; i <= n; i++) { const h = lerp(h0, h1, i / n); A.push([e(h) - 0.12 * Math.sign(w), h]); B.push([e(h) + (typeof w === 'function' ? w(h) : w), h]); } p.fill([...A, ...B.slice().reverse()], c); p.ink(B, o.ink || 1.7, { taper: '', c: inkC(c), smooth: false }); if (o.stitch) p.stitch(B.map(([x, h]) => [x - Math.sign(w) * 0.035, h]), o.stitch); };
export const hemBand = (p, hem, a0, a1, w, c, o = {}) => p.band(a0, a1, (x) => hem(x) - 0.01, (x) => hem(x) + w, c, { n: 60, ink: o.ink || 1.7 });
// folds of the trunk of a coat (a = 0 .. 2 PI): under the arms, over the belt, on the back
export function bodyFolds(p, M, o = {}) {
  const { q } = M, belt = o.belt ?? 0.06; for (const s of [1, -1]) { const X = (a) => (s > 0 ? a : P2 - a); p.fold([X(1.55), q(0.62)], [X(0.8), q(0.5)], 6 * s, 9); p.fold([X(1.5), q(0.44)], [X(0.75), q(0.3)], 6 * s, 8); p.fold([X(1.35), belt + 0.045], [X(0.62), belt + 0.022], -5 * s, 8); p.fold([X(2.0), q(0.55)], [X(2.7), q(0.4)], -6 * s, 9); p.fold([X(2.1), belt + 0.05], [X(2.85), belt + 0.026], 5 * s, 8); p.shade([[X(1.45), q(0.72)], [X(1.75), q(0.72)], [X(1.8), q(0.5)], [X(1.6), q(0.3)], [X(1.5), q(0.5)]], 0.75); }
  p.shade([[PI - 0.05, q(0.75)], [PI + 0.05, q(0.75)], [PI + 0.09, q(0.35)], [PI, q(0.1)], [PI - 0.09, q(0.35)]], 0.5);
}

// ------------------------------------------------------------------ the garments
export const UPPER = {
  // the traveller's jacket: a flap closed on the slant under two clasps, a broad pale border, turned-up cuffs, tails behind
  jacket(F, C, o = {}) {
    const { M } = F, { q, U, F: f, fem } = M, tail = M.over ? 0.115 : o.tail ?? (fem ? 0.2 : 0.27), bw = 0.17;
    const Lk = [[-0.1, 0.55], [-0.05, 0.34], [0.03, 0.02], [q(0.16), -0.3], [q(0.45), -0.34], [q(0.68), -0.16], [q(0.86), 0.32], [q(0.97), 0.66], [q(1.05), 0.72]], Rk = [[-0.1, 0.8], [-0.05, 0.55], [0.03, 0.2], [q(0.16), 0.02], [q(0.6), 0.04], [q(0.8), 0.26], [q(0.97), 0.66], [q(1.05), 0.72]], L = (h) => curve(Lk, h), R = (h) => curve(Rk, h), eR = (h) => P2 - R(h);
    const hem = (x) => { const a = x < 0 ? 0 : x > P2 ? 0 : Math.min(x, P2 - x); return -0.06 - (tail - 0.06) * smoothstep(0.5, 1.55, a) + 0.03 * Math.exp(-Math.pow((a - PI) / 0.09, 2)); };
    innerShirt(F, C);
    coat(F, { c: C.c, L, R, hem, low: -tail - 0.002, paint: (p) => {
      bodyFolds(p, M); // seams: sides, yoke and the middle of the back
      for (const s of [1, -1]) { const X = (a) => (s > 0 ? a : P2 - a); p.ink([[X(H), q(0.7)], [X(H + 0.04), q(0.3)], [X(H), 0.0], [X(H), -tail]], 1.3, { taper: '' }); p.ink([[X(2.2), q(0.87)], [X(2.55), q(0.79)], [PI, q(0.74)]], 1.5, { taper: '' }); p.stitch([[X(2.2), q(0.855)], [X(2.55), q(0.775)], [PI, q(0.725)]], C.c2); p.ink([[X(0.95), q(0.78)], [X(0.92), q(0.5)], [X(0.86), q(0.12)]], 1.2, { a: 0.75 }); for (const a of [2.1, 2.6]) p.fold([X(a), -0.05], [X(a + 0.08), -tail + 0.02], 3 * s, 8, { taper: 'end' }); }
      p.ink([[PI, q(0.74)], [PI, 0.12]], 1.4, { taper: '' }); p.shade([[PI - 0.05, 0.02], [PI + 0.05, 0.02], [PI + 0.12, -tail], [PI - 0.12, -tail]], 0.9); p.ink([[PI, 0.03], [PI, -tail]], 2.2, { taper: 'start' });
      // the badge of the travellers on the back
      p.free([PI, q(0.52)], (g) => star(g, C.c2, 24, inkC(C.c)));
      p.band(PI - 0.6, PI + 0.6, 0.094, 0.122, shadeOf(C.c, 0.12), { ink: 1.3 }); for (const s of [1, -1]) p.dot([PI + s * 0.5, 0.108], 3.6, C.met);
      // borders: hem, then the two edges
      hemBand(p, hem, 0, P2, 0.02, C.c2); hemBand(p, (x) => hem(x) + 0.026, 0, P2, 0.004, C.met, { ink: 0.9 });
      edgeBand(p, L, q(1.05), -0.075, bw, C.c2, { stitch: shadeOf(C.c2, 0.25) }); edgeBand(p, eR, q(1.05), -0.075, -bw, C.c2, { stitch: shadeOf(C.c2, 0.25) }); p.ink(Array.from({ length: 20 }, (_, i) => { const h = lerp(q(1.0), -0.05, i / 19); return [L(h) + bw + 0.045, h]; }), 1.7, { c: C.met, taper: '', smooth: false });
      // a slanting breast pocket and two flaps
      p.band(1.0, 1.42, (x) => q(0.6) + (x - 1) * 0.02, (x) => q(0.635) + (x - 1) * 0.02, shadeOf(C.c, 0.1), { ink: 1.3 }); for (const x of [1.15, P2 - 1.15]) { p.fill([[x - 0.3, 0.0], [x + 0.3, 0.0], [x + 0.28, -0.03], [x, -0.038], [x - 0.28, -0.03]], shadeOf(C.c, 0.1), { ink: 1.4 }); p.dot([x, -0.024], 2.6, C.met); }
    } });
    // clasps over the flap
    for (const h of [q(0.52), q(0.28)]) { const at = hang(M), r = F.region('clasp', { x0: -0.6, x1: 0.42, y0: 0.012, y1: -0.012, w: 0.09, base: C.lea, tone: tone(C.lea), wrap: false, paint: (p) => { p.all(C.lea); p.stitch([[-0.6, 0.0085], [0.42, 0.0085]], lightOf(C.lea, 0.3), 0.8); p.stitch([[-0.6, -0.0085], [0.42, -0.0085]], lightOf(C.lea, 0.3), 0.8); p.tab([-0.34, 0], 15, 17, C.met, { ink: 1.4, in: inkC(C.met, 0.4) }); p.dot([0.32, 0], 3.4, C.met); } }); F.piece({ ...at, S: (a, y, d) => at.S(a, h + y, d) }, { r, x0: -0.6, x1: 0.42, y0: 0.01, y1: -0.01, nu: 10, nv: 1, off: 0.0175, th: 0.005, c: C.lea, m: 'leather', ot: 0.5, weigh: M.trunk.weigh }); }
    // lapels
    for (const [k, e, s] of [['lapL', L, 1], ['lapR', R, -1]]) { const y1 = q(k === 'lapL' ? 0.7 : 0.78), w = (h) => 0.36 * Math.pow(Math.sin(PI * Math.min(0.88, Math.max(0, (h - y1) / (q(1.02) - y1) * 0.92))), 0.8) + 0.004, y0 = q(0.985), hv = (v) => lerp(y0, y1, v), r = F.region('lapel', { x0: 0, x1: 0.6, y0, y1: q(0.7), w: M.trunk.W * 0.6 / P2, base: C.c2, tone: tone(C.c2), wrap: false, paint: (p) => { p.all(C.c2); p.ink([[0.3, q(0.94)], [0.42, q(0.915)], [0.6, q(0.93)]], 1.5); } }), at = { ...M.trunk, S: (x, y, d) => M.trunk.S(s * (e(y) + x), y, d) }; F.piece(at, { r, x0: -0.0, x1: (v) => w(hv(v)), y0, y1, nu: 6, nv: 18, off: 0.0195, th: 0.005, c: C.c2, ot: 0.6 }); }
    collar(F, { c: C.c, trim: C.c2, open: 0.62, h: 0.036, w: 0.42, tw: 0.012 });
    const tucked = o.hands === 'gauntlets', end = U + f * (tucked ? 0.64 : 0.8), c0 = U + f * 0.42, c1 = U + f * 0.72; // (steel gauntlets close over the sleeve: no turned-up cuffs)
    sleeves(F, { c: C.c, end, off: (x, t) => 0.0075 + 0.003 * smoothstep(U * 0.7, U, t), paint: (p) => { p.ink([[-0.05, -0.02], [-0.02, U * 0.5], [0, U + f * 0.5]], 1.2, { a: 0.7 }); p.ink([[-2.2, M.ar * 0.5], [-1.2, -M.ar * 0.1], [0, -M.ar * 0.35], [1.2, -M.ar * 0.1], [2.2, M.ar * 0.5]], 1.6); if (!tucked) p.drop([[-PI, c1], [PI, c1]], 7); } });
    if (!tucked) cuffs(F, { c: C.c2, trim: C.met, y0: c0, y1: c1, off: 0.0125, flare: 0.1, top: (x) => c0 - 0.012 * Math.exp(-Math.pow(x / 0.4, 2)), paint: (p) => { for (const y of [0.25, 0.6]) p.dot([0, lerp(c0, c1, y)], 3.4, C.met); } });
    return { trunk: q(0.9), hem: -0.12, arm: tucked ? end - 0.004 : c1 - 0.01 };
  },
  // a leather jerkin over a shirt: buckled at the side, a stitched yoke, the shirt's sleeves turned up; one shoulder guard
  jerkin(F, C, o = {}) {
    const { M } = F, { q, U, F: f } = M, c = C.c, sh = C.sh || '#efe8da', low = o.long ? -0.17 : -0.095, dk = shadeOf(c, 0.16), lt = lightOf(c, 0.12), hem = (x) => { const a = Math.min(Math.abs(x), Math.abs(P2 - x)); return low + 0.03 * Math.exp(-Math.pow((a - H) / 0.16, 2)) + 0.012 * Math.cos(a * 2); };
    innerShirt(F, C, { c: sh, w: 1.0, low: q(0.6), neckH: 0.014, neckTrim: shadeOf(sh, 0.1), paint: (p) => { p.ink([[0, q(1.05)], [0, q(0.62)]], 1.8, { taper: 'start' }); for (let i = 0; i < 3; i++) { const h = q(0.93 - i * 0.07); p.ink([[-0.09, h], [0.09, h - 0.012]], 1.6, { c: C.lea, taper: '' }); p.ink([[0.09, h], [-0.09, h - 0.012]], 1.6, { c: C.lea, taper: '' }); } } });
    const V = (h) => 0.03 + 0.62 * smoothstep(q(0.7), q(1.0), h), nL = (h) => V(h) - (h < q(0.72) ? 0.03 : 0), at = hang(M, { flare: 0.3, folds: 3, wave: 0.003 });
    coat(F, { c, L: nL, R: nL, hem, low: low - 0.03, tail: false, hang: { flare: 0.3, folds: 3, wave: 0.003 }, off: 0.014, m: 'leather', paint: (p) => {
      bodyFolds(p, M, { belt: 0.09 }); p.fill([[-0.2, q(1.1)], [P2 + 0.2, q(1.1)], ...Array.from({ length: 41 }, (_, i) => { const x = P2 + 0.2 - (P2 + 0.4) * i / 40, a = Math.min(Math.abs(x), Math.abs(P2 - x)); return [x, q(0.72) + 0.02 * Math.cos(a * 2) + (a > 2.6 ? -0.02 : 0)]; })], dk, { smooth: false });
      const y = Array.from({ length: 41 }, (_, i) => { const x = -0.2 + (P2 + 0.4) * i / 40, a = Math.min(Math.abs(x), Math.abs(P2 - x)); return [x, q(0.72) + 0.02 * Math.cos(a * 2) + (a > 2.6 ? -0.02 : 0)]; }); p.ink(y, 1.9, { taper: '', smooth: false }); p.stitch(y.map(([a, b]) => [a, b + 0.007]), lt); p.stitch(y.map(([a, b]) => [a, b - 0.007]), lt);
      edgeBand(p, V, q(1.05), q(0.3), 0.1, lt, { stitch: lightOf(c, 0.4) }); edgeBand(p, (h) => P2 - V(h), q(1.05), q(0.3), -0.1, lt, { stitch: lightOf(c, 0.4) }); hemBand(p, hem, 0, P2, 0.014, lt); p.ink([[0.02, q(0.72)], [0.02, -0.12]], 2.2, { taper: '' }); p.ink([[P2 - 0.02, q(0.72)], [P2 - 0.02, -0.12]], 2.2, { taper: '' });
      for (const s of [1, -1]) { const X = (a) => (s > 0 ? a : P2 - a); p.ink([[X(0.62), q(0.71)], [X(0.7), q(0.4)], [X(0.62), 0.02], [X(0.68), -0.13]], 1.6, { taper: '' }); p.stitch([[X(0.66), q(0.7)], [X(0.74), q(0.4)], [X(0.66), 0.02], [X(0.72), -0.13]], lightOf(c, 0.36)); p.ink([[X(H), q(0.8)], [X(H), -0.13]], 1.8, { taper: '' }); for (let i = 0; i < 5; i++) { const h = q(0.62 - i * 0.13); p.tab([X(H), h], 20, 7, C.lea, { ink: 1.2 }); p.tab([X(H - 0.03), h], 6, 9, C.met, { ink: 1 }); } p.ink([[X(2.4), q(0.7)], [X(2.5), q(0.3)], [X(2.4), -0.13]], 1.5, { taper: '' }); }
      p.ink([[PI, q(0.7)], [PI, -0.13]], 1.7, { taper: '' }); p.stitch([[PI + 0.05, q(0.7)], [PI + 0.05, -0.13]], lightOf(c, 0.36));
      if (o.deco === 'bark') { // コルテクス (v0.15): the bark's long cracks, a knot here and there, moss on the yoke
        for (let i = 0; i < 26; i++) { const x = 0.12 + i * (P2 - 0.24) / 25, w = 0.05 * Math.sin(i * 2.7), a = q(0.7) - 0.02 * ((i * 7) % 3), b = -0.12 + 0.03 * ((i * 5) % 4); p.ink([[x, a], [x + w, a * 0.66 + b * 0.34], [x - w * 0.8, a * 0.33 + b * 0.67], [x + w * 0.5, b]], 1.2 + (i % 3) * 0.6, { c: i % 4 ? dk : shadeOf(c, 0.32) }); if (i % 3 === 0) p.light([[x + 0.05, a - 0.02], [x + 0.09, a - 0.02], [x + 0.07, b + 0.05], [x + 0.03, b + 0.05]], 0.4, { c: lt }); }
        for (const [x, h, r] of [[0.95, 0.42, 7], [2.5, 0.2, 9], [4.4, 0.5, 8], [5.3, 0.16, 7]]) { p.dot([x, q(h)], r, shadeOf(c, 0.26)); p.dot([x, q(h)], r * 0.5, lightOf(c, 0.12)); } for (let i = 0; i < 34; i++) p.dot([-0.1 + i * (P2 + 0.2) / 33, q(0.74 + 0.05 * Math.sin(i * 3.1))], 3 + (i % 3) * 1.4, ['#86a850', '#6f9340', '#9cc062'][i % 3], { ink: 0.8 });
      } else if (o.deco === 'corset') { // ピシャーチャコルセット: ribs of old gold from the yoke to the hem, points along it
        for (const s of [1, -1]) for (const a of [0.42, 0.95, 2.05, 2.6]) { const X = (v) => (s > 0 ? v : P2 - v); p.ink([[X(a), q(0.7)], [X(a * 0.96 + 0.05), q(0.35)], [X(a), -0.11]], 3.2, { c: C.met, taper: '' }); p.ink([[X(a + 0.03), q(0.7)], [X(a * 0.96 + 0.08), q(0.35)], [X(a + 0.03), -0.11]], 1.1, { taper: '' }); p.dot([X(a), q(0.71)], 3.4, C.met); }
        for (let i = 0; i < 22; i++) { const x = 0.14 + i * (P2 - 0.28) / 21; p.fill([[x - 0.09, hem(x) + 0.016], [x, hem(x) + 0.05], [x + 0.09, hem(x) + 0.016]], C.met, { smooth: false, ink: 1.1 }); }
      }
    } });
    for (const h of o.deco === 'corset' ? [q(0.6), q(0.5), q(0.4), q(0.3), q(0.2)] : [q(0.56), q(0.4), q(0.24)]) { const r = F.region('jstrap', { x0: -0.42, x1: 0.42, y0: 0.009, y1: -0.009, w: 0.075, base: C.lea, tone: tone(C.lea), wrap: false, paint: (p) => { p.all(C.lea); for (const y of [0.0065, -0.0065]) p.stitch([[-0.42, y], [0.42, y]], lightOf(C.lea, 0.32), 0.8); p.dot([-0.34, 0], 2.6, C.met); p.tab([0.12, 0], 13, 15, C.met, { ink: 1.3, in: inkC(C.met, 0.4) }); } }); F.piece({ ...at, S: (a, y, d) => at.S(a, h + y, d) }, { r, x0: -0.42, x1: 0.42, y0: 0.009, y1: -0.009, nu: 8, nv: 1, off: 0.0195, th: 0.005, c: C.lea, m: 'leather', ot: 0.5, weigh: M.trunk.weigh }); }
    const end = o.long ? U + f * 0.86 : U + f * 0.3; sleeves(F, { c: sh, end, off: (x, t) => 0.0075 + 0.004 * smoothstep(U * 0.7, U, t), paint: (p) => p.ink([[-2.2, M.ar * 0.5], [-1.2, -M.ar * 0.1], [0, -M.ar * 0.35], [1.2, -M.ar * 0.1], [2.2, M.ar * 0.5]], 1.6) });
    if (!o.long) cuffs(F, { c: shadeOf(sh, 0.05), y0: end - 0.045, y1: end, off: 0.014, flare: 0.04, key: 'rollup', paint: (p) => { p.fold([-1.4, end - 0.024], [0.4, end - 0.016], 3, 5); p.fold([1.7, end - 0.02], [3.1, end - 0.026], 3, 5); } });
    if (o.guard !== false) shoulder(F, C.guard || C.lea, C.met, { m: 'leather', only: o.both ? undefined : 'L', lames: 2 });
    return { trunk: q(0.9), hem: low, arm: end - 0.01, thick: 0.006, off: 0.017 };
  },
  // a breastplate over a padded coat: pauldrons in lames, a gorget, plates over the hips. o.tabard: a cloth panel in front and behind
  plate(F, C, o = {}) {
    const { M } = F, { q, U, F: f, fem } = M, pl = C.plate || '#b9c4d2', c = C.c, tr = C.ptrim || C.met, low = -0.13, hem = () => low, lt = lightOf(pl, 0.3), g0 = o.tier || 0;
    coat(F, { c, L: () => -0.02, R: () => -0.02, hem, low: low - 0.004, tail: false, hang: { flare: 0.3, folds: 9, wave: 0.004 }, off: 0.009, paint: (p) => { bodyFolds(p, M); for (let i = 0; i < 22; i++) p.ink([[-0.5 + i * 0.33, 0.06], [-0.5 + i * 0.33, low]], 1.3, { taper: '', a: 0.7 }); hemBand(p, hem, 0, P2, 0.014, C.c2); } });
    // the plates lie on the trunk
    const y1 = q(0.2), at = { ...M.trunk, S: (a, h, d) => { const p = M.trunk.S(a, h, d, 1), k = Math.exp(-Math.pow(p[0] / 0.05, 2)) * (Math.cos(a) > 0 ? 1 : 0); return [p[0], p[1], p[2] + 0.007 * k * smoothstep(q(0.95), q(0.6), h)]; } }, topY = (a) => { const x = Math.abs(a); return x < 1.0 ? q(0.92 - 0.07 * Math.cos(x * 1.4)) : x < 2.1 ? q(0.86 - 0.12 * Math.cos((x - 1.55) * 1.6)) : q(0.93); }, lowY = (a) => y1 - 0.024 * Math.exp(-Math.pow(a / 0.3, 2)) + 0.01 * Math.cos(a * 2);
    const r = F.region('plate', { y0: q(0.97), y1: y1 - 0.04, w: M.trunk.W, base: pl, tone: '#a5abcb', paint: (p) => {
      p.all(pl); for (const s of [1, -1]) { p.shade([[s * 1.15, q(0.75)], [s * 1.5, q(0.8)], [s * 1.75, q(0.6)], [s * 1.6, y1 - 0.03], [s * 1.05, y1 - 0.03], [s * 1.2, q(0.45)]], 0.9, { c: '#a3a9cc' }); p.light([[s * 0.32, q(0.82)], [s * 0.6, q(0.8)], [s * 0.7, q(0.6)], [s * 0.5, q(0.42)], [s * 0.4, q(0.6)]], 0.55, { c: '#ffffff' }); p.ink([[s * 0.98, q(0.86)], [s * 0.88, q(0.68)], [s * 0.98, q(0.5)], [s * 0.72, q(0.3)], [s * 0.6, y1 - 0.02]], 1.8, { taper: '' }); if (fem) { p.ink([[0, q(0.4)], [s * 0.4, q(0.42)], [s * 0.95, q(0.5)]], 1.8); } else p.ink([[s * 0.1, q(0.6)], [s * 0.5, q(0.545)], [s * 0.9, q(0.62)]], 2); if (!fem) p.shade([[s * 0.1, q(0.6)], [s * 0.5, q(0.545)], [s * 0.9, q(0.62)], [s * 0.5, q(0.505)]], 0.75, { c: '#a3a9cc' }); p.ink([[s * H, q(0.8)], [s * H, y1 - 0.03]], 2.2, { taper: '' }); for (const h of [0.6, 0.45, 0.3]) p.tab([s * (H - 0.02), q(h)], 26, 8, C.lea, { ink: 1.3 }); p.ink([[s * (PI - 0.6), q(0.85)], [s * (PI - 0.5), q(0.55)], [s * (PI - 0.7), y1]], 1.7, { taper: '' }); p.light([[s * 2.7, q(0.8)], [s * 2.9, q(0.8)], [s * 2.95, q(0.4)], [s * 2.8, q(0.4)]], 0.4, { c: '#ffffff' }); }
      p.ink([[0, q(0.9)], [0, y1 - 0.03]], 1.9, { taper: '' }); p.ink([[PI, q(0.95)], [PI, y1 - 0.03]], 1.8, { taper: '' }); p.ink([[-PI, q(0.95)], [-PI, y1 - 0.03]], 1.8, { taper: '' });
      const T1 = [], L1 = []; for (let i = 0; i <= 80; i++) { const a = -PI + P2 * i / 80; T1.push([a, topY(a)]); L1.push([a, lowY(a)]); } const strip = (A, d, col) => p.fill([...A.map(([a, h]) => [a, h + (d > 0 ? -0.01 : 0.01)]), ...A.map(([a, h]) => [a, h + d]).reverse()], col, { smooth: false }); strip(T1, -0.013, tr); strip(L1, 0.012, tr); p.ink(T1.map(([a, h]) => [a, h - 0.013]), 1.6, { taper: '', smooth: false, c: inkC(tr) }); p.ink(L1.map(([a, h]) => [a, h + 0.012]), 1.6, { taper: '', smooth: false, c: inkC(tr) }); for (let i = 0; i < 26; i++) { const a = -PI + 0.12 + i * P2 / 26; p.dot([a, lowY(a) + 0.019], 1.9, lt); }
      if (o.deco === 'lamellar') { const h0 = q(0.82), h1 = y1 - 0.02, n = 7, dh = (h0 - h1) / n; for (let k = n - 1; k >= 0; k--) for (let i = 0; i < 30; i++) { const w = P2 / 30, x = -PI + (i + (k % 2) * 0.5) * w, a = h1 + (n - k) * dh + 0.004, b = a - dh * 1.25; p.fill([[x + w * 0.06, a], [x + w * 0.94, a], [x + w * 0.94, b + 0.006], [x + w * 0.5, b], [x + w * 0.06, b + 0.006]], (i + k) % 5 ? pl : lightOf(pl, 0.12), { smooth: false, ink: 1.2 }); p.dot([x + w * 0.5, a - 0.007], 1.5, '#a8332c', { ink: 0, shine: 0 }); } for (const s of [1, -1]) p.shade([[s * 1.2, h0], [s * 1.75, h0], [s * 1.7, h1], [s * 1.15, h1]], 0.7, { c: '#a3a9cc' }); } // 張角の筒袖鎧 (v0.15): small plates laced in rows with red cord
      if (g0 >= 2 || o.mark) p.free([0, q(0.76)], (g) => star(g, tr, 17, inkC(pl))); if (g0 >= 3) for (const s of [1, -1]) { p.ink([[s * 0.2, q(0.68)], [s * 0.45, q(0.74)], [s * 0.7, q(0.68)], [s * 0.58, q(0.62)], [s * 0.46, q(0.67)]], 2.2, { c: tr }); p.ink([[s * 0.16, q(0.4)], [s * 0.36, q(0.33)], [s * 0.55, q(0.4)]], 2, { c: tr }); }
    } });
    F.piece(at, { r, closed: true, x0: -PI, x1: PI, y0: (u) => topY(-PI + P2 * u), y1: (u) => lowY(-PI + P2 * u), nu: 46, nv: 18, off: 0.0205, th: 0.007, inner: 0.5, c: pl, m: 'metal', ot: 0.95 });
    // plates over the hips, hanging from the breastplate
    const hg = hang(M, { flare: 0.42, wave: 0, from: 0.035 }); if (!o.robeUnder) for (const s of [1, -1]) for (const [k, a0, a1, h0, h1, of] of [[1, 0.42, 1.55, 0.02, -0.1, 0.021], [0, 0.34, 1.62, 0.062, -0.02, 0.026]]) { const rr = F.region('tasset' + k, { x0: a0, x1: a1, y0: h0, y1: h1, w: 0.17, base: pl, tone: '#a5abcb', wrap: false, paint: (p) => { p.all(pl); p.light([[a0 + 0.35, h0], [a0 + 0.6, h0], [a0 + 0.55, h1], [a0 + 0.3, h1]], 0.5, { c: '#ffffff' }); p.shade([[a1 - 0.35, h0], [a1, h0], [a1, h1], [a1 - 0.3, h1]], 0.7, { c: '#a3a9cc' }); p.band(a0, a1, h1, h1 + 0.011, tr, { n: 2 }); for (const x of [a0 + 0.06, a1 - 0.06]) p.dot([x, h1 + 0.024], 2.2, lt); for (const x of [a0, a1]) p.ink([[x, h0], [x, h1]], 2.4, { taper: '' }); } }); const ay = (y) => y; F.piece({ ...hg, S: (x, y, d) => hg.S(s * x, ay(y), d) }, { r: rr, x0: a0, x1: a1, y0: h0, y1: (u) => h1 + 0.02 * Math.pow(Math.abs(u * 2 - 1), 3), nu: 12, nv: 5, off: of, th: 0.007, back: true, c: pl, m: 'metal', ot: 0.7, weigh: (x, y) => ['hips', s > 0 ? 'thighL' : 'thighR', smoothstep(0.03, -0.09, y) * 0.75] }); }
    if (o.tabard) panelCloth(F, o.tabard, tr, { h0: 0.052, h1: o.tabLen || -0.34, w: 0.5, wide: 0.9, off: 0.034, mark: true });
    collar(F, { c: pl, trim: tr, open: 0, h: 0.03, w: 0.32, tw: 0.008, m: 'metal', key: 'gorget', low: 0.88, r0: 2.75, r1: 1.78, dip: 0 }); highNeck(F, C.in || '#39405f', 0.05);
    const end = U + f * 0.9; sleeves(F, { c, end, off: (x, t) => 0.0065 + 0.002 * smoothstep(U * 0.7, U, t), fold: { k: 0.9 }, paint: (p) => p.band(-PI, PI, end, end - 0.014, C.c2) }); shoulder(F, pl, tr, { lames: o.big ? 4 : 3, m: 'metal', gem: g0 >= 3 ? C.gem : undefined, spikes: o.spikes }); elbows(F, pl, tr);
    return { trunk: q(0.98), hem: low, arm: end - 0.008, thick: 0.02, off: 0.024, up: fem };
  },
  // a plain shirt or tunic, belted: townsfolk. o.short: sleeves turned up, o.lace: laced at the neck, o.vest: a waistcoat over it
  tunic(F, C, o = {}) {
    const { M } = F, { q, U, F: f } = M, c = C.c, v = o.vest, tuck = !!M.over, low = tuck ? 0.03 : o.low ?? (v ? -0.05 : -0.13), hem = (x) => low + 0.01 * Math.cos(2 * x), end = o.short ? U + f * 0.16 : U + f * 0.9, hg = { flare: 0.36, folds: 8, wave: 0.006 };
    coat(F, { c: v ? C.sh || '#f3eee2' : c, L: () => -0.03, R: () => -0.03, hem, low: low - 0.012, tail: false, hang: hg, off: tuck ? 0.0065 : 0.0085, key: 'tunic', paint: (p) => {
      bodyFolds(p, M); const nk = 0.02; for (const X of [0, P2]) { p.ink([[X, q(1.02)], [X, o.lace ? q(0.7) : low]], 1.7, { taper: o.lace ? 'start' : '' }); if (o.lace) for (let i = 0; i < 3; i++) { const h = q(0.92 - i * 0.08); p.ink([[X - 0.1, h], [X + 0.1, h - 0.014]], 1.8, { c: C.lea, taper: '' }); p.ink([[X + 0.1, h], [X - 0.1, h - 0.014]], 1.8, { c: C.lea, taper: '' }); } else for (let i = 0; i < 5; i++) p.dot([X + nk, q(0.86 - i * 0.18)], 3, C.met); }
      for (const s of [1, -1]) { const X = (a) => (s > 0 ? a : P2 - a); p.ink([[X(H), q(0.75)], [X(H), low]], 1.3, { taper: '' }); for (const a of [0.7, 1.2, 2.1, 2.7]) p.fold([X(a), 0.04], [X(a + 0.05), low + 0.01], 3 * s, 7, { taper: 'end' }); } if (!v) hemBand(p, hem, 0, P2, 0.02, C.c2);
    } });
    if (v) { const V = (h) => 0.06 + 0.6 * smoothstep(q(0.42), q(0.98), h), vh = (x) => { const a = Math.min(Math.abs(x), Math.abs(P2 - x)); return -0.015 - 0.04 * Math.exp(-Math.pow((a - 0.28) / 0.22, 2)); }; coat(F, { c, key: 'vest', L: (h) => V(h) - 0.08 * smoothstep(q(0.5), q(0.4), h), R: V, hem: vh, low: -0.07, tail: false, hang: { flare: 0.3, wave: 0.002 }, off: 0.016, paint: (p) => { bodyFolds(p, M, { belt: 0.1 }); const eg = shadeOf(c, 0.18); edgeBand(p, V, q(1.05), -0.06, 0.05, eg); edgeBand(p, (h) => P2 - V(h), q(1.05), -0.06, -0.05, eg); hemBand(p, vh, 0, P2, 0.01, eg); for (let i = 0; i < 4; i++) p.dot([0.17, q(0.38 - i * 0.13)], 3.6, C.met); for (const s of [1, -1]) { const x = s > 0 ? 0.95 : P2 - 0.95; p.band(x - 0.18, x + 0.18, q(0.14), q(0.165), C.c2, { n: 2 }); p.ink([[s > 0 ? 0.62 : P2 - 0.62, q(0.8)], [s > 0 ? 0.6 : P2 - 0.6, q(0.1)]], 1.3); } p.ink([[PI, q(0.95)], [PI, -0.05]], 1.5, { taper: '' }); p.band(PI - 0.45, PI + 0.45, q(0.1), q(0.15), shadeOf(c, 0.12)); } }); }
    if (o.neck !== false) foldCollar(F, v ? C.sh || '#f3eee2' : C.c2, o.stitch);
    if (o.tie) { const t = o.tie, at = { ...M.trunk }, r = F.region('tie', { x0: -0.24, x1: 0.24, y0: q(0.97), y1: q(0.55), w: 0.08, base: t, tone: tone(t), wrap: false, paint: (p) => { p.all(t); p.fold([0.0, q(0.9)], [0.05, q(0.6)], 3, 6); } }); for (const s of [1, -1]) F.piece(at, { r, x0: (vv) => s * 0.01, x1: (vv) => s * (0.05 + 0.13 * vv), y0: q(0.93), y1: (u) => q(0.68 - 0.05 * u), nu: 3, nv: 6, off: (x, y) => 0.013 + 0.012 * smoothstep(q(0.95), q(0.75), y), th: 0.004, back: true, c: t, ot: 0.5 }); F.add('hips', F.knob(at.S(0, q(0.935), 0.02), 0.011), t, { ot: 0.5, weigh: M.trunk.weigh }); }
    sleeves(F, { c: v ? C.sh || '#f3eee2' : c, end, off: (x, t) => 0.008 + (o.puff ? 0.012 * Math.exp(-Math.pow((t - M.ar * 1.5) / (M.ar * 1.3), 2)) : 0) + 0.005 * smoothstep(U * 0.8, U, t) * (o.short ? 0.3 : 1), paint: (p) => { if (!o.short) p.band(-PI, PI, end, end - 0.02, v ? C.c2 : C.c2); if (o.arm) p.band(-PI, PI, U * 0.62, U * 0.62 - 0.016, o.arm, { drop: 4 }); p.ink([[-2.2, M.ar * 0.5], [-1.2, -M.ar * 0.1], [0, -M.ar * 0.35], [1.2, -M.ar * 0.1], [2.2, M.ar * 0.5]], 1.5); } });
    if (o.short) cuffs(F, { c: v ? shadeOf(C.sh || '#f3eee2', 0.05) : shadeOf(c, 0.06), y0: end - 0.04, y1: end, off: 0.0135, flare: 0.05, key: 'rollup', paint: (p) => p.fold([-1.4, end - 0.02], [0.4, end - 0.014], 3, 5) });
    return { trunk: q(0.93), hem: low, arm: end - 0.01, off: 0.012 };
  },
  // a long robe with wide sleeves; its lower body is part of it
  robe(F, C, o = {}) {
    const { M } = F, { q, U, F: f } = M, c = C.c, low = -(M.hipY - 0.035), hem = () => low, bw = 0.12;
    const H0 = { flare: 0.18, folds: 13, wave: 0.02, from: 0.02 };
    coat(F, { c, L: () => -0.03, R: () => -0.03, hem, low, tail: false, hang: H0, off: 0.012, paint: (p) => {
      bodyFolds(p, M); for (let i = 0; i < 13; i++) { const x = 0.24 + i * P2 / 13; p.shade([[x, 0.0], [x + 0.03, low * 0.5], [x + 0.13, low], [x - 0.1, low], [x - 0.03, low * 0.4]], 0.85); p.ink([[x, 0.02], [x + 0.02, low * 0.5], [x + 0.09, low]], 2, { taper: 'start' }); }
      for (const X of [0, P2]) { p.band(X - 0.15, X + 0.15, low, q(0.98), C.c2, { n: 2 }); for (const s of [1, -1]) p.ink([[X + s * bw, low], [X + s * bw, q(0.98)]], 2, { c: C.met, taper: '', smooth: false }); for (let i = 0; i < 6; i++) p.free([X, q(0.7) - i * 0.15], (g) => star(g, C.met, 13, inkC(C.c2))); } hemBand(p, hem, 0, P2, 0.045, C.c2); hemBand(p, (x) => low + 0.055, 0, P2, 0.006, C.met);
      p.band(-0.7, P2 + 0.7, q(0.86), q(0.9), C.met, { ink: 1.2 });
    } });
    collar(F, { c: C.c2, trim: C.met, open: 0.1, h: 0.035, w: 0.3 });
    const end = U + f * 0.97; sleeves(F, { c, end, off: (x, t) => 0.01 + 0.05 * smoothstep(U * 0.7, end, t) * (0.6 + 0.4 * Math.cos(x - PI * 0.9)), open: true, fold: { k: 1.3 }, paint: (p) => { p.band(-PI, PI, end, end - 0.03, C.c2); p.band(-PI, PI, end - 0.036, end - 0.042, C.met, { ink: 1 }); } });
    return { trunk: q(0.98), hips: true, robe: true, arm: U + f * 0.6, thick: 0.01, off: 0.016, leg: true };
  },
};
// lames over the shoulder; o.only: one side
export function shoulder(F, c, tr, o = {}) {
  const { M } = F, a = M.ar, n = o.lames || 3; for (const s of o.only ? [o.only] : ['R', 'L']) { const A = M.arm[s]; for (let i = n - 1; i >= 0; i--) { const y0 = (-0.75 + i * 0.75) * a, y1 = y0 + (i ? 1.05 : 1.5) * a, w = 1.75 - i * 0.12, off = 0.021 + (n - 1 - i) * 0.0035, r = F.region('pauldron' + (i ? 1 : 0), { x0: -2, x1: 2, y0: -0.75 * a, y1: -0.75 * a + 1.5 * a, w: a * 4.6, base: c, tone: tone(c), wrap: false, paint: (p) => { p.all(c); const t = -0.75 * a, b = t + (i ? 1.05 : 1.5) * a; if (o.m === 'metal') { p.light([[-0.5, t], [0.1, t], [0.2, b], [-0.4, b]], 0.55, { c: '#ffffff' }); p.shade([[0.9, t], [2, t], [2, b], [1.1, b]], 0.7, { c: '#a3a9cc' }); } else { p.stitch([[-2, b - 0.016], [2, b - 0.016]], lightOf(c, 0.34)); p.fold([-1, t + 0.03], [0.6, t + 0.026], 4, 6); } p.band(-2, 2, b, b - 0.0095, tr, { n: 2, ink: 1.5 }); for (const x of [-1.5, -0.5, 0.5, 1.5]) p.dot([x, b - 0.017], 2.2, lightOf(c, 0.3)); if (!i && o.m === 'metal') p.ink([[-1.6, t + 0.012], [0, t + 0.004], [1.6, t + 0.012]], 1.6); } });
    F.piece({ ...A, S: (x, y, d) => A.S(x, y + (0.02 * Math.pow(Math.abs(x) / 1.7, 3)) * -1, d) }, { r, uv0: y0 + 0.75 * a, x0: -w, x1: w, y0, y1, nu: 16, nv: 5, off: (x, y) => off + 0.05 * Math.max(0, y - y0) * 0.35, th: 0.007, back: true, c, m: o.m || 'metal', ot: 0.75, weigh: (x, y) => ['chest', 'arm' + s, 0.45 + 0.45 * smoothstep(-0.2 * a, 1.6 * a, -y)] }); }
    if (o.spikes) for (const x of [-0.5, 0.35]) { const p = A.S(x, 0.1 * a, 0.028), e = A.S(x, -0.1 * a, 0.12); F.spike('chest', p, e, 0.014, o.spikes, ['chest', 'arm' + s, 0.6]); } if (o.gem) { const p = A.S(0, 0.05 * a, 0.032); F.add('arm' + s, F.knob(p, 0.012), o.gem, { glow: 0.5, m: 'crystal', outline: false }); } }
}
// a small round plate on the elbow
export function elbows(F, c, tr) {
  const { M } = F, { U } = M; for (const s of ['R', 'L']) { const A = M.arm[s], r = F.region('elbow', { x0: -PI, x1: 0, y0: U - 0.034, y1: U + 0.034, w: 0.1, base: c, tone: '#a5abcb', wrap: false, paint: (p) => { p.all(c); p.light([[-1.7, U - 0.03], [-1.2, U - 0.03], [-1.3, U + 0.03], [-1.8, U + 0.03]], 0.5, { c: '#ffffff' }); p.band(-PI, 0, U + 0.034, U + 0.026, tr, { n: 2 }); p.band(-PI, 0, U - 0.026, U - 0.034, tr, { n: 2 }); p.dot([-H, U], 3.4, tr); } }); F.piece(A, { r, x0: -PI + 0.25, x1: -0.25, y0: (u) => U - 0.032 * Math.sin(PI * (0.15 + 0.7 * u)), y1: (u) => U + 0.032 * Math.sin(PI * (0.15 + 0.7 * u)), nu: 10, nv: 6, off: (x, y) => 0.012 + 0.008 * Math.cos((y - U) / 0.034 * H * 0.9), th: 0.006, back: true, c, m: 'metal', ot: 0.7 }); }
}
// a cloth panel hanging in front and behind (tabards, aprons); o: { h0, h1, w: half width (radians at the waist), back }
export function panelCloth(F, c, tr, o) {
  const { M } = F, hg = hang(M, { flare: 0.3, wave: 0, from: 0.02 }), w = o.w, off = o.off ?? 0.024; for (const b of o.back === false ? [0] : [0, 1]) { const r = F.region('panel' + (o.key || ''), { x0: -w, x1: w, y0: o.h0, y1: o.h1, w: 0.2, base: c, tone: tone(c), wrap: false, paint: (p) => { p.all(c); for (const [x, y] of [[-0.6, 0.04], [0.05, 0.0], [0.62, 0.03]]) { p.shade([[x * w, y], [x * w + 0.03, o.h1 * 0.6], [x * w + 0.09, o.h1], [x * w - 0.07, o.h1]], 0.85); p.ink([[x * w, y], [x * w + 0.02, o.h1 * 0.6], [x * w + 0.05, o.h1]], 1.7, { taper: 'start' }); } if (tr) { p.band(-w, w, o.h1, o.h1 + 0.02, tr, { n: 2 }); for (const s of [-1, 1]) p.band(s < 0 ? -w : w - 0.06, s < 0 ? -w + 0.06 : w, o.h1, o.h0, tr, { n: 2 }); } if (o.mark) p.free([0, lerp(o.h0, o.h1, 0.62)], (g) => star(g, tr || C0, 30, inkC(c))); if (o.paint) o.paint(p); } });
    const wd = 0.105 * (o.wide || 1), S = (x, y, d) => { const p = hg.S(x / w * 0.4 + (b ? PI : 0), y, d), k = y < 0.06 ? 1 + 0.25 * (0.06 - y) : 1; return [(b ? -1 : 1) * x / w * wd * k, y, p[2] + 0.004 * Math.cos(x / w * 7) * Math.min(1, Math.max(0, -y * 8)) * (b ? -1 : 1)]; };
    F.piece({ ...hg, S }, { r, x0: -w, x1: w, y0: o.h0, y1: o.h1, nu: 8, nv: 14, off, th: 0.005, back: true, c, ot: 0.8, weigh: (x, y) => (y > 0.0 ? M.trunk.weigh(x, y) : o.weigh ? o.weigh(x, y) : b ? ['hips', 'tail', smoothstep(0, -0.25, y) * 0.9] : ['hips', x > 0 ? 'thighL' : 'thighR', smoothstep(0.0, -0.14, y) * (0.3 + 0.35 * Math.min(1, Math.abs(x) / 0.07))]) }); }
}
const C0 = '#d6b25a';
