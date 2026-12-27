// Hair (v0.9): every clump starts near the whorl or the parting, follows the skull and ends in a point that swings clear of the
// head, so the outline of each style reads from a distance. Since v0.9.1 a clump is one broad strand with slim ones splitting off
// towards the tip, dark at the root and running out into a lighter, slightly shifted colour.
import * as THREE from 'three';
import { at, clump, torus, ellipsoid, rbox, warp, limb } from './shapes.js';
import { shadeOf, lightOf, mixHex, smoothstep } from '../core/util.js';
const PI = Math.PI, H = PI / 2, V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t;

// the skin of hair / a cap over the skull: radius r, line(a) = the lowest elevation at the angle a (0 = front, + = towards +x)
export function scalp(r, line, o = {}) {
  const na = o.na || 40, ne = o.ne || 9, pos = [], idx = [], th = o.th || 0.01, top = o.from, rib = o.rib || (() => 0);
  const P = (a, e, d) => { const R = r + d + rib(a, e); return [Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R, Math.cos(a) * Math.cos(e) * R * (Math.cos(a) < 0 ? 0.985 : 1)]; };
  for (const z of [0, 1]) for (let j = 0; j <= ne; j++) for (let i = 0; i <= na; i++) { const a = (i / na) * PI * 2 - PI, l = line(a), t = top ? top(a) : H; pos.push(...P(a, l + (t - l) * (j / ne), z ? -th : 0)); }
  const w = na + 1, N = w * (ne + 1); for (let j = 0; j < ne; j++) for (let i = 0; i < na; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  for (let i = 0; i < na; i++) idx.push(i, N + i, i + 1, i + 1, N + i, N + i + 1); // the rim
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}


// the fringe of each style: [angle, elevation of the tip, width, sideways swing of the tip] (the face draws its shadow from the same list)
export const FRINGE = {
  spiky: [[-0.98, -0.34, 0.2, -0.05], [-0.7, 0.03, 0.25, -0.1], [-0.36, 0.12, 0.25, -0.1], [-0.05, -0.13, 0.2, 0.05], [0.24, 0.12, 0.25, 0.12], [0.58, 0.04, 0.26, 0.12], [0.9, -0.3, 0.2, 0.08]],
  swept: [[0.3, 0.2, 0.2, -0.16], [0.02, 0.12, 0.25, -0.2], [-0.3, 0.05, 0.27, -0.24], [-0.6, -0.1, 0.27, -0.22], [-0.88, -0.42, 0.24, -0.14], [0.68, 0.16, 0.2, 0.18], [0.9, -0.1, 0.22, 0.16]],
  bob: [[-0.9, -0.12, 0.2, -0.05], [-0.62, 0.03, 0.29, -0.07], [-0.24, 0.05, 0.3, -0.06], [0.08, 0.11, 0.17, 0.05], [0.34, 0.03, 0.3, 0.07], [0.68, 0.04, 0.25, 0.06], [0.93, -0.12, 0.2, 0.05]],
  pony: [[-0.94, -0.3, 0.2, -0.05], [-0.66, 0.03, 0.24, -0.12], [-0.34, 0.08, 0.25, -0.12], [-0.02, -0.08, 0.2, -0.05], [0.3, 0.16, 0.22, 0.08], [0.6, 0.06, 0.25, 0.14], [0.92, -0.24, 0.2, 0.08]],
  long: [[-0.95, -0.42, 0.21, -0.03], [-0.68, -0.02, 0.24, -0.13], [-0.36, 0.13, 0.24, -0.16], [0.03, -0.1, 0.15, 0.07], [0.32, 0.14, 0.24, 0.16], [0.64, 0.0, 0.24, 0.14], [0.93, -0.4, 0.21, 0.04]],
};

// the colour hair runs out to at its tips: lighter, blond and red a little warmer, the cool colours a little fresher
function tipOf(col) { const c = new THREE.Color(col), h = { h: 0, s: 0, l: 0 }; c.getHSL(h); const warm = h.h < 0.2 || h.h > 0.9; c.setHSL((h.h + (warm ? 0.012 : -0.025) + 1) % 1, h.s, Math.min(0.92, h.l + (h.l < 0.25 ? 0.07 : 0.1))); return '#' + c.getHexString(); }
// the picture hair is cut from: three strands side by side (its colour, a darker and a lighter one), each with a dark root, drawn
// lines that follow it and a shaded edge
function hairRegion(F, col, dark, light) {
  return F.atlas.region('hair', { w: 0.24, h: 0.34, x: (x) => x / 3, y: (y) => y, base: col, tone: mixHex('#a59cc4', col, 0.15), paint: (p) => { [col, mixHex(col, shadeOf(col, 0.1), 0.22), mixHex(col, lightOf(col, 0.1), 0.35)].forEach((c, i) => {
    const X = (x) => i + x, ln = mixHex(c, '#1a1226', 0.5); p.fill([[X(-0.02), -0.05], [X(1.02), -0.05], [X(1.02), 1.05], [X(-0.02), 1.05]], c, { smooth: false }); p.shade([[X(0), 0], [X(1), 0], [X(0.86), 0.16], [X(0.62), 0.07], [X(0.4), 0.2], [X(0.2), 0.08]], 0.6, { smooth: false });
    p.shade([[X(0), 0], [X(0.16), 0.2], [X(0.13), 0.7], [X(0.3), 1], [X(0), 1]], 0.75); p.light([[X(0.6), 0.5], [X(0.74), 0.55], [X(0.7), 0.9], [X(0.55), 1]], 0.16);
    for (const [a, b, t0, t1, w] of [[[0.36, 0.3], [0.44, 0.42], 0.04, 0.66, 1.5], [[0.66, 0.72], [0.62, 0.5], 0.1, 0.8, 1.3], [[0.5, 0.52], [0.54, 0.5], 0.5, 0.98, 1.4]][i === 1 ? 'slice' : 'filter'](i === 1 ? 0 : (q, n) => n !== (i ? 0 : 1))) p.ink([[X(a[0]), t0], [X((a[0] + b[0]) / 2 + 0.02), (t0 + t1) / 2], [X(b[1]), t1]], w, { c: ln, a: 0.75 });
  }); } });
}
// styles: 'spiky' (short, ruffled), 'swept' (parted at the side, combed over), 'bob', 'pony', 'long'. cap: something is worn over it
export function buildHair(B, sp, hc, hr, cap) {
  const col = sp.hair.color, st = sp.hair.style, dark = mixHex(col, shadeOf(col, 0.1), 0.2), light = lightOf(col, 0.02), Hm = { m: 'hair', ot: 0.46, tip: tipOf(col), noAo: true };
  const tone = (i) => [col, dark, light, col, dark][((i % 5) + 5) % 5], cen = (p) => V(0, Math.min(p.y, hc), p.y < hc ? -hr * 0.12 : 0);
  // points in head radii: P on the skull (angle a: 0 = front, + = the character's left; elevation e), Q at a height y
  const P = (a, e, r) => { if (cap && e > 0.25) r = Math.min(r, 1.04); r = near(r); if (cap === 'helm') r = Math.min(r, Math.cos(a) > 0.5 ? 1.13 : 0.98); const c = Math.cos(e) * r, z = Math.cos(a); return V(Math.sin(a) * c * hr, hc + Math.sin(e) * r * hr, z * c * hr * (z < 0 ? 1.03 : 1)); };
  const Q = (a, y, r) => (r = near(r), cap === 'helm' && y > -0.8 && (r = Math.min(r, 1.04)), V(Math.sin(a) * r * hr, hc + y * hr, Math.cos(a) * r * hr));
  const low = st === 'long' ? 3.9 : st === 'pony' ? 1.7 : 1.3, high = st === 'long' ? 0.5 : st === 'pony' ? 0.2 : 0.1, run = (y) => smoothstep(high, low, (hc - y) / hr); // the hair turns lighter towards its ends
  let nth = 0; const near = (r) => 1 + (r - 1) * (r > 1.3 ? 0.86 : 0.78), round = (p, n) => n.set(p.x, p.y > hc ? p.y - hc : (p.y - hc) * 0.12, p.z).normalize(), one = (pts, w, c, o) => (F ? drawn(pts, w, c, o) : B.add(o.bone || 'head', clump(pts, w * hr, o.cen || cen, { round: o.bone ? undefined : round, tipAt: o.bone || o.front ? undefined : run, ...o }), c, { ...Hm, bend: o.bend, ...(o.op || {}) }));
  // v0.10: hair painted with drawn lines (region 'hair', see avatar/figure.js): larger, simpler shapes
  const F = sp.F, reg = F && hairRegion(F, col, dark, light), drawn = (pts, w, c, o) => F.raw(o.bone || 'head', (k) => { const g = clump(pts, w * hr, o.cen || cen, { round: o.bone ? undefined : round, ...o, thick: o.thick ?? 0.36, n: k ? Math.max(4, Math.round((o.n || 10) / (k + 1))) : o.n || 10, thin: o.thin || k > 0 }), u = g.attributes.uv, v = c === dark ? 1 : c === light ? 2 : 0; for (let i = 0; i < u.count; i++) u.setXY(i, v + 0.5 + u.getX(i) * 0.46, u.getY(i)); g.deleteAttribute('dim'); g.deleteAttribute('tip'); return g; }, reg, { m: 'hair', c, ot: 0.62, bend: o.bend, ...(o.op || {}), fine: false });
  const add = (pts, w, c, o = {}) => {
    const k = nth++, cn = o.cen || cen; if (o.whole) { one(pts, w, c, o); return; }
    one(pts, w * (F ? 1 : 0.86), c, o); if (F && !(o.front || k % 3 === 0)) return;
    const m = pts.length, N = V(0, 0, 0), T = V(0, 0, 0), S = V(0, 0, 0);
    for (const s of o.sides || [k % 2 ? 1 : -1]) { // the slim strands: they lie on the edge of the broad one and part from it on the way down
      const r = ((k * 7 + (s > 0 ? 3 : 0)) % 10) / 9, len = 0.8 + r * 0.34, out = 0.5 + r * 0.25, q = [];
      pts.forEach((p, i) => { const t = i / (m - 1); T.copy(pts[Math.min(m - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); N.copy(p).sub(cn(p)); N.addScaledVector(T, -N.dot(T)).normalize(); S.crossVectors(T, N).normalize(); q.push(p.clone().addScaledVector(S, s * w * hr * (0.42 + out * t * t * 0.75)).addScaledVector(N, hr * (0.012 - 0.03 * t * r))); });
      q[m - 1].lerpVectors(q[m - 2], q[m - 1], len); one(q, w * (0.3 + 0.12 * (1 - r)), (k + (s > 0 ? 1 : 0)) % 2 ? dark : light, { ...o, thin: true, n: Math.max(6, Math.round((o.n || 10) * 0.62)), thick: 0.5, root: Math.min(0.35, o.root ?? 0.35), peak: 0.5, sharp: 1.6, op: { ot: 0.36, ...(o.op || {}) } });
    }
  };
  const long = st === 'long', bob = st === 'bob', pony = st === 'pony', swept = st === 'swept';
  // the scalp under it all: high over the forehead, down in front of the ears, low at the nape
  const back = long || bob ? -0.66 : pony ? -0.5 : -0.62, side = long || bob ? -0.3 : -0.02;
  const line = (a) => { const k = Math.abs(a); return k < 0.85 ? 0.62 - k * 0.14 : k < 1.25 ? lerp(0.5, side, (k - 0.85) / 0.4) : k < 1.8 ? lerp(side, back * 0.8, (k - 1.25) / 0.55) : lerp(back * 0.8, back, (k - 1.8) / 1.35); };
  B.add('head', at(scalp(hr * 1.055, line, { th: hr * 0.075, na: 44 }), 0, hc, 0), sp.F ? mixHex(col, shadeOf(col, 0.2), 0.45) : dark, { m: 'hair', ot: 0.8, noAo: !!sp.F });
  // the fringe: each clump falls from the parting to its tip [angle, elevation of the tip, width, sideways swing of the tip]
  const fringe = (part, list, o = {}) => list.forEach(([a, e, w, l], i) => { add([P(lerp(part, a, 0.3), 1.25, 1.04), P(lerp(part, a, 0.72), 0.86, 1.17), P(a - l * 0.24, 0.46, 1.2), P(a + l * 0.12, lerp(0.46, e, 0.6), 1.18), P(a + l, e, o.tip || 1.08)], w, tone(i + 1), { front: true, sides: o.sides ? o.sides(i) : [l < 0 ? -1 : 1], sharp: o.sharp || 1.9, root: 0.5, peak: 0.42, roll: o.roll ? o.roll * Math.sign(l || 1) : 0 });
    if (i % 2 && i < list.length - 1) { const k = l < 0 ? -1 : 1, b = a + k * w * 0.62, f = e - 0.1; one([P(lerp(part, b, 0.72), 0.86, 1.19), P(b - l * 0.2, 0.46, 1.23), P(b + l * 0.3, lerp(0.46, f, 0.6), 1.2), P(b + l * 1.25, f, 1.1)], 0.045, light, { front: true, thin: true, n: 7, thick: 0.6, root: 0.4, peak: 0.45, sharp: 1.5, op: { ot: 0.3, fine: true } }); } }); // (and a few single hairs)
  // rows of clumps round the back: q(i, a) returns the points for the angle a
  const row = (n, a0, a1, w, q, o = {}) => { if (F && n > 4) { const m = Math.max(4, Math.round(n * 0.78)), f = n / m, w1 = w; n = m; w = typeof w1 === 'function' ? (i) => w1(i) * f : w1 * f * 0.96; } for (let i = 0; i < n; i++) { const a = lerp(a0, a1, n > 1 ? i / (n - 1) : 0.5); add(q(i, a), typeof w === 'function' ? w(i) : w, tone(i + (o.sh || 0)), o); } };
  const jit = (i, k = 7) => ((i * 5 + 2) % k) / (k - 1) - 0.5;

  if (st === 'spiky') {
    fringe(-0.2, FRINGE.spiky);
    for (const s of [-1, 1]) { add([P(s * 0.9, 0.95, 1.08), P(s * 1.1, 0.4, 1.17), Q(s * 1.2, -0.1, 1.12), Q(s * 1.16, -0.62, 1.0)], 0.2, tone(s), { peak: 0.45 }); add([P(s * 1.15, 0.9, 1.08), P(s * 1.4, 0.35, 1.2), Q(s * 1.52, -0.12, 1.24), Q(s * 1.5, -0.46, 1.36)], 0.22, tone(s + 2)); }
    // nape, then the back in two rows whose tips stand away from the head, then the crown
    row(5, PI - 0.95, PI + 0.95, 0.27, (i, a) => [P(a, 0.15, 1.05), Q(a, -0.35, 1.08), Q(a + jit(i) * 0.12, -0.78, 0.9), Q(a + jit(i) * 0.3, -1.12 - 0.1 * (i % 2), 0.84)], { sh: 1 });
    row(7, 1.62, PI * 2 - 1.62, 0.3, (i, a) => [P(a, 0.75, 1.08), P(a, 0.2, 1.2), P(a + 0.04, -0.2, 1.24), P(a + jit(i) * 0.3, -0.52 - 0.06 * (i % 2), 1.36)], {});
    if (cap) return;
    row(8, 1.2, PI * 2 - 1.2, 0.33, (i, a) => [P(a, 1.4, 1.05), P(a, 0.95, 1.2), P(a + 0.05, 0.5, 1.29), P(a + jit(i) * 0.35, 0.16 - 0.08 * (i % 2), 1.45)], { sh: 2 });
    for (const [a, e, r, w] of [[0.55, 0.62, 1.36, 0.27], [-0.75, 0.66, 1.34, 0.27], [2.3, 0.86, 1.46, 0.28], [-2.2, 0.8, 1.45, 0.28], [PI, 0.72, 1.44, 0.28]]) add([P(a, 1.52, 1.06), P(a, 1.25, 1.2), P(a, (1.25 + e) / 2, 1.3), P(a + 0.18, e, r)], w, tone(Math.round(a * 3)), { peak: 0.45 });
    add([V(0.0, hc + hr * 1.08, -hr * 0.1), V(hr * 0.06, hc + hr * 1.32, 0), V(hr * 0.26, hc + hr * 1.42, hr * 0.16)], 0.075, col, { n: 8, root: 0.8, peak: 0.3, op: { ot: 0.5 } }); // a cowlick
  } else if (swept) {
    // parted over the left eye; the long side falls across the forehead, the short one is tucked behind the ear
    const w = FRINGE.swept.slice(0, 5);
    w.forEach(([a, e, wd, l], i) => add([P(0.52, 1.12, 1.05), P(lerp(0.5, a, 0.62), 0.94, 1.2), P(lerp(0.5, a, 0.96) + 0.06, 0.52, 1.26), P(a + l * 0.4, lerp(0.5, e, 0.64), 1.21), P(a + l, e, 1.1)], wd, tone(i + 1), { front: true, sides: [-1], root: 0.5, peak: 0.45 }));
    FRINGE.swept.slice(5).forEach(([a, e, wd, l], i) => add([P(0.55, 1.1, 1.05), P(lerp(0.55, a, 0.7), 0.82, 1.15), P(a, 0.42, 1.17), P(a + l, e, 1.1)], wd, tone(i), { front: true, root: 0.5 }));
    add([P(-0.8, 1.0, 1.1), P(-1.08, 0.4, 1.22), Q(-1.18, -0.2, 1.16), Q(-1.1, -0.86, 0.98)], 0.23, light, { peak: 0.5 }); add([P(1.0, 0.95, 1.08), P(1.25, 0.35, 1.15), Q(1.34, -0.12, 1.12), Q(1.5, -0.44, 1.12)], 0.2, dark);
    row(6, PI - 1.05, PI + 1.05, 0.27, (i, a) => [P(a, 0.1, 1.06), Q(a, -0.42, 1.1), Q(a - 0.05, -0.86, 0.94), Q(a - 0.16, -1.24 - 0.12 * (i % 2), 0.94)], { sh: 1 });
    row(7, 1.55, PI * 2 - 1.55, 0.31, (i, a) => [P(a + 0.12, 0.8, 1.08), P(a, 0.25, 1.2), P(a - 0.05, -0.2, 1.22), P(a - 0.24, -0.6 - 0.07 * (i % 2), 1.26)], {});
    if (cap) return;
    row(7, 1.0, PI * 2 - 0.95, 0.35, (i, a) => [P(a + 0.45, 1.35, 1.06), P(a + 0.2, 0.95, 1.2), P(a, 0.5, 1.28), P(a - 0.3, 0.12 - 0.08 * (i % 2), 1.35)], { sh: 2, sharp: 2 });
    for (const [a, e, r] of [[-0.5, 0.62, 1.36], [-1.3, 0.7, 1.38], [1.9, 0.8, 1.32]]) add([P(0.6, 1.3, 1.06), P(lerp(0.5, a, 0.5), 1.2, 1.2), P(a * 0.85, 0.95, 1.3), P(a, e, r)], 0.28, tone(Math.round(a * 4)), { peak: 0.45 }); // lift over the parting
  } else if (bob) {
    fringe(0.0, FRINGE.bob, { sharp: 2.5, sides: (i) => (i % 2 ? [1] : []) });
    // a bell from the crown to the jaw, its ends turned in under the chin
    for (const s of [-1, 1]) { add([P(s * 0.82, 0.95, 1.1), P(s * 1.02, 0.4, 1.2), Q(s * 1.06, -0.2, 1.2), Q(s * 0.98, -0.75, 1.14), Q(s * 0.8, -1.22, 1.02)], 0.25, tone(s), { peak: 0.6, sharp: 2.4, n: 12 }); }
    row(9, 1.32, PI * 2 - 1.32, 0.36, (i, a) => [P(a, 0.7, 1.1), P(a, 0.1, 1.25), Q(a, -0.45, 1.3), Q(a, -0.86, 1.18), Q(a + jit(i) * 0.1, -1.16 - 0.05 * (i % 2), 0.9)], { sharp: 3.2, peak: 0.55, n: 12 });
    row(8, 1.2, PI * 2 - 1.2, 0.36, (i, a) => [P(a, 1.35, 1.05), P(a, 0.85, 1.2), P(a, 0.3, 1.31), Q(a, -0.25, 1.37), Q(a + jit(i) * 0.1, -0.78 - 0.08 * (i % 2), 1.27)], { sh: 2, sharp: 2.6, peak: 0.5, n: 12 });
    if (!cap) for (const s of [-1, 1]) add([P(s * 0.25, 1.4, 1.05), P(s * 0.55, 1.0, 1.21), P(s * 0.95, 0.55, 1.27), P(s * 1.12, 0.05, 1.3)], 0.27, tone(s + 3), { peak: 0.5 });
  } else if (pony) {
    fringe(0.28, FRINGE.pony);
    for (const s of [-1, 1]) add([P(s * 0.85, 0.95, 1.08), P(s * 1.04, 0.35, 1.16), Q(s * 1.08, -0.3, 1.1), Q(s * 0.98, -0.95, 1.0), Q(s * 1.04, -1.62, 0.96)], 0.17, tone(s + 1), { peak: 0.42, n: 12, sharp: 1.6 });
    // combed back tight: everything runs over the skull to the tie
    const tie = V(0, 0.42, -0.91), G = (a, e, t, r) => { const p = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), w = Math.acos(Math.max(-1, Math.min(1, p.dot(tie)))), k = Math.sin(w) || 1; return p.multiplyScalar(Math.sin((1 - t) * w) / k).addScaledVector(tie, Math.sin(t * w) / k).multiplyScalar(r * hr).add(V(0, hc, 0)); };
    const comb = (n, a0, a1, e, w, sh) => row(n, a0, a1, w, (i, a) => { const e0 = typeof e === 'function' ? e(a) : e; return [G(a, e0, 0, 1.03), G(a, e0, 0.3, 1.13), G(a, e0, 0.68, 1.15), G(a, e0, 0.93, 1.13)]; }, { sh, root: 0.02, sharp: 3.5, peak: 0.4, thick: 0.34 });
    comb(11, 1.2, PI * 2 - 1.2, (a) => (Math.cos(a) < -0.5 ? -0.62 : Math.cos(a) < 0 ? -0.42 : -0.16), 0.27, 0); if (!cap) comb(7, -1.25, 1.25, 0.9, 0.31, 1);
    row(3, PI - 0.3, PI + 0.3, 0.12, (i, a) => [P(a, -0.35, 1.03), Q(a, -0.62, 0.98), Q(a + jit(i) * 0.2, -1.0 - 0.12 * (i % 2), 0.86)], {}); // short hairs at the nape
    const tc = sp.hairTie || '#e04a5a', T = (g, c, o) => B.add('hair1', g, c, { m: 'cloth', ot: 0.55, ...o }); T(at(torus(hr * 0.22, hr * 0.085, 7, 16), 0, 0, 0, H - 0.75), tc);
    for (const s of [-1, 1]) { T(at(warp(ellipsoid(hr * 0.33, hr * 0.17, hr * 0.075, 12, 8), (x, y, z) => [x, y * (0.45 + (Math.abs(x + s * hr * 0.3) / hr) * 1.25), z]), s * hr * 0.32, hr * 0.09, -hr * 0.12, 0, s * 0.35, s * 0.32), tc); T(at(warp(rbox(hr * 0.17, hr * 0.85, hr * 0.04, 0.003), (x, y, z) => [x * (1 - (y / hr) * 0.7), y, z + Math.sin((y / hr) * 4) * hr * 0.03]), s * hr * 0.2, -hr * 0.42, -hr * 0.2, 0.12, 0, s * 0.32), shadeOf(tc, 0.1)); } // a ribbon
    T(at(ellipsoid(hr * 0.09, hr * 0.11, hr * 0.07, 8, 6), 0, hr * 0.06, -hr * 0.17), lightOf(tc, 0.08));
    // the tail springs up from the tie, swells and runs out in points (hair2 carries its lower half)
    const bend = [['hair2', -hr * 0.55, -hr * 1.75]], tail = (n, r, w, len, sh) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + sh * 0.5, x = Math.sin(a), z = Math.cos(a), j = jit(i, 5) * 0.8; add([V(x * hr * 0.1, -hr * 0.02, z * hr * 0.1 + hr * 0.02), V(x * hr * r * 0.7, hr * 0.1, z * hr * r * 0.55 - hr * 0.42), V(x * hr * r, -hr * 0.6, z * hr * r * 0.85 - hr * 0.6), V(x * hr * r * 1.02, -hr * 1.5, z * hr * r * 0.85 - hr * 0.55), V(x * hr * r * 0.86, -hr * (2.4 + j * 0.3), z * hr * r * 0.62 - hr * 0.38), V(x * hr * r * (0.42 + j * 0.4), -hr * (len + j), z * hr * r * 0.4 - hr * 0.12)], w, tone(i + sh), { bone: 'hair1', bend, cen: (p) => V(0, p.y, -hr * lerp(0.52, 0.1, Math.min(1, Math.max(0, (-p.y / hr - 1.2) / 2.4)))), root: 0.5, sharp: 2.2, peak: 0.42, n: 18 }); } };
    tail(6, 0.38, 0.33, 3.5, 0); tail(3, 0.2, 0.26, 4.0, 1); B.add('hair1', at(limb(hr * 0.24, hr * 1.5, hr * 0.3, 8), 0, -hr * 0.12, -hr * 0.42), dark, { m: 'hair', outline: false, bend });
  } else if (long) {
    fringe(-0.04, FRINGE.long);
    for (const s of [-1, 1]) { add([P(s * 0.85, 0.95, 1.08), P(s * 1.05, 0.35, 1.19), Q(s * 1.12, -0.35, 1.14), Q(s * 1.0, -1.05, 1.02), Q(s * 0.98, -1.95, 1.06)], 0.21, tone(s + 1), { peak: 0.45, n: 13, sharp: 1.7 }); add([P(s * 1.15, 0.9, 1.08), P(s * 1.36, 0.3, 1.21), Q(s * 1.46, -0.4, 1.2), Q(s * 1.5, -1.1, 1.12), Q(s * 1.42, -1.62, 1.1)], 0.25, tone(s + 3), { peak: 0.5, n: 12, sharp: 1.8 }); }
    if (!cap) row(8, 1.25, PI * 2 - 1.25, 0.37, (i, a) => [P(a, 1.4, 1.05), P(a, 0.92, 1.2), P(a, 0.4, 1.28), P(a, -0.05, 1.29), Q(a + jit(i) * 0.12, -0.62 - 0.12 * (i % 2), 1.27)], { sh: 2, sharp: 2.2, peak: 0.5, n: 12 });
    row(7, 1.6, PI * 2 - 1.6, 0.38, (i, a) => [P(a, 0.6, 1.08), P(a, 0.1, 1.2), Q(a, -0.45, 1.24), Q(a, -1.05, 1.16)], { sharp: 5, peak: 0.5 });
    // down the back in two layers, each clump in one piece from the head to its tip
    const bend = [['hair1', hc + hr * 0.45, hc - hr * 0.55], ['hair2', hc - hr * 0.75, hc - hr * 1.9]], fall = (n, wd, dep, w, e, len, sh) => { for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, a = PI - u * 1.35, k = Math.sqrt(1 - u * u * 0.5), j = jit(i, 5), sw = Math.sin(i * 2.3 + sh) * 0.12, X = (q) => u * wd * hr * q; add([P(a, e, 1.1), P(a, e * 0.3, dep + 0.06), V(X(1.0), hc - hr * 0.7, -hr * (dep * k + 0.02)), V(X(1.02), hc - hr * 1.5, -hr * dep * 0.9 * k), V(X(1.0) + sw * hr, hc - hr * 2.4, -hr * dep * 0.88 * k), V(X(0.84) - sw * hr, hc - hr * (len + j * 0.6), -hr * (dep * 0.88 * k - 0.1))], w, tone(i + sh), { bend, cen: (p) => V(p.x * 0.25, Math.min(p.y, hc), p.y < hc ? hr * 0.6 : 0), n: 20, root: 0.6, peak: 0.45, sharp: 2.1 }); } };
    fall(6, 1.0, 1.1, 0.36, 0.55, 3.35, 0); fall(5, 0.72, 1.2, 0.36, 0.75, 3.8, 2);
    if (sp.braid) { for (let i = 0; i < 7; i++) for (const s of [-1, 1]) B.add(i < 3 ? 'hair1' : 'hair2', at(ellipsoid(0.026, 0.034, 0.02, 9, 7), s * 0.014, (i < 3 ? -0.09 - i * 0.042 : 0.02 - (i - 3) * 0.042), -hr * 0.5, 0, 0, s * 0.62), (i + (s > 0 ? 1 : 0)) % 2 ? light : col, { m: 'hair', ot: 0.5 }); B.add('hair2', at(torus(0.018, 0.007, 5, 12), 0, -0.135, -hr * 0.5, H), sp.hairTie || '#e7c45a', { m: 'cloth', ot: 0.4 }); add([V(0, -0.13, -hr * 0.5), V(0.004, -0.17, -hr * 0.52), V(0, -0.215, -hr * 0.46)], 0.16, col, { bone: 'hair2', cen: (p) => V(0, p.y, 0), n: 5 }); }
  }
}
