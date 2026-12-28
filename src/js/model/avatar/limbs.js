// Gloves and footwear.
import { shadeOf, lightOf, smoothstep } from '../../core/util.js';
import { curve, rbox, warp, tube, at as put } from '../shapes.js';
import { rows, lerp } from './body.js';
import { tone } from './upper.js';
import { SKIN_TONE, SKIN_LINE } from './under.js';
const PI = Math.PI, H = PI / 2;

// a hand: palm, fingers and thumb. grip: closed round a hilt; otherwise it hangs relaxed. c: the back of the hand, tip: the outer half of the fingers
export function hand(F, s, o) {
  // the player's empty hand (sp.fists, v0.13) comes twice, open and closed, on two bones of which the animator shows one
  if (!o.grip && !o.bone && F.B.byName['fist' + s]) { hand(F, s, { ...o, bone: 'open' + s }); hand(F, s, { ...o, grip: true, bone: 'fist' + s }); return; }
  const inn = s === 'R' ? 1 : -1, bone = o.bone || 'hand' + s, k = F.M.fem ? 0.93 : 1.02, add = (g, c, op = {}) => F.add(bone, g.scale(k, k, k), c, { m: o.m || 'skin', noAo: true, ot: 0.6, ...op }), c = o.c, tip = o.tip || c, tm = o.tip ? 'skin' : o.m || 'skin';
  if (o.grip) {
    const palm = rbox(0.04, 0.058, 0.062, 0.018, 2); warp(palm, (x, y, z) => [x * (y > 0 ? 1 - 0.2 * (y / 0.03) : 1), y, z * (y > 0 ? 1 - 0.24 * (y / 0.03) : 1)]); add(put(palm, -inn * 0.002, -0.033, 0.004), c);
    for (let i = 0; i < 4; i++) { const z = 0.0285 - i * 0.0158, q = i === 3 ? 0.88 : i === 1 ? 1.05 : 1; add(tube([[-inn * 0.017, -0.052, z], [-inn * 0.009, -0.0645 * q, z], [inn * 0.006, -0.065 * q, z]], () => 0.0092, 7, { n: 4 }), c, { ot: 0.45 }); add(tube([[inn * 0.004, -0.065 * q, z], [inn * 0.0165, -0.059 * q, z], [inn * 0.0225, -0.046, z], [inn * 0.0165, -0.034, z]], (t) => 0.0088 - 0.0016 * t, 7, { n: 6 }), tip, { ot: 0.45, m: tm }); }
    add(tube([[inn * 0.006, -0.016, 0.028], [inn * 0.02, -0.032, 0.035]], () => 0.0106, 7, { n: 3 }), c, { ot: 0.45 }); add(tube([[inn * 0.019, -0.031, 0.0348], [inn * 0.0265, -0.043, 0.031], [inn * 0.027, -0.052, 0.022]], (t) => 0.0102 - 0.0028 * t, 7, { n: 4 }), tip, { ot: 0.45, m: tm });
  } else {
    const palm = rbox(0.028, 0.066, 0.062, 0.0135, 2); warp(palm, (x, y, z) => [x + inn * 0.004 * Math.max(0, -y / 0.03), y, z * (y > 0 ? 1 - 0.3 * (y / 0.033) : 1)]); add(put(palm, 0, -0.034, 0.003), c);
    for (let i = 0; i < 4; i++) { const z = 0.0275 - i * 0.0158, l = [0.93, 1.05, 1, 0.8][i], e = 0.2 + i * 0.05, r = 0.0078 - (i === 3 ? 0.001 : 0), P = [[inn * 0.003, -0.06, z], [inn * (0.006 + e * 0.008), -0.06 - 0.024 * l, z * 0.98], [inn * (0.0125 + e * 0.03), -0.06 - 0.044 * l, z * 0.94], [inn * (0.02 + e * 0.05), -0.06 - 0.058 * l, z * 0.9]]; add(tube(P.slice(0, 2), () => r, 7, { n: 2 }), c, { ot: 0.4 }); add(tube([[lerp(P[0][0], P[1][0], 0.8), lerp(P[0][1], P[1][1], 0.8), P[1][2]], P[1], P[2], P[3]], (t) => r * (1 - 0.3 * t * t), 7, { n: 6 }), tip, { ot: 0.4, m: tm }); }
    add(tube([[inn * 0.003, -0.012, 0.022], [inn * 0.008, -0.034, 0.038], [inn * 0.013, -0.05, 0.0405]], (t) => 0.0102 - 0.0008 * t, 7, { n: 4 }), c, { ot: 0.4 }); add(tube([[inn * 0.012, -0.047, 0.0405], [inn * 0.016, -0.06, 0.039], [inn * 0.019, -0.071, 0.034]], (t) => 0.0092 - 0.003 * t, 7, { n: 3 }), tip, { ot: 0.4, m: tm });
  }
 
}
// what a glove covers of the forearm: from y0 down to the wrist
export function gloveCuff(F, o) {
  const { M } = F, end = M.U + M.F + 0.008; for (const s of ['R', 'L']) { const A = M.arm[s], r = F.region(o.key || 'glove', { y0: o.y0, y1: end, w: A.W * 0.9, base: o.c, tone: tone(o.c), paint: (p) => { p.all(o.c); o.paint(p, o.y0, end); } }); F.piece(A, { r, closed: true, x0: -PI, x1: PI, y0: o.top ? (u) => o.top(-PI + 2 * PI * u) : o.y0, y1: end, nu: 18, ys: rows(o.y0, end, o.nv || 8, o.steps), off: o.off ?? 0.005, th: 0.004, edges: 'tb', c: o.c, m: o.m || 'leather', ot: 0.7 }); }
}
export const HANDS = {
  bare(F, C, o) { const sk = F.sp.skin; for (const s of ['R', 'L']) hand(F, s, { c: sk, grip: o.grip[s] }); return {}; },
  // half-finger gloves with a strapped wrist
  gloves(F, C, o) {
    const { M } = F, y0 = M.U + M.F * 0.7, sk = F.sp.skin; for (const s of ['R', 'L']) hand(F, s, { c: o.c || C.glove, tip: sk, m: 'leather', grip: o.grip[s] });
    gloveCuff(F, { c: o.c || C.glove, y0, paint: (p, a, b) => { p.band(-PI, PI, a + 0.006, a - 0.002, lightOf(p.base, 0.16), { ink: 1.2 }); p.band(-PI, PI, b - 0.012, b - 0.026, C.lea, { ink: 1.3 }); p.tab([0.2, b - 0.019], 11, 15, C.met, { ink: 1.2 }); p.stitch([[-PI, a + 0.011], [PI, a + 0.011]], lightOf(p.base, 0.35)); p.ink([[0, a + 0.008], [0, b - 0.028]], 1.2, { taper: '' }); p.fold([1.7, a + 0.03], [0.6, a + 0.02], 3, 4); } });
    return { arm: y0 + 0.01 };
  },
  // thin cloth gloves with a buttoned cuff
  cloth(F, C, o) {
    const { M } = F, y0 = M.U + M.F * 0.76, c = o.c || C.c2; for (const s of ['R', 'L']) hand(F, s, { c, m: 'cloth', grip: o.grip[s] });
    gloveCuff(F, { c, m: 'cloth', key: 'cglove', y0, paint: (p, a, b) => { p.band(-PI, PI, a + 0.012, a - 0.002, C.trimc || shadeOf(c, 0.14), { ink: 1.2 }); p.dot([1.2, a + 0.03], 2.4, C.met); p.ink([[1.2, a + 0.012], [1.2, b]], 1.2); p.fold([-1.4, b - 0.02], [0.2, b - 0.012], 3, 4); } });
    return { arm: y0 + 0.01 };
  },
  // gauntlets: a flared steel cuff in two lames, a plate over the back of the hand
  gauntlets(F, C, o) {
    const { M } = F, { U, F: f } = M, pl = C.plate || '#b9c4d2', tr = C.ptrim || C.met, y0 = U + f * 0.42, gl = C.glove, end = U + f + 0.008; for (const s of ['R', 'L']) hand(F, s, { c: gl, m: 'leather', grip: o.grip[s] });
    gloveCuff(F, { c: gl, y0: U + f * 0.6, paint: () => {} });
    const top = (x) => y0 - 0.014 * Math.cos(x), r0 = (p, a, b) => { p.all(pl); p.light([[-0.5, a], [0.05, a], [0.05, b], [-0.4, b]], 0.55, { c: '#ffffff' }); p.light([[2.4, a], [2.7, a], [2.7, b], [2.5, b]], 0.35, { c: '#ffffff' }); p.shade([[0.95, a], [1.9, a], [1.8, b], [1.0, b]], 0.75, { c: '#a3a9cc' }); };
    for (const s of ['R', 'L']) { const A = M.arm[s], r = F.region('vambrace', { y0: y0 - 0.016, y1: end, w: A.W * 0.95, base: pl, tone: '#a5abcb', paint: (p) => { r0(p, y0 - 0.016, end); p.band(-PI, PI, (x) => top(x) + 0.0115, (x) => top(x) - 0.002, tr); p.band(-PI, PI, end - 0.004, end - 0.013, tr); const m = U + f * 0.76; p.ink([[-PI, m], [PI, m]], 1.9, { taper: '', smooth: false }); p.drop([[-PI, m], [PI, m]], 5); for (let i = 0; i < 6; i++) p.dot([-PI + 0.5 + i * 1.05, m - 0.009], 2.1, lightOf(pl, 0.3)); if ((o.tier || 0) >= 2) { p.ink([[-0.35, y0 + 0.03], [0, y0 + 0.062], [0.35, y0 + 0.03]], 2.2, { c: tr }); p.ink([[-0.3, y0 + 0.046], [0, y0 + 0.078], [0.3, y0 + 0.046]], 1.8, { c: tr }); } } });
      F.piece(A, { r, closed: true, x0: -PI, x1: PI, y0: (u) => top(-PI + 2 * PI * u), y1: end, nu: 24, nv: 9, off: (x, t) => 0.0125 + 0.012 * smoothstep(y0 + 0.06, y0 - 0.01, t) + 0.003 * smoothstep(end - 0.03, end, t), th: 0.006, back: true, c: pl, m: 'metal', ot: 0.85 });
      const inn = s === 'R' ? 1 : -1, k = F.M.fem ? 0.93 : 1.02, g = rbox(0.013, 0.058, 0.064, 0.006, 2); warp(g, (x, y, z) => [x - inn * 0.0, y, z * (y > 0 ? 0.82 : 1)]); F.add('hand' + s, put(g, -inn * 0.02, -0.03, 0.003).scale(k, k, k), pl, { m: 'metal', ot: 0.5, noAo: true }); for (let i = 0; i < 4; i++) F.add('hand' + s, put(rbox(0.009, 0.013, 0.0135, 0.003, 2), -inn * (o.grip[s] ? 0.0205 : 0.0125), -0.0665, 0.0275 - i * 0.0158).scale(k, k, k), tr, { m: 'metal', fine: true, noAo: true }); }
    return { arm: y0 + 0.02 };
  },
};

// the foot: x = angle round it (0 = top, PI / 2 = outside, PI = sole), y = 0 (heel) .. 1 (toe)
export function footSurface(M, sd, o = {}) {
  const k = M.sc * (M.fem ? 0.93 : 1.02) * (o.k || 1), W0 = Math.max(0.036, M.lr * 0.62) * (o.wide || 1), z0 = -0.05 * k, z1 = 0.158 * k, s = sd < 0 ? 'R' : 'L', lift = o.lift ?? 0.008;
  const g = [[-1, 0.8], [-0.5, 0.82], [0, 0.88], [0.45, 1.04], [0.8, 1.0], [1, 0.86]], ht = (o.ht || [[-1, 0.03], [-0.9, 0.052], [-0.6, 0.078], [-0.3, 0.082], [0, 0.066], [0.35, 0.048], [0.7, 0.036], [0.92, 0.026], [1, 0.014]]);
  const P = (v) => { const t = -Math.cos(PI * v), z = lerp(z0, z1, (t + 1) / 2), w = Math.sqrt(Math.max(0, 1 - t * t)) * W0 * curve(g, t), h = curve(ht, t), cx = -0.004 * smoothstep(0, 1, t); return { t, z, w, h, cx }; };
  const S = (a, v, off = 0) => { const q = P(v), c = Math.cos(a), n = Math.sin(a), yb = q.h * 0.36, x = Math.sign(n) * Math.pow(Math.abs(n), 0.8) * (q.w + off), y = c > 0 ? yb + (q.h - yb + off) * Math.pow(c, 0.85) : yb * (1 - Math.pow(-c, 0.7)) - off * -c; return [sd * (x + q.cx), y - M.FH + lift, q.z + off * q.t * (1 - Math.abs(c)) * 0.8]; };
  const ball = 0.085 * M.sc, weigh = (x, y, z) => ['foot' + s, 'toe' + s, smoothstep(ball - 0.018, ball + 0.014, z)];
  // the edge of the sole: x = -PI .. PI round the foot (0 = toe), y = height over the ground
  const sole = { bone: 'foot' + s, weigh, S: (a, y, off = 0) => { const t = Math.cos(a), w = Math.abs(Math.sin(a)) * W0 * curve(g, t), z = lerp(z0, z1, (t + 1) / 2); return [sd * (Math.sign(Math.sin(a)) * (w + off) - 0.004 * smoothstep(0, 1, t)), y - M.FH, z + t * off]; } };
  return { S, weigh, bone: 'foot' + s, W: PI * 2 * W0 * 0.95, len: 0.21 * k, sole };
}
export function shoe(F, o) {
  const { M } = F; for (const [s, sd] of [['R', -1], ['L', 1]]) {
    const at = footSurface(M, sd, o), r = F.region(o.key || 'shoe', { y0: 0, y1: 1, w: at.W, h: at.len * 1.15, base: o.c, tone: tone(o.c), paint: (p) => { p.all(o.c); o.paint(p); } });
    F.piece(at, { r, closed: true, x0: -PI, x1: PI, y0: 0, y1: 1, nu: 22, nv: 16, off: 0, edges: '', c: o.c, m: o.m || 'leather', ot: 0.8, otf: (x, y) => smoothstep(0.012, -0.02, y) });
    if (o.sole) { const q = o.sole, hy = q.h || 0.018, V = [[0, 0.7, hy], [0.12, 1, hy], [0.2, 1, hy - 0.002], [0.8, 1, 0.002], [0.88, 0.97, 0], [1, 0.001, 0]], k = [1, 2].map((i) => V.map((v) => [v[0], v[i]])), cz = 0.05 * M.sc, rs = F.region('sole', { y0: 0, y1: 1, w: 0.22, h: 0.034, base: q.c, tone: tone(q.c), paint: (p) => { p.all(q.c); p.ink([[-PI, 0.36], [PI, 0.36]], 1, { taper: '', smooth: false, a: 0.6 }); } });
      const lin = (P, t) => { for (let i = 1; i < P.length; i++) if (t <= P[i][0] + 1e-6) { const u = (t - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u; } return P[P.length - 1][1]; }, S = (a, v, d = 0) => { const p = at.sole.S(a, 0, 0.0035), f = lin(k[0], v); return [p[0] * f, lin(k[1], v) - M.FH + (v < 0.12 ? d : v > 0.88 ? -d : 0), cz + (p[2] - cz) * f]; };
      F.piece({ ...at.sole, S }, { r: rs, closed: true, x0: -PI, x1: PI, y0: 0, y1: 1, nu: 28, ys: V.map((v) => v[0]), keep: true, off: 0, edges: '', c: q.c, m: 'leather', ot: 0.7, flip: s === 'R' ? undefined : undefined }); }
  }
}
export const FEET = {
  none() { return {}; },
  bare(F) { const sk = F.sp.skin; shoe(F, { c: sk, m: 'skin', key: 'bareFoot', lift: 0.0, ht: [[-1, 0.02], [-0.9, 0.042], [-0.6, 0.07], [-0.3, 0.076], [0, 0.058], [0.35, 0.036], [0.7, 0.024], [0.92, 0.017], [1, 0.01]], paint: (p) => { const c = SKIN_LINE(sk); for (let i = 0; i < 4; i++) p.ink([[-0.75 + i * 0.48, 0.76 + 0.02 * Math.abs(i - 1)], [-0.7 + i * 0.44, 0.93]], 1.3, { c, a: 0.8 }); p.ink([[1.2, 0.3], [1.5, 0.35], [1.4, 0.42]], 1.2, { c, a: 0.6 }); p.shade([[-2, 0.1], [-1.9, 0.9], [-3.2, 0.9], [-3.2, 0.1]], 0.3, { c: SKIN_TONE }); } }); return {}; },
  // long boots: a shaft with a turned-down top, straps, a drawn toe cap
  boots(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, c = o.c || C.boot, top = L1 + L2 * (o.high ?? 0.27), end = L1 + L2 + 0.022, dk = shadeOf(c, 0.2), lt = lightOf(c, 0.14);
    shoe(F, { c, sole: { c: shadeOf(c, 0.42) }, paint: (p) => { p.fill([[-1.7, 0.72], [-0.8, 0.66], [0, 0.645], [0.8, 0.66], [1.7, 0.72], [2.6, 1.02], [-2.6, 1.02]], lt, { ink: 1.7 }); p.stitch([[-1.6, 0.695], [-0.8, 0.64], [0, 0.622], [0.8, 0.64], [1.6, 0.695]], lightOf(c, 0.4)); for (const s of [1, -1]) { p.fill([[s * 2.9, 0.0], [s * 1.0, 0.0], [s * 1.0, 0.2], [s * 1.5, 0.36], [s * 2.9, 0.3]], dk, { ink: 1.5, smooth: false }); p.ink([[s * 0.5, 0.42], [s * 0.7, 0.55], [s * 1.6, 0.6]], 1.3); } p.fold([-0.9, 0.52], [0.9, 0.52], 5, 6); p.fold([-0.8, 0.45], [0.8, 0.45], 5, 6); p.band(-PI, PI, 0.42, 0.33, C.lea, { ink: 1.5 }); p.tab([1.2, 0.375], 16, 20, C.met, { ink: 1.3 }); } });
    for (const s of ['R', 'L']) { const G = M.leg[s], r = F.region('boot', { y0: top - 0.01, y1: end, w: G.W * 0.86, base: c, tone: tone(c), paint: (p) => { p.all(c); p.ink([[0, top], [0, end]], 1.5, { taper: '' }); p.ink([[PI, top], [PI, end]], 1.6, { taper: '' }); p.ink([[-PI, top], [-PI, end]], 1.6, { taper: '' }); p.stitch([[0.12, top + 0.06], [0.1, end - 0.03]], lightOf(c, 0.38)); p.stitch([[-0.12, top + 0.06], [-0.1, end - 0.03]], lightOf(c, 0.38)); for (const [a, b, e, d] of [[-1.7, 0.4, 0.042, 5], [1.8, 0.1, 0.03, -5], [2.0, 3.7, 0.05, 5], [-0.9, 0.9, 0.018, 5]]) p.fold([a, end - e - 0.012], [b, end - e + 0.004], d, 7); for (const y of [L1 + L2 * 0.6]) { p.band(-PI, PI, y + 0.016, y, C.lea, { ink: 1.5, drop: 5 }); p.tab([1.15, y + 0.008], 15, 20, C.met, { ink: 1.3 }); p.stitch([[-PI, y + 0.004], [PI, y + 0.004]], lightOf(C.lea, 0.35), 0.8); } p.drop([[-PI, top + 0.042], [PI, top + 0.042]], 7); } });
      F.piece(G, { r, closed: true, x0: -PI, x1: PI, y0: top, y1: end, nu: 22, nv: 16, off: (x, t) => 0.006 + 0.004 * smoothstep(end - 0.05, end - 0.005, t) + 0.0015, th: 0.005, edges: '', c, m: 'leather', ot: 0.85, weigh: null, bone: 'shin' + s, S: (a, y, d) => { const p = G.S(a, y, d); return [p[0], p[1] + L1, p[2]]; } });
      const cT = (x) => top - 0.016 * Math.exp(-Math.pow(x / 0.45, 2)), cB = (x) => top + 0.04 + 0.012 * Math.exp(-Math.pow(x / 0.4, 2)), cc = o.cuff || C.c2, r2 = F.region('bootCuff', { y0: top - 0.02, y1: top + 0.055, w: G.W, base: cc, tone: tone(cc), paint: (p) => { p.all(cc); p.band(-PI, PI, (x) => cB(x) + 0.004, (x) => cB(x) - 0.006, C.met, { ink: 1.3 }); p.ink([[PI, top - 0.02], [PI, top + 0.06]], 1.5, { taper: '' }); p.ink([[-PI, top - 0.02], [-PI, top + 0.06]], 1.5, { taper: '' }); p.fold([-1.4, top + 0.028], [-0.5, top + 0.02], 3, 5); p.fold([1.7, top + 0.026], [0.8, top + 0.012], 3, 5); p.dot([H, top + 0.018], 3.2, C.met); } });
      if (o.cuffed !== false) F.piece(G, { r: r2, closed: true, x0: -PI, x1: PI, y0: (u) => cT(-PI + 2 * PI * u), y1: (u) => cB(-PI + 2 * PI * u), nu: 26, nv: 4, off: (x, t) => 0.0125 + 0.09 * Math.max(0, top + 0.02 - t), th: 0.005, back: true, c: cc, m: 'leather', ot: 0.8, weigh: null, bone: 'shin' + s, S: (a, y, d) => { const p = G.S(a, y, d); return [p[0], p[1] + L1, p[2]]; } }); }
    return { leg: top + 0.02 };
  },
  // low laced shoes with cloth wound round the shin (o.socks: plain knee socks instead)
  shoes(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, c = o.c || C.boot, top = L1 + L2 * (o.top ?? 0.3), end = L1 + L2 + 0.02, w = o.wrap || C.wrap || '#d8d0c2', dk = shadeOf(c, 0.18);
    shoe(F, { c, key: 'lowshoe', sole: { c: shadeOf(c, 0.42) }, paint: (p) => { p.fill([[-1.5, 0.76], [-0.7, 0.71], [0, 0.695], [0.7, 0.71], [1.5, 0.76], [2.6, 1.02], [-2.6, 1.02]], lightOf(c, 0.1), { ink: 1.7 }); p.fill([[-0.5, 0.3], [0.5, 0.3], [0.42, 0.7], [-0.42, 0.7]], dk, { smooth: false, ink: 1.5 }); for (let i = 0; i < 4; i++) { const y = 0.4 + i * 0.075; p.ink([[-0.55, y], [0.55, y + 0.02]], 2.2, { c: '#efe8da', taper: '' }); p.ink([[0.55, y], [-0.55, y + 0.02]], 2.2, { c: '#efe8da', taper: '' }); } for (const s of [1, -1]) { p.fill([[s * 3.0, 0], [s * 1.1, 0], [s * 1.2, 0.2], [s * 1.7, 0.32], [s * 3.0, 0.28]], dk, { ink: 1.5, smooth: false }); p.stitch([[s * 1.05, 0.02], [s * 1.12, 0.22], [s * 1.62, 0.36]], lightOf(c, 0.36)); } } });
    for (const s of ['R', 'L']) { const G = M.leg[s], r = F.region('wrap', { y0: top - 0.005, y1: end, w: G.W * 0.86, base: w, tone: tone(w), paint: (p) => { p.all(w); if (o.socks) { p.band(-PI, PI, top + 0.02, top - 0.004, o.strim || C.c, { drop: 5 }); p.fold([-1.4, end - 0.05], [0.4, end - 0.038], 4, 6); p.fold([1.6, end - 0.035], [0, end - 0.02], -4, 6); return; } const n = 6, d = (end - top) / n; for (let i = 0; i <= n; i++) { const y = top + d * i, L = []; for (let k = 0; k <= 20; k++) { const x = -PI + PI * 2 * k / 20; L.push([x, y + d * 0.42 * Math.sin(x + i * 0.9)]); } p.drop(L, 5, 0.85); p.ink(L, 1.7, { taper: '' }); } p.band(-PI, PI, top + 0.016, top, C.lea, { drop: 4 }); p.fill([[1.3, top + 0.016], [1.6, top + 0.016], [1.7, top + 0.06], [1.45, top + 0.055]], C.lea, { smooth: false, ink: 1.3 }); } });
      F.piece(G, { r, closed: true, x0: -PI, x1: PI, y0: top, y1: end, nu: 20, nv: 14, off: (x, t) => (o.socks ? 0.0062 : 0.0068) + 0.002 * smoothstep(end - 0.04, end, t), th: 0.004, edges: 't', c: w, m: 'cloth', ot: 0.8, weigh: null, bone: 'shin' + s, S: (a, y, d) => { const p = G.S(a, y, d); return [p[0], p[1] + L1, p[2]]; } }); }
    // the collar of the shoe
    for (const s of ['R', 'L']) { const G = M.leg[s], a = end - 0.035, r = F.region('ankle', { y0: a, y1: end + 0.004, w: G.W * 0.8, base: c, tone: tone(c), paint: (p) => { p.all(c); p.band(-PI, PI, a + 0.008, a, lightOf(c, 0.12)); } }); F.piece(G, { r, closed: true, x0: -PI, x1: PI, y0: (u) => a + 0.008 * Math.cos(u * 2 * PI), y1: end + 0.004, nu: 20, nv: 3, off: 0.0115, th: 0.005, back: true, c, m: 'leather', ot: 0.7, weigh: null, bone: 'shin' + s, S: (x, y, d) => { const p = G.S(x, y, d); return [p[0], p[1] + L1, p[2]]; } }); }
    return { leg: top + 0.02 };
  },
  // boots under steel: a shin plate with a ridge, a fan over the knee, lames over the foot
  greaves(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, pl = C.plate || '#b9c4d2', tr = C.ptrim || C.met, c = C.boot, top = L1 + L2 * 0.2, end = L1 + L2 + 0.02;
    shoe(F, { c: pl, m: 'metal', key: 'sabaton', sole: { c: shadeOf(c, 0.4) }, k: 1.02, paint: (p) => { p.light([[-0.6, 0.3], [0.1, 0.3], [0.1, 1], [-0.6, 1]], 0.5, { c: '#ffffff' }); for (let i = 0; i < 5; i++) { const y = 0.4 + i * 0.11; p.ink([[-2.1, y + 0.05], [-1, y + 0.01], [0, y], [1, y + 0.01], [2.1, y + 0.05]], 1.9, { taper: '' }); p.drop([[-2.1, y + 0.05], [-1, y + 0.01], [0, y], [1, y + 0.01], [2.1, y + 0.05]], 4, 0.7); } p.band(-PI, PI, 0.27, 0.22, tr); } });
    for (const s of ['R', 'L']) { const G = M.leg[s], K = { weigh: null, bone: 'shin' + s, S: (a, y, d) => { const p = G.S(a, y, d); return [p[0], p[1] + L1, p[2]]; } }, r = F.region('gboot', { y0: top - 0.01, y1: end, w: G.W * 0.8, base: c, tone: tone(c), paint: (p) => { p.all(c); for (let i = 0; i < 3; i++) { const y = top + 0.05 + i * 0.075; p.band(-PI, PI, y + 0.013, y, C.lea, { drop: 4 }); p.tab([PI - 0.5, y + 0.0065], 11, 16, C.met, { ink: 1.1 }); } p.ink([[PI, top], [PI, end]], 1.5, { taper: '' }); p.ink([[-PI, top], [-PI, end]], 1.5, { taper: '' }); } });
      F.piece(G, { r, closed: true, x0: -PI, x1: PI, y0: top, y1: end, nu: 20, nv: 12, off: 0.007, th: 0.005, edges: 't', c, m: 'leather', ot: 0.8, ...K });
      const a = L1 + 0.03, b = end - 0.012, r2 = F.region('greave', { x0: -1.75, x1: 1.75, y0: a - 0.03, y1: b, w: G.W * 0.56, base: pl, tone: '#a5abcb', wrap: false, paint: (p) => { p.all(pl); p.shade([[0.0, a - 0.03], [1.75, a - 0.03], [1.75, b], [0.0, b]], 0.5, { c: '#b7bcd8', smooth: false }); p.light([[-0.75, a], [-0.25, a], [-0.2, b], [-0.6, b]], 0.55, { c: '#ffffff' }); p.ink([[0, a + 0.02], [0, b]], 2, { taper: '' }); p.band(-1.75, 1.75, a + 0.03, a + 0.02, tr); p.band(-1.75, 1.75, b, b - 0.012, tr); for (const x of [-1.5, 1.5]) for (const t of [0.35, 0.65]) p.dot([x, a + (b - a) * t], 2.3, lightOf(pl, 0.3)); if ((o.tier || 0) >= 2) for (const s1 of [1, -1]) { p.ink([[s1 * 0.12, a + 0.06], [s1 * 0.5, a + 0.1], [s1 * 0.2, a + 0.15]], 2.1, { c: tr }); } p.dot([0, a - 0.002], 4.4, tr); } });
      F.piece(G, { r: r2, x0: -1.75, x1: 1.75, y0: (u) => a + 0.03 - 0.055 * Math.pow(Math.sin(PI * u), 1.4), y1: (u) => b - 0.02 * (1 - Math.sin(PI * u)), nu: 18, nv: 14, off: (x, t) => 0.0165 + 0.008 * Math.exp(-Math.pow(x / 0.16, 2)) + 0.012 * smoothstep(a + 0.03, a - 0.03, t), th: 0.007, back: true, c: pl, m: 'metal', ot: 0.85, ...K }); }
    return { leg: top + 0.02 };
  },
};
