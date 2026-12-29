// 3D weapons. Bone-local: grip centre at origin, blade/head toward +Y.
// v0.7: blades are lofted from real cross sections (bevelled edges, a fuller, a ridge), hilts are turned and wrapped, and the
// higher the make (w.tier 0..4: the look grade of the item) the more they carry: engraving, gems, inlays, winged guards.
import * as THREE from 'three';
import { slab, cyl, sphere, cone, torus, at, ellipsoid, chamf, tube, helix, loftBlade, lathe, limb, rbox } from './shapes.js';
import { lightOf, mixHex } from '../core/util.js';

export function weaponLength(w) { return w.len || { dagger: 0.36, great: 1.05, spear: 1.1, katana: 0.85, rapier: 0.85, mace: 0.55, greataxe: 1.15, maul: 1.0 }[w.type] || 0.74; }

const M = { m: 'metal', ot: 0.75 }, MF = { m: 'metal', fine: true }, H = Math.PI / 2;
const dim = (c, k) => mixHex(c, '#2a2230', k * 1.15); // darker without the warm hue shift of shadeOf (metal stays metal)
const gem = (r, sy = 1) => { const g = new THREE.OctahedronGeometry(r, 1); g.scale(1, sy, 0.7); return g; };

// grip from y = -len0 to len1: a waisted core, a spiral wrap and a ferrule at both ends
function grip(B, bone, len0, len1, r, col, o = {}) {
  const len = len0 + len1, prof = (y) => { const t = (y + len0) / len; return r * (0.94 + 0.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * (o.waist ?? 1)); };
  const pts = [[0.0001, -len0]]; for (let i = 0; i <= 7; i++) { const y = -len0 + (len * i) / 7; pts.push([prof(y), y]); } pts.push([0.0001, len1]);
  B.add(bone, at(lathe(pts, 12), 0, 0, 0, 0, 0, 0, 1, 1, o.flat || 0.88), col, { m: o.m || 'leather' });
  const turns = Math.max(3, Math.round(len / (o.pitch || 0.019)));
  B.add(bone, helix((y) => prof(y) * 0.97, -len0 + 0.006, len1 - 0.006, turns, r * 0.24, { flat: o.flat || 0.88 }), o.wrap || lightOf(col, 0.1), { m: o.m || 'leather', fine: true });
  if (o.wire) B.add(bone, helix((y) => prof(y) * 1.05, -len0 + 0.012, len1 - 0.012, turns / 2, r * 0.13, { flat: o.flat || 0.88, dir: -1 }), o.wire, MF);
  if (o.ferrule) for (const y of [-len0 + 0.004, len1 - 0.004]) B.add(bone, at(cyl(r * 1.12, r * 1.12, 0.01, 12), 0, y, 0), o.ferrule, { ...M, ot: 0.5 });
}
// a wheel pommel: turned disc with a sunk centre, and a gem in it on better makes
function pommel(B, bone, y, r, col, o = {}) {
  B.add(bone, at(cyl(r * 0.5, r * 0.42, r * 0.7, 10), 0, y + r * 0.95, 0), col, { ...M, ot: 0.6 });
  B.add(bone, at(lathe([[0.0001, -r * 0.44], [r * 0.6, -r * 0.44], [r * 0.66, -r * 0.3], [r * 0.96, -r * 0.24], [r, 0], [r * 0.96, r * 0.24], [r * 0.66, r * 0.3], [r * 0.6, r * 0.44], [0.0001, r * 0.44]], 16), 0, y, 0, H, 0, 0), col, M);
  B.add(bone, at(cone(r * 0.26, r * 0.42, 6), 0, y - r * 1.08, 0, Math.PI), lightOf(col, 0.1), MF);
  for (const s of [-1, 1]) { if (o.gem) B.add(bone, at(gem(r * 0.42), 0, y, s * r * 0.42), o.gem, { glow: 0.55, outline: false, m: 'crystal' }); else B.add(bone, at(cyl(r * 0.26, r * 0.32, r * 0.14, 8), 0, y, s * r * 0.46, s * H), dim(col, 0.2), MF); }
}
// glyphs of light along the fuller (engraving of better makes)
function runes(B, bone, y0, y1, w, z, col, n) {
  const st = (y1 - y0) / n; const K = [[[0, 0, 1, 0]], [[-0.5, 0.25, 0.7, 0.6], [0.35, -0.2, 0.7, -0.6]], [[0, 0.5, 0.8, 1.57], [0, 0, 1, 0]], [[0.3, 0.3, 0.6, -0.7], [-0.3, 0.3, 0.6, 0.7], [0, -0.3, 0.6, 0]], [[0, 0.4, 0.55, 0.8], [0, -0.4, 0.55, -0.8]]];
  for (let i = 0; i < n; i++) { const y = y0 + (i + 0.5) * st, h = Math.min(st * 0.62, w * 2.1); for (const [x, dy, l, rz] of K[(i * 3 + 1) % K.length]) for (const s of [-1, 1]) B.add(bone, at(new THREE.BoxGeometry(w * 0.2, h * l, 0.0016), x * w, y + dy * h * 0.5, s * z, 0, 0, rz), col, { glow: 1, outline: false, fine: true }); }
}
// straight double-edged blade; W = half width, T = half thickness
function straightBlade(B, bone, W, L, y0, o) {
  const T = o.T || 0.0085, tip = o.tip || 0.13, metal = o.metal, fw = o.fw || 0.3, fEnd = o.fEnd ?? L * 0.72;
  const S = [[y0, 0.9, 1, 0], [y0 + 0.028, 0.9, 1, 0], [y0 + 0.034, 1, 1, 0], [y0 + 0.055, 1.03, 1, 0.9], [L * 0.35, 0.97, 0.94, 1], [fEnd - 0.05, 0.92, 0.86, 1], [fEnd, 0.9, 0.84, 0], [L - tip, 0.86, 0.8, 0], [L - tip * 0.6, 0.72, 0.72, 0], [L - tip * 0.25, 0.4, 0.55, 0], [L + 0.02, 0.012, 0.06, 0]];
  const secs = S.map(([y, w, t, k]) => ({ y, w: W * w, t: T * t, k }));
  const e = o.edgeW || 0.34, prof = (s) => { const f = fw * Math.max(0.02, s.k), d = 1 - 0.72 * s.k; return [[1, 0, 'edge'], [1 - e, 0.86, 'flat'], [f, 1, 'wall'], [f * 0.62, d, 'full'], [-f * 0.62, d, 'wall'], [-f, 1, 'flat'], [-1 + e, 0.86, 'edge'], [-1, 0]]; };
  const { strips, hull } = loftBlade(secs, prof);
  B.add(bone, strips.edge, lightOf(metal, 0.16), { ...M, outline: false }); B.add(bone, strips.flat, metal, { ...M, outline: false });
  B.add(bone, strips.wall, dim(metal, 0.3), { ...M, outline: false }); B.add(bone, strips.full, o.fuller || dim(metal, 0.14), { ...M, outline: false });
  B.hull(bone, hull, 0.75);
  if (o.inlay) for (const s of [-1, 1]) for (const k of [-1, 1]) B.add(bone, at(new THREE.BoxGeometry(W * 0.07, fEnd - y0 - 0.1, 0.0016), k * W * (fw + 0.1), (y0 + fEnd) / 2, s * T * 0.97), o.inlay, { ...MF, outline: false });
  if (o.glow) { for (const s of [-1, 1]) B.add(bone, at(new THREE.BoxGeometry(W * 0.16, L - tip - y0 - 0.06, 0.0025), s * W * 0.9, (y0 + 0.05 + L - tip) / 2, 0), o.glow, { glow: 1, outline: false }); if (o.runes) runes(B, bone, y0 + 0.075, fEnd - 0.07, W * fw * 0.62, T * 0.42, o.glow, o.runes); }
}
// cross guard: a block with a langet over the blade, two tapering arms with finials; wing = feathered arms of the best makes
function crossGuard(B, bone, y, span, col, o = {}) {
  const r = o.r || 0.013, dark = dim(col, 0.22), lite = lightOf(col, 0.16), tier = o.tier || 0;
  B.add(bone, at(chamf(span * 0.3, r * 2.7, r * 3.2, 0.005), 0, y, 0), col, M);
  for (const s of [-1, 1]) B.add(bone, at(slab([[-span * 0.1, 0], [span * 0.1, 0], [span * 0.085, 0.022], [0, 0.05 + tier * 0.006], [-span * 0.085, 0.022]], 0.004, 0.0015), 0, y + r, s * r * 0.95), tier ? lite : dark, { ...M, ot: 0.5 }); // langet
  if (o.wing) {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const l = span * (0.66 - i * 0.13), up = 0.075 - i * 0.026, y1 = y - i * 0.014;
      B.add(bone, slab([[s * span * 0.1, y1 - 0.012], [s * l * 0.62, y1 + up * 0.35 - 0.006], [s * l, y1 + up], [s * l * 0.55, y1 + up * 0.55 + 0.01], [s * span * 0.1, y1 + 0.013]], 0.016 - i * 0.002, 0.003).translate(0, 0, 0), i ? mixHex(col, dark, 0.35 * i) : col, { ...M, ot: 0.7 });
      B.add(bone, at(new THREE.BoxGeometry(l * 0.52, 0.0032, 0.024 - i * 0.002), s * l * 0.52, y1 + up * 0.32 + 0.003, 0, 0, 0, s * Math.atan2(up * 0.75, l * 0.7)), lite, { ...MF, outline: false });
    }
  } else {
    const down = o.down ?? 0, F = o.finial ?? tier;
    for (const s of [-1, 1]) {
      B.add(bone, tube([[s * span * 0.12, y, 0], [s * span * 0.32, y - down * 0.35, 0], [s * span * 0.5, y - down, 0]], (t) => r * (1.0 - 0.34 * Math.sin(t * Math.PI * 0.8) + 0.12 * t), 8, { n: 6 }), col, M);
      const e = [s * span * 0.5, y - down, 0];
      if (F >= 1) { B.add(bone, at(sphere(r * 1.35, 10, 7), ...e), lite, M); B.add(bone, at(torus(r * 0.98, r * 0.24, 5, 12), e[0] - s * r * 1.15, e[1] + down * 0.1, 0, 0, H, 0), dark, MF); }
      else B.add(bone, at(cyl(r * 1.18, r * 1.18, r * 0.8, 10), e[0], e[1], 0, 0, 0, H), dark, M);
    }
  }
  for (const s of [-1, 1]) {
    if (o.gem) { B.add(bone, at(torus(r * 1.15, r * 0.22, 5, 14), 0, y, s * r * 1.62), lite, MF); B.add(bone, at(gem(r * 1.05, 1.15), 0, y, s * r * 1.62), o.gem, { glow: 0.65, outline: false, m: 'crystal' }); }
    else { B.add(bone, at(cone(r * 0.62, r * 0.5, 4), 0, y, s * r * 1.75, s * H, 0, 0), lite, MF); }
    for (const k of [-1, 1]) B.add(bone, at(cyl(r * 0.24, r * 0.2, r * 0.3, 6), k * span * 0.115, y, s * r * 1.66, s * H), dark, MF);
  }
}

export function buildWeapon(B, bone, w) {
  const L = weaponLength(w), tier = w.tier || 0;
  const metal = w.metal || '#cfd8e3', hilt = w.hilt || '#c79a3e', gripC = w.grip || '#5b3a2a', glow = w.glow, gemC = w.gem, lite = lightOf(hilt, 0.16), dark = dim(hilt, 0.25);
  const wire = tier >= 2 ? lite : tier >= 1 ? '#b9b4a8' : null;
  switch (w.type) {
    case 'dagger': {
      grip(B, bone, 0.06, 0.036, 0.0155, gripC, { ferrule: hilt, wire, pitch: 0.013 });
      pommel(B, bone, -0.073, 0.019, hilt, { gem: tier >= 3 ? gemC : null });
      crossGuard(B, bone, 0.046, 0.115, hilt, { r: 0.0095, tier, down: -0.012, gem: gemC });
      // a leaf-shaped blade: wide at the middle, a ridge instead of a fuller
      const T = 0.0075, S = [[0.055, 0.6, 1], [0.075, 0.62, 1], [0.085, 0.86, 1], [L * 0.5, 1, 0.95], [L * 0.72, 0.9, 0.85], [L * 0.88, 0.55, 0.65], [L + 0.02, 0.012, 0.06]].map(([y, a, t]) => ({ y, w: 0.029 * a, t: T * t }));
      const { strips, hull } = loftBlade(S, () => [[1, 0, 'edge'], [0.58, 0.72, 'flat'], [0.07, 1, 'rid'], [-0.07, 1, 'flat'], [-0.58, 0.72, 'edge'], [-1, 0]]);
      B.add(bone, strips.edge, lightOf(metal, 0.16), { ...M, outline: false }); B.add(bone, strips.flat, metal, { ...M, outline: false }); B.add(bone, strips.rid, lightOf(metal, 0.3), { ...M, outline: false }); B.hull(bone, hull, 0.75);
      for (const s of [-1, 1]) B.add(bone, at(slab([[-0.012, 0], [0.012, 0], [0.004, 0.05], [-0.004, 0.05]], 0.002, 0.001), 0, 0.078, s * T), tier >= 2 ? lite : dim(metal, 0.22), MF);
      if (glow) { for (const s of [-1, 1]) B.add(bone, at(new THREE.BoxGeometry(0.004, L * 0.42, 0.0025), s * 0.0245, L * 0.46, 0, 0, 0, s * -0.02), glow, { glow: 1, outline: false }); if (tier >= 3) runes(B, bone, 0.14, L * 0.8, 0.006, T * 1.02, glow, 4); }
      break;
    }
    case 'great': {
      grip(B, bone, 0.22, 0.05, 0.0205, gripC, { ferrule: hilt, wire, pitch: 0.021 });
      B.add(bone, at(cyl(0.0245, 0.0245, 0.014, 12), 0, -0.085, 0), hilt, { ...M, ot: 0.5 }); // the ring at the middle of the long grip
      pommel(B, bone, -0.252, 0.037, hilt, { gem: tier >= 2 ? gemC : null });
      crossGuard(B, bone, 0.075, 0.31, hilt, { r: 0.0175, tier, down: tier >= 3 ? 0 : 0.012, wing: w.guard === 'wing', gem: gemC });
      const W = w.width || 0.085;
      straightBlade(B, bone, W, L + 0.02, 0.095, { metal, T: 0.013, tip: 0.19, fw: 0.25, fEnd: L * 0.66, edgeW: 0.26, glow, runes: tier >= 2 ? 7 : 0, inlay: tier >= 4 ? hilt : null, fuller: tier >= 3 ? mixHex(metal, hilt, 0.3) : null });
      for (const s of [-1, 1]) { B.add(bone, slab([[s * W * 0.86, 0.16], [s * W * 1.42, 0.215], [s * W * 0.98, 0.235]], 0.012, 0.003), dim(metal, 0.08), { ...M, ot: 0.6 }); } // parrying hooks above the ricasso
      for (const s of [-1, 1]) B.add(bone, at(chamf(W * 1.2, 0.05, 0.004, 0.0015), 0, 0.135, s * 0.0135), dim(gripC, 0.05), { m: 'leather', fine: true }); // leather over the ricasso
      break;
    }
    case 'cursed': {
      grip(B, bone, 0.22, 0.05, 0.022, gripC, { ferrule: hilt, wire: glow || lite, pitch: 0.024 });
      pommel(B, bone, -0.255, 0.036, hilt, { gem: glow });
      B.add(bone, at(chamf(0.13, 0.055, 0.062, 0.01), 0, 0.075, 0), hilt, M);
      for (const s of [-1, 1]) {
        B.add(bone, tube([[s * 0.05, 0.07, 0], [s * 0.13, 0.06, 0], [s * 0.19, 0.1, 0], [s * 0.2, 0.19, 0]], (t) => 0.024 * (1 - t * 0.92), 7, { n: 9 }), hilt, { m: 'bone' });
        B.add(bone, tube([[s * 0.1, 0.06, 0], [s * 0.15, 0.02, 0], [s * 0.16, -0.04, 0]], (t) => 0.015 * (1 - t * 0.9), 6, { n: 6 }), lightOf(hilt, 0.08), { m: 'bone', ot: 0.6 });
        B.add(bone, at(ellipsoid(0.03, 0.013, 0.008, 12, 8), 0, 0.078, s * 0.031), '#140c18', { outline: false }); B.add(bone, at(sphere(0.011, 10, 8), 0, 0.078, s * 0.034), glow || '#c77dff', { glow: 1 }); // the eye in the guard
      }
      const W = 0.1, T = 0.014, N = 22, S = []; // jagged edges that lick up like a flame, dying out towards the tip
      for (let i = 0; i <= N; i++) { const t = i / N, y = 0.1 + t * (L + 0.02), k = t > 0.84 ? Math.pow((1 - t) / 0.16, 0.8) : 1, j = i % 4; S.push({ y, w: Math.max(0.0012, W * k * (1 + (i > 1 ? [0.22, 0.06, -0.08, -0.02][j] : -0.1))), t: T * (t > 0.9 ? 0.3 + 7 * (1 - t) : 1), x: Math.sin(t * 7) * 0.006 * k }); }
      const { strips, hull } = loftBlade(S, () => [[1, 0, 'edge'], [0.64, 0.8, 'flat'], [0.16, 1, 'wall'], [0.09, 0.35, 'full'], [-0.09, 0.35, 'wall'], [-0.16, 1, 'flat'], [-0.64, 0.8, 'edge'], [-1, 0]]);
      B.add(bone, strips.edge, lightOf(metal, 0.22), { ...M, outline: false }); B.add(bone, strips.flat, metal, { ...M, outline: false }); B.add(bone, strips.wall, dim(metal, 0.4), { ...M, outline: false }); B.add(bone, strips.full, glow || dim(metal, 0.5), glow ? { glow: 1, outline: false } : { ...M, outline: false }); B.hull(bone, hull, 0.75);
      if (glow) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 0.2 + i * L * 0.12, d = i % 2 ? 1 : -1; B.add(bone, at(new THREE.BoxGeometry(0.0035, 0.07, 0.002), d * 0.034, y, s * T * 0.94, 0, 0, d * -0.75), glow, { glow: 1, outline: false, fine: true }); } // veins from the core
      break;
    }
    case 'katana': {
      const wrap = w.wrap || '#e8e2d0';
      B.add(bone, at(lathe([[0.0001, -0.205], [0.021, -0.205], [0.0205, -0.12], [0.0195, -0.04], [0.021, 0.034], [0.0001, 0.034]], 14), 0, 0, 0, 0, 0, 0, 1.06, 1, 0.8), wrap, { m: 'leather' }); // ray skin under the wrap
      for (const d of [1, -1]) B.add(bone, helix(0.0212, -0.196, 0.026, 7.5, 0.0052, { dir: d, flat: 0.76 }), gripC, { m: 'cloth', outline: false }); // the crossing wrap leaves diamonds open
      B.add(bone, at(cyl(0.0235, 0.0245, 0.022, 14), 0, -0.208, 0, 0, 0, 0, 1.05, 1, 0.84), hilt, M); B.add(bone, at(torus(0.0225, 0.0022, 4, 16), 0, -0.196, 0, H, 0, 0, 1.05, 1, 0.84), lite, MF);
      B.add(bone, at(cyl(0.0235, 0.0235, 0.014, 14), 0, 0.031, 0, 0, 0, 0, 1.05, 1, 0.84), hilt, { ...M, ot: 0.5 });
      for (const s of [-1, 1]) { B.add(bone, at(ellipsoid(0.007, 0.018, 0.004, 8, 6), s * 0.004, -0.02 - (s > 0 ? 0 : 0.05), s * 0.0185), lite, MF); }
      // the guard: a lobed iron plate, pierced, with a raised rim
      { const n = 32, pts = [], lob = tier >= 3 ? 6 : 4, a0 = tier >= 2 ? 0.09 : 0.05; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 0.06 * (1 + a0 * Math.cos(a * lob)); pts.push([Math.cos(a) * r, Math.sin(a) * r]); } B.add(bone, at(slab(pts, 0.007, 0.002), 0, 0.045, 0, H), hilt, M);
        for (const s of [-1, 1]) { B.add(bone, at(torus(0.053, 0.003, 4, 28), 0, 0.045 + s * 0.0055, 0, H), lite, MF); for (let k = 0; k < 4; k++) { const a = k * H + Math.PI / 4; B.add(bone, at(cyl(0.011, 0.011, 0.0016, 10), Math.cos(a) * 0.037, 0.045 + s * 0.0056, Math.sin(a) * 0.037), '#1c1820', { fine: true }); } } }
      B.add(bone, at(chamf(0.043, 0.03, 0.017, 0.004), 0.003, 0.066, 0), gemC && tier >= 2 ? lite : '#d9b25a', { ...M, ot: 0.5 }); // habaki
      const N = 14, S = [], Lk = L + 0.05; for (let i = 0; i <= N; i++) { const t = i / N, y = 0.066 + t * (L * 0.965 - 0.0), bend = Math.pow(t, 1.8) * 0.034; S.push({ y, x: bend, w: 0.0185 * (1 - 0.18 * t), t: 0.0066 * (1 - 0.2 * t) }); }
      { const e = S[S.length - 1]; S.push({ y: L + 0.075, x: e.x + 0.0005, w: e.w * 0.78, t: e.t * 0.8 }, { y: Lk + 0.05, x: e.x - 0.002, w: e.w * 0.42, t: e.t * 0.55 }, { y: L + 0.124, x: e.x - 0.008, w: 0.0008, t: 0.0006 }); }
      const { strips, hull } = loftBlade(S, () => [[1, 0, 'edge'], [0.52, 0.5, 'flat'], [-0.18, 0.92, 'ridge'], [-0.3, 1, 'back'], [-1, 0.62, 'back']]); // +x = the edge
      B.add(bone, strips.edge, lightOf(metal, 0.3), { ...M, outline: false }); B.add(bone, strips.flat, dim(metal, 0.06), { ...M, outline: false }); B.add(bone, strips.ridge, lightOf(metal, 0.36), { ...M, outline: false }); B.add(bone, strips.back, dim(metal, 0.16), { ...M, outline: false }); B.hull(bone, hull, 0.75);
      // the wavy temper line where the hard edge meets the body
      for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const t = (i + 0.7) / 28, y = 0.09 + t * L * 0.9, x = Math.pow((y - 0.066) / (L * 0.965), 1.8) * 0.034 + 0.0185 * (1 - 0.18 * t) * (0.5 + (i % 2 ? 0.1 : -0.03)); B.add(bone, at(new THREE.BoxGeometry(0.0026, L * 0.037, 0.0012), x, y, s * 0.0036, 0, s * 0.42, i % 2 ? 0.16 : -0.22), lightOf(metal, 0.55), { ...MF, outline: false }); }
      if (glow) { for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, y = 0.1 + t * L * 0.88; B.add(bone, at(new THREE.BoxGeometry(0.0032, L * 0.1, 0.0024), Math.pow(t, 1.8) * 0.032 + 0.0178 * (1 - 0.18 * t), y, 0, 0, 0, -0.055 * t), glow, { glow: 1, outline: false }); } if (tier >= 3) runes(B, bone, 0.13, L * 0.5, 0.0052, 0.0064, glow, 5); }
      break;
    }
    case 'rapier': {
      grip(B, bone, 0.105, 0.035, 0.0145, gripC, { ferrule: hilt, wire: wire || '#a8a294', pitch: 0.012 });
      B.add(bone, at(lathe([[0.0001, -0.034], [0.01, -0.032], [0.022, -0.014], [0.0235, 0], [0.018, 0.013], [0.011, 0.02], [0.013, 0.026], [0.0001, 0.028]], 14), 0, -0.132, 0), hilt, M); // pear pommel
      if (gemC && tier >= 2) B.add(bone, at(gem(0.009), 0, -0.17, 0), gemC, { glow: 0.6, m: 'crystal', outline: false });
      // a pierced shell guard under a turned cup
      B.add(bone, at(lathe([[0.017, 0.012], [0.032, 0.002], [0.05, -0.004], [0.062, 0.006], [0.0655, 0.013], [0.062, 0.017], [0.05, 0.008], [0.032, 0.014], [0.017, 0.026]], 22), 0, 0.05, 0), hilt, M);
      B.add(bone, at(torus(0.0645, 0.0036, 5, 28), 0, 0.064, 0, H), lite, { ...M, ot: 0.4 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; B.add(bone, at(ellipsoid(0.0085, 0.0022, 0.0042, 8, 4), Math.cos(a) * 0.044, 0.0475, Math.sin(a) * 0.044, 0, -a, 0.12), '#1c1820', { fine: true }); }
      for (const s of [-1, 1]) B.add(bone, tube([[0, 0.055, s * 0.02], [s * 0.05, 0.05, s * 0.012], [s * 0.085, 0.046, 0]], (t) => 0.0062 * (1 - 0.2 * t), 6, { n: 5 }), hilt, { ...M, ot: 0.6 }); // quillons
      for (const s of [-1, 1]) B.add(bone, at(sphere(0.0092, 8, 6), s * 0.087, 0.046, 0), lite, M);
      // swept knuckle bow in two bars
      B.add(bone, tube([[0, 0.05, 0.056], [0, 0.02, 0.072], [0, -0.05, 0.066], [0, -0.105, 0.036], [0, -0.128, 0.018]], () => 0.0052, 6, { n: 12 }), hilt, { ...M, ot: 0.7 });
      B.add(bone, tube([[0.03, 0.05, 0.046], [0.024, 0.01, 0.062], [0.006, -0.05, 0.066]], () => 0.0038, 6, { n: 8 }), lite, { ...MF, ot: 0.5 });
      // a stiff blade: a four-sided section with hollow faces
      const S = [[0.075, 1.15, 1.25], [0.125, 1.1, 1.2], [0.13, 0.92, 1.0], [L * 0.6, 0.72, 0.82], [L * 0.92 + 0.05, 0.5, 0.6], [L + 0.115, 0.36, 0.46], [L + 0.15, 0.03, 0.05]].map(([y, a, t]) => ({ y, w: 0.0135 * a, t: 0.0088 * t }));
      const { strips, hull } = loftBlade(S, () => [[1, 0, 'edge'], [0.5, 0.4, 'flat'], [0.1, 1, 'rid'], [-0.1, 1, 'flat'], [-0.5, 0.4, 'edge'], [-1, 0]]);
      B.add(bone, strips.edge, lightOf(metal, 0.18), { ...M, outline: false }); B.add(bone, strips.flat, dim(metal, 0.08), { ...M, outline: false }); B.add(bone, strips.rid, lightOf(metal, 0.3), { ...M, outline: false }); B.hull(bone, hull, 0.65);
      if (glow) for (const s of [-1, 1]) B.add(bone, at(new THREE.BoxGeometry(0.0028, L * 0.8, 0.002), 0, 0.13 + L * 0.42, s * 0.0082, s * 0.0045), glow, { glow: 1, outline: false });
      break;
    }
    case 'mace': {
      const shaft = w.shaft || '#6a4a32', hy = L * 0.78;
      B.add(bone, at(cyl(0.0175, 0.016, hy - 0.1, 10), 0, 0.1 + (hy - 0.1) / 2, 0), tier >= 3 ? dim(metal, 0.2) : shaft, { m: tier >= 3 ? 'metal' : 'wood' });
      grip(B, bone, 0.1, 0.1, 0.0185, w.grip || dim(shaft, 0.12), { ferrule: hilt, wire, pitch: 0.019 });
      B.add(bone, at(lathe([[0.0001, -0.022], [0.016, -0.02], [0.028, -0.006], [0.028, 0.006], [0.02, 0.014], [0.0001, 0.016]], 14), 0, -0.118, 0), hilt, M);
      B.add(bone, at(torus(0.014, 0.0028, 4, 12), 0, -0.153, 0), hilt, MF); // lanyard ring
      for (const y of [hy - 0.115, hy - 0.092]) B.add(bone, at(cyl(0.0235, 0.0235, 0.011, 12), 0, y, 0), y < hy - 0.1 ? dark : hilt, { ...M, ot: 0.5 });
      // head: a turned core with eight flanges, a studded band and a spike
      B.add(bone, at(lathe([[0.0001, -0.078], [0.026, -0.076], [0.03, -0.055], [0.042, -0.03], [0.046, 0], [0.042, 0.03], [0.03, 0.055], [0.024, 0.066], [0.0001, 0.068]], 16), 0, hy, 0), dim(metal, 0.3), M);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const f = slab([[0.028, -0.066], [0.046, -0.06], [0.082, -0.034], [0.106, -0.006], [0.1, 0.012], [0.072, 0.034], [0.046, 0.064], [0.028, 0.066]], 0.006, 0.003); B.add(bone, at(f, 0, hy, 0, 0, a, 0), i % 2 ? metal : lightOf(metal, 0.08), { ...M, ot: 0.55 });
        B.add(bone, at(cyl(0.0085, 0.0085, 0.013, 8), Math.cos(a) * 0.066, hy, -Math.sin(a) * 0.066, H, 0, -a), i % 2 ? hilt : lite, MF); }
      B.add(bone, at(cone(0.021, 0.082, 8), 0, hy + 0.105, 0), lightOf(metal, 0.1), M); B.add(bone, at(torus(0.022, 0.0045, 5, 14), 0, hy + 0.066, 0, H), hilt, { ...M, ot: 0.5 });
      if (gemC && tier >= 2) for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 8; B.add(bone, at(new THREE.OctahedronGeometry(0.011, 0), Math.cos(a) * 0.047, hy, -Math.sin(a) * 0.047), gemC, { glow: 0.7, outline: false }); }
      if (glow) for (const y of [-0.036, 0.036]) B.add(bone, at(torus(0.046, 0.0042, 3, 20), 0, hy + y, 0, H), glow, { glow: 1, outline: false });
      break;
    }
    case 'spear': {
      const sc = w.shaft || '#8a5a36';
      B.add(bone, at(cyl(0.0175, 0.0155, L + 0.56, 10), 0, (L - 0.56) / 2, 0), sc, { m: 'wood' });
      // the hand wraps, the bands along the shaft and the iron shoe
      B.add(bone, helix(0.0168, -0.12, 0.1, 13, 0.0034), dim(gripC, 0.02), { m: 'leather', fine: true }); B.add(bone, helix(0.0165, 0.36, 0.5, 8, 0.0034), dim(gripC, 0.02), { m: 'leather', fine: true });
      for (const y of [-0.13, 0.11, 0.35, 0.51]) B.add(bone, at(cyl(0.0205, 0.0205, 0.01, 10), 0, y, 0), hilt, { ...M, ot: 0.4, fine: true });
      B.add(bone, at(lathe([[0.0001, -0.1], [0.006, -0.085], [0.017, -0.03], [0.0215, 0], [0.0215, 0.03], [0.0001, 0.031]], 12), 0, -0.56, 0), tier ? hilt : dark, M);
      // socket, collar and lugs
      B.add(bone, at(lathe([[0.0001, -0.075], [0.0215, -0.075], [0.0235, -0.065], [0.0195, -0.05], [0.022, 0.005], [0.028, 0.012], [0.028, 0.024], [0.018, 0.034], [0.0001, 0.036]], 14), 0, L - 0.005, 0), hilt, M);
      for (const s of [-1, 1]) { B.add(bone, w.guard === 'wing' || tier >= 2 ? slab([[s * 0.018, L - 0.005], [s * 0.06, L + 0.012], [s * 0.094, L + 0.062], [s * 0.056, L + 0.043], [s * 0.018, L + 0.026]], 0.01, 0.003) : tube([[s * 0.018, L + 0.012, 0], [s * 0.052, L + 0.022, 0]], (t) => 0.008 * (1 - 0.5 * t), 6, { n: 2 }), tier >= 2 ? lite : hilt, { ...M, ot: 0.7 }); }
      // leaf blade with a strong mid rib
      const S = [[0.028, 0.36, 1.15], [0.05, 0.42, 1.1], [0.085, 0.88, 1], [0.115, 1, 0.95], [0.17, 0.86, 0.85], [0.24, 0.52, 0.66], [0.285, 0.2, 0.4], [0.31, 0.012, 0.05]].map(([y, a, t]) => ({ y: L + y, w: 0.053 * a, t: 0.0115 * t }));
      const { strips, hull } = loftBlade(S, () => [[1, 0, 'edge'], [0.62, 0.42, 'flat'], [0.16, 0.6, 'wall'], [0.07, 1, 'rid'], [-0.07, 1, 'wall'], [-0.16, 0.6, 'flat'], [-0.62, 0.42, 'edge'], [-1, 0]]);
      B.add(bone, strips.edge, lightOf(metal, 0.18), { ...M, outline: false }); B.add(bone, strips.flat, metal, { ...M, outline: false }); B.add(bone, strips.wall, dim(metal, 0.18), { ...M, outline: false }); B.add(bone, strips.rid, lightOf(metal, 0.3), { ...M, outline: false }); B.hull(bone, hull, 0.75);
      if (w.tassel) { // a horsehair tassel tied under the head
        B.add(bone, at(torus(0.022, 0.0055, 5, 12), 0, L - 0.095, 0, H), lightOf(w.tassel, 0.18), { m: 'cloth', ot: 0.5 });
        for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; B.add(bone, tube([[Math.cos(a) * 0.019, L - 0.095, Math.sin(a) * 0.019], [Math.cos(a) * 0.035, L - 0.135, Math.sin(a) * 0.035], [Math.cos(a) * 0.028, L - 0.2 - (i % 3) * 0.014, Math.sin(a) * 0.028]], (t) => 0.0098 * (1 - t * 0.85), 5, { n: 4 }), i % 2 ? w.tassel : dim(w.tassel, 0.14), { m: 'hair', ot: 0.5 }); }
      }
      if (gemC && tier >= 2) for (const s of [-1, 1]) B.add(bone, at(gem(0.012, 1.3), 0, L + 0.018, s * 0.026), gemC, { glow: 0.65, outline: false, m: 'crystal' });
      if (glow) { for (const s of [-1, 1]) for (const k of [-1, 1]) B.add(bone, at(new THREE.BoxGeometry(0.0035, 0.13, 0.002), k * 0.019, L + 0.145, s * 0.0062, 0, 0, k * 0.1), glow, { glow: 1, outline: false }); }
      break;
    }
    case 'staff': {
      const sc = w.shaft || '#7b5233', gc = w.gem || '#7fd6ff';
      B.add(bone, at(cyl(0.017, 0.0205, L + 0.5, 10), 0, (L - 0.5) / 2, 0), sc, { m: 'wood' });
      B.add(bone, helix(0.0188, -0.1, 0.12, 12, 0.0036), dim(sc, 0.3), { m: 'leather', fine: true });
      for (const y of [-0.11, 0.13, L - 0.09]) B.add(bone, at(cyl(0.024, 0.024, 0.014, 12), 0, y, 0), hilt, { ...M, ot: 0.5 });
      B.add(bone, at(lathe([[0.0001, -0.06], [0.012, -0.05], [0.022, 0], [0.022, 0.03], [0.0001, 0.031]], 12), 0, -0.5, 0), hilt, M);
      for (let i = 0; i < 4; i++) { const a = i * H + 0.4, c = Math.cos(a), s = Math.sin(a); B.add(bone, tube([[c * 0.014, L - 0.05, s * 0.014], [c * 0.066, L + 0.02, s * 0.066], [c * 0.074, L + 0.1, s * 0.074], [c * 0.03, L + 0.175, s * 0.03]], (t) => 0.0115 * (1 - t * 0.8), 6, { n: 9 }), i % 2 ? hilt : lite, { ...M, ot: 0.7 }); }
      B.add(bone, at(new THREE.OctahedronGeometry(0.05, 0), 0, L + 0.085, 0, 0, 0, 0, 1, 1.45, 1), gc, { glow: 0.7, m: 'crystal' }); B.add(bone, at(new THREE.OctahedronGeometry(0.026, 0), 0, L + 0.085, 0, 0, 0.8, 0, 1, 1.6, 1), lightOf(gc, 0.5), { glow: 1, outline: false });
      B.add(bone, at(torus(0.078, 0.0045, 5, 26), 0, L + 0.085, 0, H + 0.35, 0, 0), lite, MF); break;
    }
    case 'hammer': { // a smith's hammer: a square face, a wedge peen, an iron-strapped eye
      const hc = w.headColor || '#6e7178', hy = L * 0.9;
      B.add(bone, at(cyl(0.0175, 0.0195, L * 0.86, 10), 0, L * 0.45, 0), w.shaft || '#8a6038', { m: 'wood' }); grip(B, bone, 0.1, 0.08, 0.0205, gripC, { ferrule: null, pitch: 0.02 });
      B.add(bone, at(chamf(0.12, 0.1, 0.1, 0.014), 0, hy, 0), hc, M); B.add(bone, at(chamf(0.055, 0.122, 0.122, 0.012), -0.092, hy, 0), lightOf(hc, 0.08), M); B.add(bone, at(chamf(0.012, 0.104, 0.104, 0.008), -0.124, hy, 0), lightOf(hc, 0.25), M);
      B.add(bone, slab([[0.05, hy - 0.05], [0.09, hy - 0.046], [0.142, hy - 0.012], [0.142, hy + 0.006], [0.09, hy + 0.046], [0.05, hy + 0.05]], 0.085, 0.005), dim(hc, 0.05), M);
      B.add(bone, at(chamf(0.05, 0.012, 0.115, 0.003), 0, hy + 0.053, 0), dark, MF); B.add(bone, at(chamf(0.026, 0.03, 0.03, 0.004), 0, hy + 0.066, 0), '#8a6038', { m: 'wood', fine: true });
      for (const s of [-1, 1]) { B.add(bone, at(chamf(0.03, 0.115, 0.008, 0.003), 0, hy - 0.02, s * 0.053), dark, { ...M, ot: 0.5 }); for (const y of [0.018, -0.045]) B.add(bone, at(sphere(0.0062, 6, 4), 0, hy + y, s * 0.058), lite, MF); } break;
    }
    case 'axe': {
      const sc = w.shaft || '#6a4632';
      B.add(bone, tube([[0, -0.1, 0], [0.006, L * 0.3, 0], [-0.004, L * 0.65, 0], [0, L * 0.98, 0]], (t) => 0.0195 - 0.003 * t, 9, { n: 8 }), sc, { m: 'wood' }); grip(B, bone, 0.1, 0.1, 0.02, gripC, { ferrule: dark, pitch: 0.02 });
      const hy = L - 0.1, S = [[-0.2, 0.012, 0.0], [-0.17, 0.05, 0.1], [-0.09, 0.105, 0.55], [0, 0.118, 1], [0.08, 0.108, 0.6], [0.14, 0.07, 0.12], [0.17, 0.012, 0]]; void S;
      const face = [[0.012, 0.05], [0.06, 0.062], [0.115, 0.1], [0.165, 0.155], [0.205, 0.125], [0.222, 0.03], [0.216, -0.06], [0.19, -0.15], [0.145, -0.19], [0.12, -0.11], [0.07, -0.062], [0.012, -0.05]];
      B.add(bone, at(slab(face, 0.018, 0.004), 0, hy, 0), metal, M);
      B.add(bone, at(slab([[0.168, 0.15], [0.205, 0.125], [0.222, 0.03], [0.216, -0.06], [0.19, -0.15], [0.148, -0.186], [0.178, -0.1], [0.19, 0.0], [0.184, 0.09]], 0.012, 0.0075), 0, hy, 0), lightOf(metal, 0.2), { ...M, ot: 0.5 }); // the ground edge
      B.add(bone, at(chamf(0.062, 0.115, 0.05, 0.008), 0, hy, 0), dim(metal, 0.12), M);
      B.add(bone, slab([[-0.028, hy + 0.026], [-0.09, hy + 0.012], [-0.125, hy - 0.03], [-0.085, hy - 0.022], [-0.028, hy - 0.026]], 0.02, 0.004), dim(metal, 0.06), M); // back spike
      for (const s of [-1, 1]) { for (const y of [-0.036, 0.036]) B.add(bone, at(sphere(0.0065, 6, 4), 0, hy + y, s * 0.026), hilt, MF); B.add(bone, at(torus(0.026, 0.0035, 4, 18, Math.PI * 1.5), 0.092, hy + 0.0, s * 0.012), dim(metal, 0.3), MF); }
      B.add(bone, at(cone(0.017, 0.05, 6), 0, L + 0.0, 0), dark, M); break;
    }
    case 'greataxe': { // v0.15: タウルガン's axe: two crescents on a long haft, horns of a bull over them
      const sc = w.shaft || '#4e3426', hy = L - 0.12, k = w.k || 1, hn = w.horn || '#e9dcc0';
      B.add(bone, tube([[0, -0.42, 0], [0, L * 0.3, 0], [0, L * 0.7, 0], [0, L + 0.02, 0]], () => 0.0235, 11, { n: 8 }), sc, { m: 'wood' }); grip(B, bone, 0.42, 0.14, 0.0265, gripC, { ferrule: dark, pitch: 0.024 }); B.add(bone, at(cone(0.036, 0.09, 8), 0, -0.46, 0, Math.PI), dark, M);
      for (const y of [L * 0.42, L * 0.58, L * 0.74]) B.add(bone, at(cyl(0.029, 0.029, 0.022, 14), 0, y, 0), hilt, { ...M, ot: 0.5 });
      for (const s of [-1, 1]) { const f = [[0.03, 0.06], [0.1, 0.075], [0.18, 0.15], [0.25, 0.24], [0.315, 0.17], [0.345, 0.03], [0.33, -0.11], [0.285, -0.22], [0.2, -0.3], [0.17, -0.17], [0.1, -0.08], [0.03, -0.06]].map(([x, y]) => [s * x * k, y * k]), e = [[0.252, 0.232], [0.315, 0.17], [0.345, 0.03], [0.33, -0.11], [0.285, -0.22], [0.206, -0.292], [0.262, -0.17], [0.29, -0.04], [0.285, 0.1]].map(([x, y]) => [s * x * k, y * k]); B.add(bone, at(slab(f, 0.026, 0.006), 0, hy, 0), metal, M); B.add(bone, at(slab(e, 0.016, 0.011), 0, hy, 0), lightOf(metal, 0.24), { ...M, ot: 0.5 }); for (const z of [-1, 1]) { B.add(bone, at(torus(0.075 * k, 0.0055, 5, 22, Math.PI * 1.3), s * 0.155 * k, hy - 0.01, z * 0.018, 0, 0, s > 0 ? -1.0 : 1.0 + Math.PI * 0.7), hilt, MF); if (glow) B.add(bone, at(new THREE.OctahedronGeometry(0.021 * k, 0), s * 0.155 * k, hy - 0.01, z * 0.018, 0, 0, 0, 1, 1.4, 0.4), glow, { glow: 0.9, outline: false }); }
        B.add(bone, tube([[s * 0.02, hy + 0.1, 0], [s * 0.12, hy + 0.17, 0], [s * 0.14, hy + 0.32, 0.01]], (t) => 0.024 * Math.pow(1 - t, 0.65) + 0.001, 10, { n: 14 }), hn, { m: 'bone' }); }
      B.add(bone, at(chamf(0.09, 0.2, 0.075, 0.012), 0, hy, 0), dim(metal, 0.18), M); for (const s of [-1, 1]) for (const y of [-0.06, 0.06]) B.add(bone, at(sphere(0.0105, 8, 6), 0, hy + y, s * 0.04), hilt, MF); B.add(bone, at(cone(0.03, 0.15, 6), 0, L + 0.13, 0), dark, M); break;
    }
    case 'maul': { // v0.15: ホーン・キーパー's hammer: a drum of oak and iron with horns, a bell hung under its head
      const sc = w.shaft || '#6a4632', hy = L - 0.06, wood = w.wood || '#8a5a34', hn = w.horn || '#e9dcc0', R = w.r || 0.105;
      B.add(bone, tube([[0, -0.36, 0], [0, L * 0.5, 0], [0, L, 0]], () => 0.022, 10, { n: 6 }), sc, { m: 'wood' }); grip(B, bone, 0.36, 0.12, 0.025, gripC, { ferrule: dark, pitch: 0.024 }); B.add(bone, at(sphere(0.036, 12, 9), 0, -0.39, 0), dark, M);
      B.add(bone, at(cyl(R, R, 0.34, 22), 0, hy, 0, 0, 0, H), wood, { m: 'wood' }); for (const s of [-1, 1]) { B.add(bone, at(cyl(R * 1.14, R * 1.14, 0.07, 22), s * 0.15, hy, 0, 0, 0, H), metal, M); B.add(bone, at(cyl(R * 0.9, R * 1.06, 0.025, 22), s * 0.195, hy, 0, 0, 0, s * -H), lightOf(metal, 0.14), M); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; B.add(bone, at(cone(0.014, 0.035, 6), s * 0.218, hy + Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, 0, 0, s * -H), lightOf(metal, 0.2), { ...M, ot: 0.4 }); } B.add(bone, tube([[s * 0.05, hy + R * 0.9, 0], [s * 0.17, hy + R * 1.7, 0], [s * 0.24, hy + R * 3.1, 0.015]], (t) => 0.029 * Math.pow(1 - t, 0.65) + 0.001, 10, { n: 14 }), hn, { m: 'bone' }); B.add(bone, at(torus(0.031, 0.009, 6, 16), s * 0.055, hy + R * 0.95, 0, H, s * 0.5), hilt, { ...M, ot: 0.45 }); }
      B.add(bone, at(cyl(R * 1.05, R * 1.05, 0.05, 22), 0, hy, 0, 0, 0, H), hilt, M); const by = hy - R - 0.085; B.add(bone, at(torus(0.02, 0.006, 5, 14), 0.05, hy - R - 0.012, 0.0, 0, 0, 0), dark, MF); B.add(bone, at(lathe([[0.004, 0.06], [0.034, 0.05], [0.042, 0.0], [0.064, -0.045], [0.056, -0.05], [0.0, -0.03]], 18), 0.05, by, 0), w.bell || '#e0b040', M); B.add(bone, at(sphere(0.016, 8, 6), 0.05, by - 0.055, 0), dark, { ...M, ot: 0.4 }); break;
    }
    case 'club': {
      const sc = w.shaft || '#7a5232';
      B.add(bone, at(lathe([[0.0001, -0.1], [0.026, -0.1], [0.03, -0.085], [0.022, -0.06], [0.026, L * 0.3], [0.05, L * 0.62], [0.068, L * 0.86], [0.062, L * 0.96], [0.036, L + 0.0], [0.0001, L + 0.01]], 11), 0, 0, 0), sc, { m: 'wood' }); grip(B, bone, 0.055, 0.07, 0.0225, gripC, { pitch: 0.021 });
      for (const y of [L * 0.6, L * 0.86]) B.add(bone, at(cyl(y < L * 0.7 ? 0.05 : 0.0675, y < L * 0.7 ? 0.053 : 0.069, 0.02, 12), 0, y, 0), '#5a5a62', { ...M, ot: 0.5 });
      for (let i = 0; i < 9; i++) { const a = i * 2.4, y = L * (0.64 + (i % 3) * 0.1), r = 0.054 + (i % 3) * 0.006; B.add(bone, at(cone(0.0095, 0.036, 5), Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, -H), '#a8adb6', { ...M, ot: 0.5 }); } break;
    }
    default: { // one-handed straight sword
      grip(B, bone, 0.108, 0.045, 0.0175, gripC, { ferrule: hilt, wire, pitch: 0.0165 });
      pommel(B, bone, -0.132, 0.03, hilt, { gem: tier >= 2 ? gemC : null });
      crossGuard(B, bone, 0.065, w.guard === 'wing' ? 0.235 : 0.215, hilt, { r: 0.0135, tier, down: tier === 1 ? -0.012 : 0.008, wing: w.guard === 'wing', gem: gemC });
      const W = w.width || 0.038;
      straightBlade(B, bone, W, L, 0.082, { metal, glow, runes: tier >= 2 ? 6 : 0, inlay: tier >= 4 ? hilt : null, fuller: tier >= 3 ? mixHex(metal, hilt, 0.3) : null });
      if (w.holy) { for (const s of [-1, 1]) { B.add(bone, at(torus(0.021, 0.0028, 4, 20), 0, 0.128, s * 0.0085), hilt, MF); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; B.add(bone, at(new THREE.BoxGeometry(0.0028, k % 2 ? 0.01 : 0.017, 0.002), Math.sin(a) * 0.031, 0.128 + Math.cos(a) * 0.031, s * 0.0085, 0, 0, -a), w.glow || hilt, { glow: 0.8, outline: false, fine: true }); } } } // 神聖剣: the sun of its shield on the blade
    }
  }
}
// v0.18: a longbow, held in the left hand: its limbs run along z, the string on the side of the elbow (+y). Its middle hangs on the bone
// 'nock' (drawn back by the animator, archery), the arrow on it on the bone 'shaft', pointing away from the archer (-y)
export const BOW = { half: 0.8, brace: 0.2 };
export function buildBow(B, bone, w) {
  const h = BOW.half, wood = w.wood || '#6b4a2c', pale = w.pale || '#c9a56a', lea = w.grip || '#4a3526', y = [[0, 0], [0.12, -0.012], [0.32, 0.03], [0.52, 0.105], [0.68, 0.175], [0.77, 0.2], [0.83, 0.165]];
  for (const s of [-1, 1]) {
    B.add(bone, tube(y.map(([z, q]) => [0, q, s * z]), (t) => 0.0195 * (1 - t * 0.62), 9, { n: 26 }), wood, { m: 'wood' }); B.add(bone, tube(y.slice(1, 6).map(([z, q]) => [0, q - 0.013, s * z]), (t) => 0.011 * (1 - t * 0.5), 6, { n: 18 }), pale, { m: 'wood', outline: false });
    B.add(bone, at(ellipsoid(0.013, 0.026, 0.013, 10, 8), 0, 0.17, s * 0.825, s * 0.6), pale, { m: 'bone', ot: 0.5 }); for (const z of [0.2, 0.42, 0.6]) { const q = y.findIndex((p) => p[0] > z), [z0, y0] = y[q - 1], [z1, y1] = y[q], k = (z - z0) / (z1 - z0); B.add(bone, at(cyl(0.021, 0.021, 0.03, 10), 0, y0 + (y1 - y0) * k, s * z, H - s * Math.atan2(y1 - y0, z1 - z0)), lea, { m: 'leather', ot: 0.5 }); }
    const L = slab([[0, -0.05], [0.022, -0.012], [0.017, 0.028], [0, 0.055], [-0.017, 0.028], [-0.022, -0.012]], 0.004, 0.0015); B.add(bone, at(L, 0.03, 0.02, s * 0.26, 0.7, 0, 0.5), s > 0 ? '#c2762c' : '#8f9a3a', { m: 'plain', ot: 0.4 }); // (a leaf tied to either limb)
    const S = tube([[0, BOW.brace, s * 0.79], [0, BOW.brace, s * 0.4], [0, BOW.brace, 0]], () => 0.0032, 5, { n: 12 }); B.add(bone, S, '#efe6cf', { m: 'plain', ot: 0.25, weigh: (px, py, pz) => [bone, 'nock', Math.max(0, 1 - Math.abs(pz) / 0.79)] });
  }
  B.add(bone, at(cyl(0.0235, 0.0235, 0.13, 12), 0, 0.0, 0, H), lea, { m: 'leather' }); for (const z of [-0.07, 0.07]) B.add(bone, at(torus(0.0235, 0.005, 5, 14), 0, 0.0, z), pale, { m: 'leather', ot: 0.4 });
  // the arrow
  B.add('shaft', at(cyl(0.0058, 0.0058, 0.78, 7), 0, -0.39, 0), '#b08a58', { m: 'wood', ot: 0.35 }); B.add('shaft', at(cone(0.017, 0.07, 6), 0, -0.815, 0, Math.PI, 0, 0, 1, 1, 0.5), w.head || '#cfe3b4', { ...M, ot: 0.4 }); if (w.glow) B.add('shaft', at(sphere(0.012, 7, 5), 0, -0.8, 0), w.glow, { glow: 1 });
  for (let i = 0; i < 3; i++) B.add('shaft', at(slab([[0, -0.07], [0.03, -0.045], [0.03, 0.045], [0, 0.06]], 0.002, 0.0008), 0, -0.1, 0, 0, i * 2.0944, 0), i ? '#d9d2bf' : '#6f8f3a', { m: 'feather', ot: 0.3 });
}
void rbox; void limb;
