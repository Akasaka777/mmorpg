// Lower bodies: trousers and skirts. Returned: { leg: how far down the legs are covered (metres below the hip joint) }.
import { shadeOf, lightOf, smoothstep } from '../../core/util.js';
import { curve } from '../shapes.js';
import { inkC } from './atlas.js';
import { rows, hipBend, lerp } from './body.js';
import { tone } from './upper.js';
const PI = Math.PI, H = PI / 2;

// trousers' folds: fans from the crotch, over and under the knee, behind it
export function legFolds(p, M, o = {}) {
  const { L1, L2 } = M, k = o.k || 1; p.fold([-1.3, 0.035], [-0.1, 0.015], -5, 9 * k); p.fold([-1.4, 0.06], [-0.2, 0.075], -4, 8 * k); p.fold([-1.75, 0.05], [-2.9, 0.02], 6, 8 * k); p.fold([-1.8, 0.08], [-2.7, 0.1], 4, 7 * k);
  p.fold([-0.95, L1 - 0.05], [0.5, L1 - 0.028], 6, 8 * k); p.fold([0.9, L1 - 0.018], [-0.35, L1 + 0.004], -5, 7 * k); p.fold([-0.95, L1 + 0.05], [0.4, L1 + 0.036], 5, 8 * k); for (const y of [-0.02, 0.004, 0.03]) p.fold([PI - 0.7, L1 + y * 1.4], [PI + 0.6, L1 + y], y > 0 ? 4 : -4, 6 * k); p.fold([-PI + 0.6, L1 + 0.004], [-PI - 0.5, L1 - 0.004], 4, 6 * k);
  if (o.end > L1 + L2 * 0.6) { const e = o.end; p.fold([-1.2, e - 0.05], [0.4, e - 0.035], 5, 7 * k); p.fold([1.4, e - 0.03], [-0.2, e - 0.016], -5, 6 * k); p.fold([2.2, e - 0.055], [3.6, e - 0.04], 5, 6 * k); }
}
// the seat of trousers (hips' frame); top: the waistband
export function seat(F, o) {
  const { M } = F, at = M.trunk, y0 = o.top ?? 0.078, r = F.region(o.key || 'seat', { y0, y1: -0.122, w: at.W, base: o.c, tone: tone(o.c), paint: (p) => { p.all(o.c); for (const s of [1, -1]) { p.fold([s * 0.12, -0.05], [s * 0.85, -0.02], -6 * s, 9); p.fold([s * 0.1, -0.075], [s * 0.7, -0.07], -4 * s, 8); p.fold([s * 0.25, 0.03], [s * 0.7, 0.015], 4 * s, 6); p.ink([[s * 1.0, 0.045], [s * 1.25, 0.005], [s * 1.5, -0.012]], 1.6); p.ink([[s * H, 0.05], [s * H, -0.11]], 1.3, { taper: '', a: 0.8 }); p.fold([s * 2.9, -0.06], [s * 2.2, -0.045], 5 * s, 8); p.band(s * 2.5 - 0.3, s * 2.5 + 0.3, 0.014, 0.02, inkC(o.c, 0.5), { ink: 0 }); } p.ink([[PI, 0.05], [PI, -0.11]], 1.6, { taper: '' }); p.ink([[-PI, 0.05], [-PI, -0.11]], 1.6, { taper: '' }); p.ink([[0.07, 0.045], [0.08, -0.02], [0.0, -0.06], [0, -0.11]], 1.5); p.ink([[0, 0.05], [0, -0.05]], 1.2, { taper: '' }); p.band(-PI, PI, 0.05, y0 + 0.004, o.band || shadeOf(o.c, 0.1), { ink: 1.4 }); if (o.paint) o.paint(p); } });
  F.piece(at, { r, closed: true, x0: -PI, x1: PI, y0, y1: -0.12, nu: 34, nv: 14, off: o.off ?? ((x, y) => 0.0032 + 0.0025 * smoothstep(0.02, 0.06, y)), edges: 't', c: o.c, m: o.m, ot: 0.8, otf: (x, y) => smoothstep(-0.085, -0.03, y) });
}
export function legs(F, o) {
  const { M } = F, y0 = o.y0 ?? -0.055, end = o.end; for (const s of ['R', 'L']) { const G = M.leg[s], r = F.region(o.key || 'pants', { y0, y1: end, w: G.W * (o.wide || 1), base: o.c, tone: tone(o.c), paint: (p) => { p.all(o.c); if (o.under) o.under(p); if (o.folds !== false) legFolds(p, M, { end, ...(o.fold || {}) }); if (o.seam !== false) p.ink([[H, -0.05], [H, end]], 1.4, { taper: '', a: 0.85, smooth: false }); if (o.paint) o.paint(p); } });
    F.piece(G, { r, closed: true, x0: -PI, x1: PI, y0, y1: end, nu: 24, ys: rows(y0, end, o.nv || 26, o.steps), off: o.off, th: 0.005, edges: o.open ? 'b' : '', c: o.c, m: o.m, ot: 0.85, otf: (x, y) => smoothstep(0.0, 0.07, -y) }); }
}

export const LOWER = {
  // breeches: easy over the thigh, gathered under the knee
  trousers(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, c = o.c || C.leg, end = L1 + L2 * (o.long ? 0.95 : 0.55), k = o.loose ?? 1, off = (x, t) => 0.0055 + k * (curve([[0, 0], [L1 * 0.4, 0.004], [L1 * 0.85, 0.008], [L1 + 0.02, 0.009], [L1 + L2 * 0.16, 0.006], [L1 + L2 * 0.24, 0.0], [end, -0.001]], t));
    seat(F, { c }); legs(F, { c, end, off, open: o.long, paint: (p) => { if (o.stripe || C.stripe) { const sc = o.stripe || C.stripe; p.band(H - 0.13, H + 0.13, L1 + L2 * 0.2, -0.05, sc, { n: 2, ink: 1.4 }); } p.fill([[0.95, 0.14], [2.2, 0.14], [2.2, 0.25], [1.57, 0.262], [0.95, 0.25]], o.patch || shadeOf(c, 0.07), { smooth: false, ink: 1.5 }); p.fill([[0.9, 0.13], [2.25, 0.13], [2.25, 0.158], [1.57, 0.17], [0.9, 0.158]], shadeOf(c, 0.14), { smooth: false, ink: 1.4 }); p.dot([1.57, 0.158], 3, C.met); const y = L1 + L2 * 0.2; p.band(-PI, PI, y + 0.016, y, C.lea, { ink: 1.5, drop: 5 }); p.tab([1.2, y + 0.008], 15, 18, C.met, { ink: 1.2 }); } });
    return { leg: end };
  },
  // leather breeches: a leather face on the thigh and seat, padded knees, a strap and a side pouch
  breeches(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, c = C.leg, l = C.legl || C.lea, end = L1 + L2 * 0.6, off = (x, t) => 0.0055 + curve([[0, 0], [L1 * 0.4, 0.003], [L1 * 0.85, 0.006], [L1 + 0.02, 0.007], [L1 + L2 * 0.16, 0.004], [L1 + L2 * 0.24, 0.0], [end, -0.001]], t), lt = lightOf(l, 0.32);
    seat(F, { c, band: shadeOf(l, 0.05), paint: (p) => { for (const s of [1, -1]) { p.fill([[s * 1.05, 0.05], [s * 2.1, 0.05], [s * 2.0, -0.05], [s * 1.75, -0.13], [s * 1.2, -0.13], [s * 0.95, -0.03]], l, { ink: 1.7 }); p.stitch([[s * 1.12, 0.046], [s * 1.04, -0.03], [s * 1.28, -0.12]], lt); } } });
    legs(F, { c, end, off, key: 'breeches', paint: (p) => { p.fill([[0.55, -0.07], [2.3, -0.07], [2.15, L1 * 0.55], [1.7, L1 * 0.74], [1.1, L1 * 0.74], [0.75, L1 * 0.5]], l, { ink: 1.8 }); p.stitch([[0.68, -0.06], [0.86, L1 * 0.48], [1.16, L1 * 0.7], [1.66, L1 * 0.7], [2.04, L1 * 0.52], [2.16, -0.06]], lt); p.fold([2.0, 0.08], [0.9, 0.1], 4, 7); p.fold([1.9, 0.2], [0.95, 0.19], 5, 7); p.band(-PI, PI, L1 * 0.46, L1 * 0.46 - 0.017, C.lea, { drop: 6 }); p.tab([0.5, L1 * 0.46 - 0.0085], 14, 19, C.met, { ink: 1.2 }); const y = L1 + L2 * 0.24; p.band(-PI, PI, y + 0.014, y, C.lea, { drop: 4 }); } });
    if (o.pads !== false) knees(F, l, C.met, { m: 'leather' });
    return { leg: end };
  },
  // metal thighs: plates on the front of the leg over dark hose, a cop on the knee
  cuisses(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, c = C.leg, pl = C.plate || '#b9c4d2', tr = C.ptrim || C.met, end = L1 + L2 * 0.6, off = (x, t) => 0.005 + curve([[0, 0], [L1 * 0.4, 0.002], [L1, 0.004], [L1 + L2 * 0.2, 0.001], [end, 0]], t);
    seat(F, { c }); legs(F, { c, end, off, key: 'hose' });
    for (const s of ['R', 'L']) { const G = M.leg[s], a = 0.055, b = L1 - 0.028, r = F.region('cuisse', { x0: -1.5, x1: 2.2, y0: a, y1: b, w: G.W * 0.62, base: pl, tone: '#a5abcb', wrap: false, paint: (p) => { p.all(pl); p.light([[-0.1, a], [0.4, a], [0.35, b], [-0.05, b]], 0.55, { c: '#ffffff' }); p.shade([[-1.5, a], [-0.9, a], [-0.75, b], [-1.5, b]], 0.8, { c: '#a3a9cc' }); p.shade([[1.7, a], [2.2, a], [2.2, b], [1.5, b]], 0.8, { c: '#a3a9cc' }); p.ink([[0.95, a], [1.0, (a + b) / 2], [0.8, b]], 1.7, { taper: '' }); p.ink([[-0.7, a], [-0.6, b]], 1.4); p.band(-1.5, 2.2, a + 0.011, a, tr); p.band(-1.5, 2.2, b, b - 0.011, tr); for (const x of [-1.2, 1.9]) for (const y of [0.35, 0.7]) { p.dot([x, a + (b - a) * y], 2.4, lightOf(pl, 0.3)); } if ((o.tier || 0) >= 2 && !o.deco) p.ink([[0.2, a + 0.03], [0.42, a + 0.055], [0.2, a + 0.08], [0.0, a + 0.055], [0.2, a + 0.03]], 2, { c: tr, taper: '' });
      if (o.deco === 'haidate') { const n = 5, h0 = a + 0.012, d = (b - 0.012 - h0) / n; for (let k = 0; k < n; k++) { const y0 = h0 + k * d, y2 = y0 + d; p.band(-1.5, 2.2, y0, y2, k % 2 ? '#3a3040' : '#463846', { ink: 1.3 }); for (let i = 0; i < 18; i++) { const x = -1.42 + i * 0.205; p.fill([[x, y0 + d * 0.16], [x + 0.15, y0 + d * 0.16], [x + 0.15, y0 + d * 0.74], [x + 0.075, y0 + d * 0.86], [x, y0 + d * 0.74]], (i + k) % 4 ? pl : lightOf(pl, 0.16), { smooth: false, ink: 1.1 }); p.ink([[x + 0.075, y0 - d * 0.1], [x + 0.075, y0 + d * 0.3]], 2, { c: '#c23a30', taper: '' }); } } p.band(-1.5, 2.2, b, b - 0.013, tr); p.band(-1.5, 2.2, a + 0.013, a, tr); } } }); // 石川五右衛門の佩楯 (v0.18): rows of small plates sewn to a cloth
      F.piece(G, { r, x0: -1.5, x1: 2.2, y0: (u) => a + 0.03 * Math.pow(Math.abs(u * 2 - 1), 2.5), y1: (u) => b - 0.02 * Math.pow(Math.abs(u * 2 - 1), 2), nu: 16, nv: 10, off: 0.0165, th: 0.007, back: true, c: pl, m: 'metal', ot: 0.8, weigh: null, bone: 'thigh' + s }); }
    knees(F, pl, tr, { m: 'metal' }); return { leg: end };
  },
  // a pleated skirt over dark leggings, with a broad hem; the shorts below belong to it
  skirt(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, c = C.skirt || C.leg, tights = C.tights || '#403a56', len = o.len ?? (L1 * 0.62), n = o.pleats || 15, end = L1 + L2 * 0.6;
    seat(F, { c: tights }); legs(F, { c: tights, end, off: () => 0.004, key: 'tights', fold: { k: 0.55 }, seam: false });
    skirtCloth(F, C, { c, len, n, trim: C.strim || C.c, wave: 0.016, line: C.met, panel: o.panel }); return { leg: end, skirt: true, band: bandOf(F) };
  },
  // 和邇の草摺 (v0.18): seven tails of laced plates hang from the waist over easy trousers
  kusazuri(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, c = '#e9ecec', end = L1 + L2 * 0.6, pl = C.plate || '#7fb0c8', L = ['#f4f6f2', '#bfe3ea', '#5fa8c8', '#2f6a9a'], out = (d) => 0.6 * Math.min(d, 0.08) + 0.3 * Math.max(0, d - 0.08), hk = 0.035, at = M.trunk, h0 = 0.05, h1 = -0.135, n = 7, w = PI * 2 / n;
    seat(F, { c }); legs(F, { c, end, key: 'hakama', off: (x, t) => 0.0055 + curve([[0, 0], [L1 * 0.4, 0.005], [L1 * 0.85, 0.01], [L1 + 0.02, 0.011], [L1 + L2 * 0.2, 0.004], [end, 0]], t), paint: (p) => { p.band(-PI, PI, L1 + L2 * 0.24, L1 + L2 * 0.2, '#2f6a9a', { ink: 1.4, drop: 4 }); for (let i = 0; i < 12; i++) p.dot([-PI + (i + 0.5) * PI / 6, L1 * 0.72 + (i % 2) * 0.02], 3, '#7fc3d8', { ink: 0.8 }); } }); M.over = out;
    const S = (a, h, off = 0) => { const p = at.S(a, Math.max(h, hk), off), e = out(Math.max(0, hk - h)); return [p[0] + Math.sin(a) * e, h, p[2] + Math.cos(a) * e * 0.92]; }, wg = skirtWeigh(M), r = F.region('kusazuri', { x0: -w / 2, x1: w / 2, y0: h0, y1: h1, w: at.W / n * 1.5, base: '#25405c', tone: '#a5abcb', wrap: false, paint: (p) => { p.all('#25405c'); const m = 4, d = (h0 - 0.022 - h1) / m; p.band(-w / 2, w / 2, h0 - 0.022, h0, '#2f4a68', { ink: 1.2 }); for (let k = 0; k < m; k++) { const a = h0 - 0.022 - k * d, b = a - d; for (let i = 0; i < 11; i++) { const x = -w / 2 + (i + 0.5) * w / 11; p.ink([[x, a - 0.001], [x, b + 0.013]], 4, { c: L[k], taper: '', smooth: false }); } p.band(-w / 2, w / 2, b, b + 0.012, k === m - 1 ? pl : lightOf(pl, 0.1), { ink: 1.3 }); for (const x of [-0.3, 0, 0.3]) p.dot([x, b + 0.006], 1.7, '#e0705a', { ink: 0.6 }); } } });
    for (let i = 0; i < n; i++) { const a = (i + 0.5) * w + (i ? 0 : 0) - PI + w / 2 * 0, k = 0.9; F.piece({ ...at, S: (x, y, d) => S(x + a, y, d) }, { r, x0: (v) => -w / 2 * lerp(0.98, k, v), x1: (v) => w / 2 * lerp(0.98, k, v), y0: h0, y1: h1, nu: 8, nv: 10, off: (x, y) => 0.017 + (i % 2) * 0.004 + 0.004 * smoothstep(0, h1, y), th: 0.007, back: true, inner: 0.5, c: pl, m: 'metal', ot: 0.8, weigh: (x, y) => { const X = Math.sin(x + a) * 0.12; return wg(X, y); } }); }
    M.standsOut = (h) => S(PI / 2, h, 0.026)[0]; return { leg: end, skirt: true, band: bandOf(F) };
  },
  // a long gathered skirt to the calf
  long(F, C, o = {}) {
    const { M } = F, { L1, L2 } = M, c = C.skirt || C.leg, end = L1 + L2 * 0.6; legs(F, { c: C.tights || '#4a3a50', end, off: () => 0.004, key: 'tights', folds: false, seam: false }); seat(F, { c: C.tights || '#4a3a50' });
    skirtCloth(F, C, { c, len: o.len ?? (L1 + L2 * 0.42), n: 13, trim: C.strim || C.c2, wave: 0.014, long: true }); return { leg: end, skirt: true, band: bandOf(F) };
  },
};
// how far the waistband of a skirt stands out (it is not there under a coat)
const coated = (F) => { const u = F.sp.parts.upper; return !!u && u.k !== 'tunic'; }, bandOf = (F) => (coated(F) ? 0 : 0.0195);
// (M.over: how far the skirt stands out, for coats that fall over it)
export const skirtWeigh = (M) => (x, y) => ['hips', x > 0 ? 'thighL' : 'thighR', hipBend(-y - M.HJ) * smoothstep(0.0, 0.06, Math.abs(x)) * 0.86];
function skirtCloth(F, C, o) {
  const covered = coated(F); // (under a coat its waist lies close, and has no band of its own)
  const { M } = F, top = 0.072, len = o.len, n = o.n, at = M.trunk, out = (d) => (o.long ? 0.42 * Math.min(d, 0.1) + 0.2 * Math.max(0, d - 0.1) : 0.62 * Math.min(d, 0.09) + 0.3 * Math.max(0, d - 0.09)), phase = (a) => Math.cos(a * n), hk = 0.03; M.over = out;
  const S = (a, h, off = 0) => { const p = at.S(a, Math.max(h, hk), off), d = Math.max(0, hk - h), w = o.wave * Math.min(1, d / 0.1) * phase(a), s = Math.sin(a), k = Math.cos(a), e = out(d) + w; return [p[0] + s * e, h, p[2] + k * e * 0.92]; }, h1 = top - len, r = F.region('skirt', { y0: top, y1: h1, w: 0.62, base: o.c, tone: tone(o.c), paint: (p) => {
    p.all(o.c); const m = n; for (let i = 0; i < m; i++) { const x = -PI + (i + 0.5) * PI * 2 / m, g = PI * 2 / m; if (o.long) { p.shade([[x, top - 0.02], [x + 0.03, h1 * 0.5], [x + g * 0.22, h1], [x - g * 0.2, h1], [x - 0.03, h1 * 0.4]], 0.85); p.ink([[x, top - 0.015], [x + 0.02, h1 * 0.5], [x + g * 0.12, h1 + 0.01]], 1.9, { taper: 'start' }); } else { p.shade([[x, top - 0.03], [x + g * 0.42, h1], [x, h1]], 0.9, { smooth: false }); p.ink([[x, top - 0.03], [x, h1]], 1.9, { taper: 'start', smooth: false }); } }
    p.band(-PI, PI, h1 + 0.024, h1 + 0.002, o.trim, { ink: 1.5 }); if (o.line) p.band(-PI, PI, h1 + 0.034, h1 + 0.03, o.line, { ink: 0.9 }); p.fade(top, top - 0.03, 0.6); } });
  F.piece({ ...at, S }, { r, closed: true, x0: -PI, x1: PI, y0: top, y1: h1, nu: n * 6, xs: undefined, nv: o.long ? 14 : 9, off: covered ? (x, y) => 0.012 - 0.0085 * smoothstep(-0.05, 0.03, y) : 0.012, th: covered ? 0.004 : 0.006, back: true, inner: 0.55, c: o.c, ot: 0.85, weigh: skirtWeigh(M) });
  M.standsOut = (h) => S(PI / 2, h, 0.018)[0]; // (how far it stands out at the side: the hanging arms keep clear of it)
  if (covered) return; const wc = shadeOf(o.c, 0.12), wb = F.region('waistband', { y0: 0.083, y1: 0.045, w: at.W * 0.7, base: wc, tone: tone(wc), paint: (p) => { p.all(wc); for (const y of [0.079, 0.049]) p.ink([[-PI, y], [PI, y]], 1.4, { taper: '', smooth: false }); for (const x of [-0.5, 0.5]) p.dot([x, 0.064], 3.4, C.met); } }); F.piece(at, { r: wb, closed: true, x0: -PI, x1: PI, y0: 0.083, y1: 0.045, nu: 36, nv: 1, off: 0.0195, th: 0.006, c: wc, ot: 0.6, weigh: () => ['hips', 'hips', 0] });
}
// pads or cops on the knees
export function knees(F, c, tr, o = {}) {
  const { M } = F, { L1 } = M, metal = o.m === 'metal'; for (const s of ['R', 'L']) { const G = M.leg[s], h = metal ? 0.042 : 0.047, y0 = L1 - h, y1 = L1 + h * 0.95, r = F.region('knee', { x0: -1.35, x1: 1.35, y0, y1, w: G.W * 0.46, base: c, tone: metal ? '#a5abcb' : tone(c), wrap: false, paint: (p) => { p.all(c); if (metal) p.light([[-0.3, y0], [0.2, y0], [0.15, y1], [-0.35, y1]], 0.55, { c: '#ffffff' }); p.band(-1.35, 1.35, (x) => y1, (x) => y1 - 0.011, tr); p.band(-1.35, 1.35, y0 + 0.011, y0, tr); if (!metal) { for (const k of [-0.33, 0.33]) p.ink([[-1.2, L1 + h * k], [0, L1 + h * k * 1.25], [1.2, L1 + h * k]], 1.6); p.stitch([[-1.25, y0 + 0.017], [1.25, y0 + 0.017]], lightOf(c, 0.34)); } else p.ink([[0, y0 + 0.012], [0.05, L1], [0, y1 - 0.012]], 1.6); for (const x of [-1.1, 1.1]) p.dot([x, L1], 2.6, tr); } });
    F.piece(G, { r, x0: -1.35, x1: 1.35, y0: (u) => L1 - h * (0.5 + 0.5 * Math.sin(PI * u)), y1: (u) => L1 + h * (0.45 + 0.5 * Math.sin(PI * u)), nu: 14, nv: 8, off: (x, y) => 0.012 + (metal ? 0.017 : 0.012) * Math.pow(Math.max(0, Math.cos((y - L1) / h * 1.3)), 0.8) * Math.max(0.25, Math.cos(x * 0.9)), th: 0.007, back: true, c, m: o.m || 'leather', ot: 0.75 }); }
}
