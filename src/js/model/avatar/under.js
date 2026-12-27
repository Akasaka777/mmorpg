// Underwear: the bare figure. The skin is drawn with a few warm lines (collar bones, chest, stomach, elbows, knees), underwear is
// drawn straight onto it. Only what the clothes leave open is built: `open` = what each garment does not cover.
import { mixHex, smoothstep } from '../../core/util.js';
import { legs } from './lower.js';
import { hipBend } from './body.js';
const PI = Math.PI, H = PI / 2;
export const SKIN_LINE = (c) => mixHex(c, '#8e4238', 0.62), SKIN_TONE = '#f3b9a6';

// open: { trunk: [top, bottom] (heights) or null, arm: from (metres down the arm) or null, leg: [from, to] or null }
export function under(F, open, o = {}) {
  const { M, sp } = F, { q, fem } = M, skin = sp.skin, ln = SKIN_LINE(skin), wear = o.color || '#e3e6ee', trimC = o.trim || '#8f98ae', wi = mixHex(wear, '#5a6078', 0.6), at = M.trunk;
  if (open.trunk) {
    const r = F.region('skinTrunk', { y0: q(1.1), y1: -0.12, w: at.W, q: o.q, base: skin, tone: SKIN_TONE, paint: (p) => {
      p.all(skin); const L = (pts, w = 1.5, a = 0.85, k = {}) => { for (const s of [1, -1]) p.ink(pts.map(([x, y]) => [x * s, y]), w, { c: ln, a, ...k }); };
      p.shade([[-0.5, q(1.02)], [0, q(0.965)], [0.5, q(1.02)], [0.7, q(1.1)], [-0.7, q(1.1)]], 0.55);
      if (!fem) {
        for (const s of [1, -1]) { p.shade([[0.05 * s, q(0.7)], [0.42 * s, q(0.645)], [0.86 * s, q(0.665)], [1.12 * s, q(0.77)], [0.8 * s, q(0.695)], [0.4 * s, q(0.68)]], 0.6); p.shade([[0.62 * s, q(0.5)], [0.8 * s, q(0.36)], [0.74 * s, q(0.16)], [0.9 * s, q(0.3)], [0.95 * s, q(0.46)]], 0.4); for (const y of [0.52, 0.38, 0.24]) p.shade([[0.05 * s, q(y)], [0.2 * s, q(y - 0.014)], [0.36 * s, q(y + 0.004)], [0.2 * s, q(y + 0.004)]], 0.45); }
        L([[0.08, q(0.955)], [0.3, q(0.93)], [0.62, q(0.945)], [0.85, q(0.965)]], 1.7); L([[0.06, q(0.7)], [0.4, q(0.648)], [0.8, q(0.665)], [1.08, q(0.75)]], 1.8); L([[0.02, q(0.8)], [0.02, q(0.7)]], 1.3, 0.6); L([[0.01, q(0.6)], [0.012, q(0.44)]], 1.2, 0.6);
        L([[0.08, q(0.52)], [0.2, q(0.507)], [0.32, q(0.52)]], 1.3, 0.7); L([[0.08, q(0.38)], [0.19, q(0.368)], [0.3, q(0.38)]], 1.3, 0.7); L([[0.5, q(0.5)], [0.57, q(0.36)], [0.5, q(0.2)]], 1.3, 0.6); L([[0.68, q(0.06)], [0.5, -0.0], [0.3, -0.035]], 1.5, 0.6);
        for (const y of [0.6, 0.55, 0.5]) L([[1.0, q(y)], [1.2, q(y + 0.025)]], 1.2, 0.55); p.ink([[-0.012, q(0.2)], [0, q(0.185)], [0.012, q(0.2)]], 1.6, { c: ln }); // the navel
      } else { L([[0.08, q(0.955)], [0.3, q(0.935)], [0.62, q(0.945)], [0.8, q(0.96)]], 1.4, 0.7); p.ink([[0, q(0.225)], [0, q(0.2)]], 1.6, { c: ln }); L([[0.62, q(0.3)], [0.66, q(0.15)]], 1.2, 0.5); }
      L([[PI - 0.05, q(0.8)], [PI - 0.02, q(0.5)], [PI - 0.03, q(0.2)]], 1.3, 0.6); L([[PI - 0.7, q(0.86)], [PI - 0.42, q(0.72)], [PI - 0.6, q(0.62)]], 1.5, 0.75); p.shade([[PI - 0.42, q(0.72)], [PI - 0.6, q(0.62)], [PI - 0.95, q(0.66)], [PI - 0.6, q(0.67)]], 0.5); p.shade([[-PI + 0.42, q(0.72)], [-PI + 0.6, q(0.62)], [-PI + 0.95, q(0.66)], [-PI + 0.6, q(0.67)]], 0.5);
      if (fem) { // a sleeveless top, straps over the shoulders
        const nk = (x) => { const a = Math.abs(x); return a < 0.75 ? q(0.83 + 0.06 * Math.pow(a / 0.75, 3)) : a < 1.0 ? q(1.12) : a < 2.3 ? q(0.72 + 0.1 * Math.abs(a - 1.65)) : a < 2.6 ? q(1.12) : q(0.86); }, up = [], N = 90; for (let i = 0; i <= N; i++) { const x = -PI + PI * 2 * i / N; up.push([x, nk(x)]); }
        p.fill([...up, [PI, 0.03], [-PI, 0.03]], wear); p.ink(up, 2, { c: wi, taper: '', smooth: false }); p.band(-PI, PI, 0.04, 0.052, trimC, { inkc: wi });
        for (const s of [1, -1]) { p.fold([s * 1.3, q(0.42)], [s * 0.6, q(0.3)], 5 * s, 6, { c: '#c3c6dc', ic: wi, ia: 0.6 }); p.fold([s * 1.1, q(0.2)], [s * 0.4, q(0.13)], 4 * s, 5, { c: '#c3c6dc', ic: wi, ia: 0.6 }); }
      }
      // shorts
      p.fill([[-PI, 0.038], [PI, 0.038], [PI, -0.13], [-PI, -0.13]], wear, { smooth: false }); p.band(-PI, PI, 0.024, 0.044, trimC, { inkc: wi });
      for (const s of [1, -1]) { p.ink([[s * H, 0.02], [s * H, -0.1]], 1.3, { c: wi, a: 0.7 }); }
    } });
    for (const [a, b] of open.trunks) F.piece(at, { r, closed: true, x0: -PI, x1: PI, y0: a, y1: b, nu: 36, nv: Math.max(4, Math.round((a - b) * 60)), m: 'skin', c: skin, ot: 0.75, edges: '' });
  }
  if (o.shorts) { // plain loose shorts down to the middle of the thigh: one smooth shape round the hips that runs over into the legs
    const { hx, lr } = M, end = M.L1 * 0.52, low = -0.108, pw = (v, n) => Math.sign(v) * Math.pow(Math.abs(v), 2 / n), S = (a, h, off = 0) => { const k = smoothstep(0.01, -0.095, h), g = Math.max(0, h), n = 2 + 2 * k, s = Math.sin(a), c = Math.cos(a), mix = (p, q2) => p + (q2 - p) * k; return [pw(s, n) * (mix(at.X(g), hx + lr * 1.12) + off), h, pw(c, n) * (mix(c > 0 ? at.F(g) : at.B(g), lr * (c > 0 ? 1.08 : 1.14)) + off) - 0.004]; };
    const rs = F.region('shortsTop', { y0: 0.046, y1: low, w: at.W * 0.8, base: wear, paint: (p) => { p.all(wear); p.band(-PI, PI, 0.026, 0.046, trimC, { inkc: wi }); for (const x of [H, -H]) p.ink([[x, 0.024], [x, low]], 1.3, { c: wi, a: 0.7, taper: '' }); } });
    F.piece({ ...at, S }, { r: rs, closed: true, x0: -PI, x1: PI, y0: 0.046, y1: low, nu: 40, nv: 10, off: 0.006, th: 0.004, edges: 't', c: wear, ot: 0.75, otf: (x, y) => smoothstep(low, low + 0.03, y), weigh: (x, y) => ['hips', x > 0 ? 'thighL' : 'thighR', hipBend(-y - M.HJ) * smoothstep(0.0, 0.03, Math.abs(x))] });
    legs(F, { c: wear, key: 'shorts', y0: 0.045, end, open: true, nv: 8, folds: false, seam: false, off: (x, t) => 0.008 + 0.009 * smoothstep(0.05, end, t), paint: (p) => { p.band(-PI, PI, end, end - 0.009, trimC, { inkc: wi }); p.ink([[H, 0.03], [H, end - 0.01]], 1.3, { c: wi, a: 0.7, taper: '' }); for (const x of [1.0, 1.75]) p.fold([x, end - 0.03], [x + 0.5, end - 0.045], 3, 5, { ic: wi, ia: 0.6 }); } });
  }
  if (open.arm !== null) for (const s of ['R', 'L']) {
    const A = M.arm[s], r = F.region('skinArm', { y0: A.y0, y1: A.y1 + 0.02, w: A.W, base: skin, tone: SKIN_TONE, paint: (p) => {
      p.all(skin); const { U, F: f, ar } = M, L = (pts, w = 1.3, a = 0.7) => p.ink(pts, w, { c: ln, a }); L([[-2.7, U - 0.012], [-1.9, U - 0.004], [-1.35, U - 0.014]]); L([[-1.6, U + 0.006], [-1.75, U + 0.028]], 1.1); L([[2.3, U + 0.004], [1.75, U + 0.012], [1.2, U + 0.002]], 1.3); p.shade([[2.3, U + 0.004], [1.75, U + 0.012], [1.2, U + 0.002], [1.5, U + 0.03], [2, U + 0.034]], 0.4);
      if (!fem) { L([[0.9, ar * 1.5], [0.5, ar * 2.3], [-0.1, ar * 2.75]], 1.5); L([[-0.9, ar * 1.5], [-0.5, ar * 2.3], [-0.1, ar * 2.75]], 1.5); L([[1.4, ar * 2.6], [1.0, U * 0.7], [1.2, U * 0.9]], 1.3, 0.55); p.shade([[0.9, ar * 1.5], [0.5, ar * 2.3], [-0.1, ar * 2.75], [-0.5, ar * 2.3], [-0.3, ar * 3.3], [0.5, ar * 3]], 0.35); L([[0.7, U + 0.03], [0.5, U + f * 0.4], [0.6, U + f * 0.62]], 1.2, 0.5); }
      L([[2.4, U + f * 0.97], [1.7, U + f * 0.985], [1.1, U + f * 0.97]], 1.1, 0.5);
    } });
    F.piece(A, { r, closed: true, x0: -PI, x1: PI, y0: open.arm ?? A.y0, y1: A.y1 + 0.006, nu: 18, nv: open.arm > 0.1 ? 10 : 22, m: 'skin', c: skin, ot: 0.75, edges: '', otf: A.seam });
  }
  if (open.leg) for (const s of ['R', 'L']) {
    const G = M.leg[s], { L1, L2 } = M, r = F.region('skinLeg', { y0: -0.06, y1: G.y1 + 0.02, w: G.W, base: skin, tone: SKIN_TONE, paint: (p) => {
      p.all(skin); const L = (pts, w = 1.4, a = 0.75) => p.ink(pts, w, { c: ln, a }); // the knee, the calf, the ankle
      L([[-0.42, L1 - 0.03], [-0.5, L1], [-0.3, L1 + 0.034]]); L([[0.42, L1 - 0.03], [0.5, L1], [0.32, L1 + 0.034]]); L([[-0.2, L1 + 0.036], [0, L1 + 0.044], [0.2, L1 + 0.036]], 1.2, 0.6); p.shade([[-0.3, L1 + 0.026], [0, L1 + 0.038], [0.3, L1 + 0.026], [0.2, L1 + 0.056], [-0.2, L1 + 0.056]], 0.5); L([[PI - 0.5, L1 + 0.006], [PI, L1 + 0.0], [PI + 0.5, L1 + 0.006]], 1.3); L([[-PI + 0.5, L1 + 0.006], [-PI, L1 + 0.0]], 1.3);
      L([[PI - 0.12, L1 + L2 * 0.36], [PI - 0.3, L1 + L2 * 0.52]], 1.2, 0.5); L([[1.5, L1 + L2 * 0.93], [1.7, L1 + L2 * 0.965]], 1.3, 0.6); L([[0.9, L1 * 0.35], [0.75, L1 * 0.62], [0.5, L1 * 0.82]], 1.2, 0.4);
      const hem = fem ? 0.1 : 0.125; p.fill([[-PI, -0.07], [PI, -0.07], [PI, hem], [-PI, hem]], wear, { smooth: false }); p.band(-PI, PI, hem - 0.007, hem, trimC, { inkc: wi, drop: 5 }); p.ink([[H, -0.05], [H, hem - 0.008]], 1.3, { c: wi, a: 0.7 }); for (const x of [1.0, 1.75]) p.fold([x, 0.07], [x + 0.5, 0.058], 3, 5, { c: '#c3c6dc', ic: wi, ia: 0.6 }); // (creases on the outside of the thigh only)
    } });
    F.piece(G, { r, closed: true, x0: -PI, x1: PI, y0: open.leg[0], y1: open.leg[1], nu: 22, nv: Math.max(6, Math.round((open.leg[1] - open.leg[0]) * 34)), m: 'skin', c: skin, ot: 0.75, edges: '', otf: (x, y) => smoothstep(0.0, 0.06, -y) });
  }
 
}
// the neck: the head throws a clean shadow on it
export function neck(F) {
  const { M, sp } = F, { nk, neckLen } = M, skin = sp.skin, nl = neckLen + 0.024, R = (y) => nk * (y < 0 ? 1.12 - y * 3 : y < nl * 0.5 ? 1.12 - 0.18 * y / (nl * 0.5) : 0.94 + 0.05 * (y - nl * 0.5) / (nl * 0.5));
  const at = { bone: 'neck', S: (a, y, off = 0) => { const r = R(y) + off; return [Math.sin(a) * r, y, Math.cos(a) * r * (Math.cos(a) > 0 ? 0.98 : 1.02) - 0.012 + 0.008 * (y / nl)]; }, weigh: (x, y) => ['chest', 'neck', smoothstep(-0.03, 0.012, y)] }; M.neckR = R; M.neck = at;
  const r = F.region('neck', { y0: nl, y1: -0.035, w: PI * 2 * nk, base: skin, tone: SKIN_TONE, paint: (p) => { p.all(skin); p.shade([[-1.9, nl], [1.9, nl], [1.7, nl * 0.62], [0.9, nl * 0.32], [0, nl * 0.2], [-0.9, nl * 0.32], [-1.7, nl * 0.62]], 0.75); for (const s of [1, -1]) p.ink([[s * 1.5, nl * 0.5], [s * 0.8, nl * 0.12], [s * 0.22, -0.02]], 1.2, { c: SKIN_LINE(skin), a: 0.55 }); } });
  F.piece(at, { r, closed: true, x0: -PI, x1: PI, y0: nl, y1: -0.032, nu: 20, nv: 6, m: 'skin', c: skin, ot: 0.7, edges: '' });
}
